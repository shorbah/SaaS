#!/usr/bin/env node
/**
 * Master Foundation v7.0.0 — Shared Runtime Hook Library
 * Zero external dependencies. Explicit root/workspacePaths (never relies on process.cwd()).
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  GUARDRAIL_PATTERNS,
  findApprovalFiles,
  isArchivedSpec,
  matchAnyGlob,
  rel,
  verifyApprovalRecord
} from '../check-approval.mjs';

export const FILE_READ_TOOLS = new Set(['read_file', 'view_file', 'grep_search', 'find_by_name', 'list_dir']);
export const FILE_WRITE_TOOLS = new Set([
  'write_file',
  'edit_file',
  'write_to_file',
  'replace_file_content',
  'multi_replace_file_content'
]);
export const ALL_FILE_TOOLS = new Set([...FILE_READ_TOOLS, ...FILE_WRITE_TOOLS]);

export const EXCLUDED_WRITE_BODY_KEYS = new Set([
  'Content',
  'Replacement',
  'Target',
  'CodeContent',
  'ArtifactMetadata',
  'ReplacementContent',
  'TargetContent'
]);

const SAFE_TEMPLATE_SUFFIXES = ['.example', '.sample', '.template', '.dist', '.pub'];
const REGENERABLE_DIRS_RE = /^(?:\.[\\/])?(?:node_modules|dist|\.next)[\\/]?$/i;

const headSignersCache = new Map();

export async function readStdinJson() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

export function getHookMode() {
  return process.env.MF_HOOK_MODE === 'shadow' ? 'shadow' : 'enforce';
}

export function readUserProfile() {
  const envVal = (process.env.MF_PROFILE || '').trim();
  if (envVal === 'solo-fast' || envVal === 'production-strict') {
    return { profile: envVal, source: 'env:MF_PROFILE' };
  }
  try {
    const profileFile = path.join(os.homedir(), '.mf', 'profile');
    if (fs.existsSync(profileFile)) {
      const fileVal = fs.readFileSync(profileFile, 'utf8').split(/\r?\n/)[0].trim();
      if (fileVal === 'solo-fast' || fileVal === 'production-strict') {
        return { profile: fileVal, source: '~/.mf/profile' };
      }
    }
  } catch {
    // Fallback safely to production-strict
  }
  return { profile: 'production-strict', source: 'default' };
}

export function resolveGitDir(root) {
  if (!root) return null;
  const dotGit = path.join(root, '.git');
  try {
    const stat = fs.lstatSync(dotGit);
    if (stat.isDirectory()) return dotGit;
    if (stat.isFile()) {
      const content = fs.readFileSync(dotGit, 'utf8');
      const m = content.match(/^gitdir:\s*(.+)$/im);
      if (m) return path.resolve(root, m[1].trim());
    }
  } catch {
    return null;
  }
  return null;
}

export function readBranchSlug(root) {
  const gitDir = resolveGitDir(root);
  if (!gitDir) return 'no-git';
  try {
    const firstLine = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').split(/\r?\n/)[0].trim();
    let raw = firstLine;
    if (firstLine.startsWith('ref: refs/heads/')) {
      raw = firstLine.slice('ref: refs/heads/'.length);
    } else if (firstLine.startsWith('ref: ')) {
      raw = firstLine.slice('ref: '.length);
    } else if (/^[0-9a-f]{7,40}$/i.test(firstLine)) {
      raw = firstLine.slice(0, 12);
    }
    const safeMatch = raw.match(/^[a-zA-Z0-9._/-]+/);
    return (safeMatch ? safeMatch[0] : 'detached').slice(0, 64);
  } catch {
    return 'unknown';
  }
}

export function stripWindowsPathTricks(rawPath) {
  let cleaned = String(rawPath || '').trim().replace(/^["']|["']$/g, '');
  if (!cleaned) return '';
  // Preserve Windows drive prefix (e.g. C:\ or D:/) while stripping NTFS ADS (:stream / ::$DATA)
  const driveMatch = cleaned.match(/^([a-zA-Z]:[\\/])(.*)$/);
  let prefix = '';
  let rest = cleaned;
  if (driveMatch) {
    prefix = driveMatch[1];
    rest = driveMatch[2];
  }
  const sep = rest.includes('\\') && !rest.includes('/') ? '\\' : '/';
  const parts = rest.split(/[\\/]/).map((seg) => {
    if (!seg || seg === '.' || seg === '..') return seg;
    const withoutAds = seg.replace(/:.*$/, '');
    return withoutAds.replace(/[. ]+$/, '');
  });
  return prefix + parts.join(sep);
}

export function resolveNearestRealPath(targetPath, baseDir) {
  const cleaned = stripWindowsPathTricks(targetPath);
  if (!cleaned) return '';
  const abs = path.isAbsolute(cleaned) ? path.normalize(cleaned) : path.resolve(baseDir, cleaned);
  const tail = [];
  let cur = abs;
  while (true) {
    if (fs.existsSync(cur)) {
      try {
        const real = fs.realpathSync.native ? fs.realpathSync.native(cur) : fs.realpathSync(cur);
        return tail.length ? path.join(real, ...tail.reverse()) : real;
      } catch {
        return abs;
      }
    }
    const parent = path.dirname(cur);
    if (parent === cur) return abs;
    tail.push(path.basename(cur));
    cur = parent;
  }
}

export function isPathInside(targetPath, parentDir) {
  if (!targetPath || !parentDir) return false;
  const realParent = resolveNearestRealPath(parentDir, parentDir);
  const realTarget = resolveNearestRealPath(targetPath, realParent);
  const normParent = process.platform === 'win32' ? realParent.toLowerCase() : realParent;
  const normTarget = process.platform === 'win32' ? realTarget.toLowerCase() : realTarget;
  const r = path.relative(normParent, normTarget);
  return r === '' || (!r.startsWith('..') && !path.isAbsolute(r));
}

export function isSecretPath(rawPath) {
  const cleaned = stripWindowsPathTricks(rawPath).replace(/\\/g, '/').toLowerCase();
  if (!cleaned) return false;
  const base = path.posix.basename(cleaned);
  for (const suffix of SAFE_TEMPLATE_SUFFIXES) {
    if (base.endsWith(suffix)) return false;
  }
  if (base === '.env' || base.startsWith('.env.')) return true;
  if (
    base === '.npmrc' ||
    base === '.netrc' ||
    base === '.git-credentials' ||
    base === '.pgpass' ||
    base === 'credentials.json'
  ) {
    return true;
  }
  if (/^id_(?:rsa|ed25519)/.test(base)) return true;
  if (/\.(?:pem|key|pfx|p12|tfstate)$/.test(base) || /\.tfstate\./.test(base)) return true;
  if (/(?:^|\/)\.aws\/credentials$/.test(cleaned)) return true;
  if (/(?:^|\/)\.mf\/id_[^/]+$/.test(cleaned)) return true;
  return false;
}

export function normalizePowerShellCommand(cmd) {
  return String(cmd || '').replace(/`([a-zA-Z0-9._\-\\/:])/g, '$1');
}

function splitCommandSegments(cmd) {
  return cmd
    .split(/(?:&&|\|\||[;\r\n])+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function tokenizeArgs(segment) {
  const tokens = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(segment)) !== null) {
    tokens.push(m[1] ?? m[2] ?? m[3]);
  }
  return tokens;
}

function isExistenceOnlySegment(segment) {
  return /^\s*(?:Test-Path(?:\s+-(?:Path|LiteralPath))?|(?:\[|test)\s+-[efds])\s+["']?[^\s"'|;&]+["']?\s*\]?\s*$/i.test(
    segment
  );
}

function isRegenerableOnlyDelete(segment) {
  const tokens = tokenizeArgs(segment);
  if (tokens.length < 2) return false;
  const cmd = tokens[0].toLowerCase();
  const isRm = cmd === 'rm' || cmd === 'remove-item' || cmd === 'ri' || cmd === 'del' || cmd === 'erase';
  if (!isRm) return false;
  const targets = [];
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.startsWith('-') || t.startsWith('/')) continue;
    targets.push(t);
  }
  return targets.length > 0 && targets.every((t) => REGENERABLE_DIRS_RE.test(t));
}

export function classifyCommand(rawCmd) {
  const norm = normalizePowerShellCommand(rawCmd);
  const segments = splitCommandSegments(norm);
  let pendingForceAsk = null;

  for (const seg of segments) {
    // 1a. Env dumps -> deny
    if (
      /\bprintenv\b/i.test(seg) ||
      /(?:^|\s)env(?:\s*$|\s+\|)/i.test(seg) ||
      /\b(?:Get-ChildItem|gci|dir|ls)\s+(?:-[a-z]+\s+)*env:/i.test(seg)
    ) {
      return {
        decision: 'deny',
        rule: 'secret_env_dump',
        reason: '[MF Hook] Reading environment variables is blocked by Secret Hygiene (Red Line #2).',
        targetHint: 'env'
      };
    }

    // 1b. Secret path referenced in command (verb-aware)
    if (!isExistenceOnlySegment(seg)) {
      const tokens = tokenizeArgs(seg);
      const secretToken = tokens.find((tok) => {
        if (tok.startsWith('-') && !tok.includes('/') && !tok.includes('\\')) return false;
        return isSecretPath(tok);
      });
      if (secretToken) {
        const isReadVerb =
          /\b(?:cat|type|Get-Content|gc|more|less|head|tail|grep|Select-String|sls|findstr|base64|awk|sed|strings|xxd|od)\b/i.test(
            seg
          ) ||
          (/\b(?:node|python|python3|pwsh|powershell)\b/i.test(seg) &&
            /\b(?:readFile|readFileSync|open\(|Get-Content|console\.log|print\()\b/i.test(seg));
        const hint = path.basename(stripWindowsPathTricks(secretToken)) || 'secret';
        if (isReadVerb) {
          return {
            decision: 'deny',
            rule: 'secret_read',
            reason: `[MF Hook] Reading secret "${hint}" is blocked by Secret Hygiene (Red Line #2).`,
            targetHint: hint
          };
        }
        pendingForceAsk ||= {
          decision: 'force_ask',
          rule: 'secret_mutate',
          reason: `[MF Hook] Mutating or copying secret "${hint}" requires explicit confirmation.`,
          targetHint: hint
        };
      }
    }

    // 3a. Destructive Linux & Windows commands (with regenerable build-dir allowlist)
    const isRecursiveRemove =
      /\brm\s+(?:-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r|-r\s+-f|-f\s+-r)\b/i.test(seg) ||
      /\b(?:Remove-Item|ri|rm|del|erase)\b.*(?:-Recurse\b|\s-r\b)/i.test(seg);
    if (isRecursiveRemove && !isRegenerableOnlyDelete(seg)) {
      pendingForceAsk ||= {
        decision: 'force_ask',
        rule: 'destructive_cmd',
        reason: '[MF Hook] Recursive deletion outside regenerable build directories requires explicit approval.',
        targetHint: 'fs_delete'
      };
    } else if (
      /\b(?:rd|rmdir)\b.*\s\/s\b/i.test(seg) ||
      /\bdel\b.*\s\/s\b/i.test(seg) ||
      /\bgit\s+reset\s+--hard\b/i.test(seg) ||
      /\bgit\s+clean\b.*(?:-[a-z]*f[a-z]*d|-[a-z]*d[a-z]*f)/i.test(seg) ||
      /\bgit\s+branch\s+-D\b/.test(seg) ||
      /\bgit\s+push\b.*(?:--force\b|--force-with-lease\b|\s-f\b)/i.test(seg) ||
      /\bterraform\s+destroy\b/i.test(seg) ||
      /\bdocker\s+(?:volume|system)\s+(?:rm|prune)\b/i.test(seg) ||
      /\b(?:prisma\s+migrate\s+reset|supabase\s+db\s+reset)\b/i.test(seg)
    ) {
      pendingForceAsk ||= {
        decision: 'force_ask',
        rule: 'destructive_cmd',
        reason: '[MF Hook] Destructive command requires explicit approval (Red Line #1).',
        targetHint: 'destructive'
      };
    }

    // 3b. DB-client-scoped DROP / TRUNCATE
    if (
      /\b(?:psql|mysql|sqlite3|sqlcmd|supabase\s+db|prisma|drizzle|mongosh|pgcli)\b/i.test(seg) &&
      /\b(?:DROP\s+(?:TABLE|DATABASE|SCHEMA|INDEX|VIEW)|TRUNCATE\b)/i.test(seg)
    ) {
      pendingForceAsk ||= {
        decision: 'force_ask',
        rule: 'destructive_db',
        reason: '[MF Hook] Destructive database SQL (DROP/TRUNCATE) requires explicit approval.',
        targetHint: 'db_destructive'
      };
    }

    // 3c. Egress commands
    if (
      /\bcurl\b.*(?:\s-(?:d|F|T)\b|--data(?:-[a-z]+)?\b|--form\b|--upload-file\b)/i.test(seg) ||
      /\b(?:iwr|Invoke-WebRequest|irm|Invoke-RestMethod)\b.*-Method\s+(?:Post|Put|Patch)\b/i.test(seg) ||
      /\bscp\b/i.test(seg) ||
      /\bnpm\s+publish\b/i.test(seg) ||
      /\bgit\s+remote\s+add\b/i.test(seg)
    ) {
      pendingForceAsk ||= {
        decision: 'force_ask',
        rule: 'egress',
        reason: '[MF Hook] Outbound data/package egress command requires explicit confirmation.',
        targetHint: 'egress'
      };
    }

    // 3d. Guardrail bypass & cryptographic signing commands
    if (
      /--no-verify\b/i.test(seg) ||
      /ALLOW_GUARDRAILS\s*=/i.test(seg) ||
      /\bcore\.hooksPath\b/i.test(seg) ||
      /--allow-unsigned\b/i.test(seg) ||
      /--allow-guardrails\b/i.test(seg) ||
      /--seal\b/i.test(seg) ||
      /--generate-key\b/i.test(seg) ||
      /--sign-key\b/i.test(seg)
    ) {
      pendingForceAsk ||= {
        decision: 'force_ask',
        rule: 'bypass_or_signing',
        reason: '[MF Hook] Guardrail bypass or signing command requires explicit developer action.',
        targetHint: 'guardrail_bypass'
      };
    }
  }

  return pendingForceAsk;
}

export function collectArgStrings(args, excludeKeys = new Set(), out = []) {
  if (!args || typeof args !== 'object') return out;
  if (Array.isArray(args)) {
    for (const item of args) {
      if (typeof item === 'string') out.push(item);
      else if (item && typeof item === 'object') collectArgStrings(item, excludeKeys, out);
    }
    return out;
  }
  for (const [k, v] of Object.entries(args)) {
    if (excludeKeys.has(k)) continue;
    if (typeof v === 'string') out.push(v);
    else if (v && typeof v === 'object') collectArgStrings(v, excludeKeys, out);
  }
  return out;
}

const GIT_ENV_STRIP = [
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_COMMON_DIR',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_PREFIX'
];

function cleanGitEnv() {
  const env = { ...process.env };
  for (const k of GIT_ENV_STRIP) delete env[k];
  return env;
}

export function loadHeadSigners(root) {
  const gitDir = resolveGitDir(root);
  if (!gitDir) return null;
  let mtimeKey = '0';
  try {
    const headStat = fs.statSync(path.join(gitDir, 'HEAD'));
    mtimeKey = String(headStat.mtimeMs);
  } catch {
    // ignore
  }
  const cached = headSignersCache.get(root);
  if (cached && cached.mtimeKey === mtimeKey) {
    return cached.signers;
  }
  try {
    const raw = execFileSync('git', ['show', 'HEAD:.mf/allowed_signers.json'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      env: cleanGitEnv()
    });
    const signers = JSON.parse(raw);
    headSignersCache.set(root, { mtimeKey, signers });
    return signers;
  } catch {
    headSignersCache.set(root, { mtimeKey, signers: null });
    return null;
  }
}

export function loadActiveValidApprovals(root) {
  const specsDir = path.join(root, 'specs');
  const allApprovals = findApprovalFiles(specsDir);
  const activeFiles = allApprovals.filter((af) => !isArchivedSpec(af, root));
  if (activeFiles.length === 0) {
    return { state: 'none', valid: [], hasInvalid: false };
  }
  const allowedSigners = loadHeadSigners(root);
  const valid = [];
  let hasInvalid = false;

  for (const af of activeFiles) {
    const verdict = verifyApprovalRecord(af, {
      root,
      allowedSigners,
      allowUnsigned: false,
      skipBaseCommitCheck: true,
      allowedAlgs: ['ed25519'],
      quiet: true
    });
    if (verdict.ok && verdict.data) {
      valid.push({ path: af, data: verdict.data });
    } else {
      hasInvalid = true;
    }
  }

  return {
    state: valid.length > 0 ? 'active' : hasInvalid ? 'invalid_or_expired' : 'none',
    valid,
    hasInvalid
  };
}

export function isGitIgnored(root, relPath) {
  try {
    execFileSync('git', ['check-ignore', '-q', '--', relPath], {
      cwd: root,
      stdio: 'ignore',
      env: cleanGitEnv()
    });
    return true;
  } catch {
    return false;
  }
}

export function matchGuardrailPath(relPath) {
  return matchAnyGlob(GUARDRAIL_PATTERNS, relPath, { caseInsensitive: process.platform === 'win32' });
}

export function isSealedSpecFile(relPath, validApprovals) {
  const normTarget = relPath.replace(/\\/g, '/').replace(/^\.\//, '');
  const cmpTarget = process.platform === 'win32' ? normTarget.toLowerCase() : normTarget;
  for (const { data } of validApprovals) {
    const hashes = data.spec_hashes || data.files || {};
    for (const sealed of Object.keys(hashes)) {
      const normSealed = sealed.replace(/\\/g, '/').replace(/^\.\//, '');
      const cmpSealed = process.platform === 'win32' ? normSealed.toLowerCase() : normSealed;
      if (cmpTarget === cmpSealed) return true;
    }
  }
  return false;
}

export function appendAuditLog(artifactDirectoryPath, entry) {
  if (!artifactDirectoryPath) return;
  try {
    const scratchDir = path.join(artifactDirectoryPath, 'scratch');
    fs.mkdirSync(scratchDir, { recursive: true });
    const logPath = path.join(scratchDir, 'mf-hooks-audit.jsonl');
    const safeEntry = {
      ts: new Date().toISOString(),
      mode: entry.mode === 'shadow' ? 'shadow' : 'enforce',
      tool: String(entry.tool || 'unknown').slice(0, 64),
      rule: String(entry.rule || 'unknown').slice(0, 64),
      decision: String(entry.decision || 'allow').slice(0, 32),
      targetHint: String(entry.targetHint || '').slice(0, 80)
    };
    fs.appendFileSync(logPath, JSON.stringify(safeEntry) + '\n', 'utf8');
  } catch {
    // Audit log write failure must never break hook decision output
  }
}

export function findContainingRoot(resolvedPath, roots) {
  for (const root of roots) {
    if (isPathInside(resolvedPath, root)) return root;
  }
  return null;
}

export function toRepoRel(resolvedPath, root) {
  const realRoot = resolveNearestRealPath(root, root);
  return rel(resolvedPath, realRoot);
}
