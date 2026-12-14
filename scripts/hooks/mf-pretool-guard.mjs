#!/usr/bin/env node
/**
 * Master Foundation v7.0.0 — PreToolUse Guard Hook
 * Implements the exact 8-step decision tree from contracts/hooks-contract.md & data-model.md §8.
 */
import path from 'node:path';
import { matchAnyGlob } from '../check-approval.mjs';
import {
  ALL_FILE_TOOLS,
  EXCLUDED_WRITE_BODY_KEYS,
  FILE_READ_TOOLS,
  FILE_WRITE_TOOLS,
  appendAuditLog,
  classifyCommand,
  collectArgStrings,
  findContainingRoot,
  getHookMode,
  isGitIgnored,
  isPathInside,
  isSealedSpecFile,
  isSecretPath,
  loadActiveValidApprovals,
  matchGuardrailPath,
  readStdinJson,
  resolveNearestRealPath,
  stripWindowsPathTricks,
  toRepoRel
} from './mf-hook-lib.mjs';

function emit(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

function finalizeDecision(verdict, ctx) {
  const mode = getHookMode();
  if (verdict.decision !== 'allow') {
    appendAuditLog(ctx.artifactDirectoryPath, {
      mode,
      tool: ctx.toolName,
      rule: verdict.rule,
      decision: verdict.decision,
      targetHint: verdict.targetHint
    });
    if (mode === 'shadow') {
      return { decision: 'allow' };
    }
    return { decision: verdict.decision, reason: verdict.reason };
  }
  return { decision: 'allow' };
}

function extractPrimaryFilePath(args, fallbackBase) {
  const pathKeys = ['Path', 'TargetFile', 'AbsolutePath', 'file_path', 'SearchPath', 'SearchDirectory', 'DirectoryPath'];
  for (const k of pathKeys) {
    if (typeof args?.[k] === 'string' && args[k].trim()) {
      return resolveNearestRealPath(args[k], fallbackBase);
    }
  }
  return null;
}

function evaluatePreTool(input) {
  const toolName = input?.toolCall?.name || '';
  const args = input?.toolCall?.args || {};
  const artifactDirectoryPath = input?.artifactDirectoryPath || '';
  const workspaceRoots = [];
  if (Array.isArray(input?.workspacePaths)) {
    for (const wp of input.workspacePaths) {
      if (typeof wp === 'string' && wp.trim()) workspaceRoots.push(wp);
    }
  }
  if (typeof input?.cwd === 'string' && input.cwd.trim() && !workspaceRoots.includes(input.cwd)) {
    workspaceRoots.push(input.cwd);
  }
  const primaryRoot = input?.cwd || workspaceRoots[0] || '';
  const ctx = { toolName, artifactDirectoryPath };

  // Step 1: Verb-aware secret protection (recursive scan excluding write/edit file-body keys)
  if (toolName === 'run_command') {
    const cmdStrings = collectArgStrings(args, new Set());
    const cmdText = cmdStrings.join('\n');
    const cmdVerdict = classifyCommand(cmdText);
    if (cmdVerdict) return finalizeDecision(cmdVerdict, ctx);
    return { decision: 'allow' };
  }

  const excludeKeys = FILE_WRITE_TOOLS.has(toolName) ? EXCLUDED_WRITE_BODY_KEYS : new Set();
  const argStrings = collectArgStrings(args, excludeKeys);
  for (const s of argStrings) {
    const resolvedCandidate = primaryRoot ? resolveNearestRealPath(s, primaryRoot) : stripWindowsPathTricks(s);
    if (isSecretPath(s) || isSecretPath(resolvedCandidate)) {
      const hint = path.basename(stripWindowsPathTricks(s)) || 'secret';
      if (FILE_READ_TOOLS.has(toolName)) {
        return finalizeDecision(
          {
            decision: 'deny',
            rule: 'secret_read',
            reason: `[MF Hook] Reading/searching secret "${hint}" is blocked by Secret Hygiene (Red Line #2).`,
            targetHint: hint
          },
          ctx
        );
      }
      return finalizeDecision(
        {
          decision: 'force_ask',
          rule: 'secret_mutate',
          reason: `[MF Hook] Modifying secret "${hint}" requires explicit confirmation.`,
          targetHint: hint
        },
        ctx
      );
    }
  }

  // Step 2: Artifact directory allowlist (FILE TOOLS ONLY — never run_command)
  const targetPath = extractPrimaryFilePath(args, primaryRoot);
  if (ALL_FILE_TOOLS.has(toolName) && targetPath && artifactDirectoryPath && isPathInside(targetPath, artifactDirectoryPath)) {
    return { decision: 'allow' };
  }

  // Non-write file tools (read/search on non-secret paths) -> allow
  if (!FILE_WRITE_TOOLS.has(toolName) || !targetPath) {
    return { decision: 'allow' };
  }

  // Step 4: Write/Edit outside ALL workspace roots and outside artifactDirectoryPath -> force_ask
  const containingRoot = findContainingRoot(targetPath, workspaceRoots);
  if (!containingRoot) {
    return finalizeDecision(
      {
        decision: 'force_ask',
        rule: 'outside_workspace',
        reason: '[MF Hook] Write/Edit target is outside all workspace roots and artifact directory.',
        targetHint: path.basename(targetPath) || 'outside'
      },
      ctx
    );
  }

  const relTarget = toRepoRel(targetPath, containingRoot);
  const approvals = loadActiveValidApprovals(containingRoot);

  // Step 5: Guardrail protection inside workspace (ed25519 HEAD signers only; ignores process.env.ALLOW_GUARDRAILS)
  if (matchGuardrailPath(relTarget)) {
    const authorized = approvals.valid.some(
      ({ data }) =>
        data.allow_guardrails === true &&
        Array.isArray(data.allowed_paths) &&
        matchAnyGlob(data.allowed_paths, relTarget, { caseInsensitive: process.platform === 'win32' })
    );
    if (!authorized) {
      return finalizeDecision(
        {
          decision: 'deny',
          rule: 'guardrail',
          reason: `[MF Hook] Guardrail file "${relTarget}" requires a valid Ed25519 APPROVAL.json with allow_guardrails: true.`,
          targetHint: path.basename(relTarget) || 'guardrail'
        },
        ctx
      );
    }
  }

  // Step 6: Protect sealed files listed in active valid APPROVAL.json spec_hashes
  if (approvals.valid.length > 0 && isSealedSpecFile(relTarget, approvals.valid)) {
    return finalizeDecision(
      {
        decision: 'deny',
        rule: 'sealed_spec',
        reason: `[MF Hook] Sealed spec file "${relTarget}" is Anti-Drift protected; track live progress via update_steps.`,
        targetHint: path.basename(relTarget) || 'sealed_spec'
      },
      ctx
    );
  }

  // Step 7: Active valid non-archived L3 APPROVAL.json scope check (fast in-memory first, lazy git check-ignore on mismatch)
  if (approvals.valid.length > 0) {
    const combinedAllowed = approvals.valid.flatMap(({ data }) =>
      Array.isArray(data.allowed_paths) ? data.allowed_paths : []
    );
    const normRel = relTarget.replace(/\\/g, '/').replace(/^\.\//, '');
    const inSpecs = normRel.toLowerCase().startsWith('specs/');
    const inAllowed = matchAnyGlob(combinedAllowed, normRel, { caseInsensitive: process.platform === 'win32' });
    if (!inSpecs && !inAllowed && !isGitIgnored(containingRoot, normRel)) {
      return finalizeDecision(
        {
          decision: 'force_ask',
          rule: 'scope_ask',
          reason: `[MF Hook] Target "${normRel}" is outside active APPROVAL.json allowed_paths.`,
          targetHint: path.basename(normRel) || 'scope'
        },
        ctx
      );
    }
  }

  // Step 8: Otherwise allow
  return { decision: 'allow' };
}

async function main() {
  try {
    const input = await readStdinJson();
    emit(evaluatePreTool(input));
  } catch {
    emit({
      decision: 'force_ask',
      reason: '[MF Hook] Internal error — manual confirmation required'
    });
  }
}

main();
