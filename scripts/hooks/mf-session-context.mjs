#!/usr/bin/env node
/**
 * Master Foundation v7.0.0 — PreInvocation Session Context Hook
 * Fires on invocationNum === 0 only; direct .git/HEAD read (Worktree-aware); fixed template.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  getHookMode,
  loadActiveValidApprovals,
  readBranchSlug,
  readStdinJson,
  readUserProfile
} from './mf-hook-lib.mjs';

function emit(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

function sanitizeId(raw) {
  const m = String(raw || '').match(/^[a-zA-Z0-9._:-]+/);
  return (m ? m[0] : 'session').slice(0, 64);
}

function readPrevState(statePath) {
  try {
    if (!fs.existsSync(statePath)) return null;
    return JSON.parse(fs.readFileSync(statePath, 'utf8'));
  } catch {
    return null;
  }
}

function writeState(statePath, state) {
  try {
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n', 'utf8');
  } catch {
    // Non-fatal
  }
}

async function main() {
  try {
    const input = await readStdinJson();
    const invocationNum = Number(input?.invocationNum ?? 0);
    if (invocationNum > 0) {
      emit({});
      return;
    }

    const root = input?.cwd || (Array.isArray(input?.workspacePaths) ? input.workspacePaths[0] : '') || '';
    const conversationId = sanitizeId(input?.conversationId);
    const branchSlug = readBranchSlug(root);
    const { profile } = readUserProfile();
    const hookMode = getHookMode();
    const approvalState = root ? loadActiveValidApprovals(root).state : 'none';

    const statePath = input?.artifactDirectoryPath
      ? path.join(input.artifactDirectoryPath, 'scratch', '.mf_hook_state.json')
      : null;

    if (statePath) {
      const prev = readPrevState(statePath);
      if (
        prev &&
        prev.conversationId === conversationId &&
        prev.branchSlug === branchSlug &&
        prev.profile === profile &&
        prev.approvalState === approvalState &&
        prev.hookMode === hookMode
      ) {
        emit({});
        return;
      }
      writeState(statePath, {
        conversationId,
        branchSlug,
        profile,
        approvalState,
        hookMode,
        injectedAt: new Date().toISOString()
      });
    }

    const systemMessage = [
      `[MF v7.0.0] profile=${profile} | hookMode=${hookMode} | branch=${branchSlug} | approval=${approvalState}`,
      'Floor Rule, L2-sensitive, and L3 gates always require explicit approval. L0/L1 follow active profile.'
    ].join('\n');

    emit({
      injectSteps: [
        {
          systemMessage: {
            systemMessage
          }
        }
      ]
    });
  } catch {
    emit({});
  }
}

main();
