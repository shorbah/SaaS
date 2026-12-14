# Git, Environments, Worktrees & Mechanical Enforcement

## 1. Branch & Commit Workflow

- Use feature branches (`feat/...`, `fix/...`, `chore/...`) for shared repos and non-trivial changes; never edit `main` directly.
- Keep commits small and atomic; create a checkpoint commit before broad refactors.
- Never `git push --force` to shared branches, never push directly to `main`, and never deploy to production without explicit operational approval.
- PRs summarize: what changed, what was verified (with concise outputs), risks, and rollback plan.

## 2. Parallel Isolation (`Git Worktree` & `Conversation Forking`)

- **Git Worktree:** When multiple agents or parallel tracks edit code concurrently, isolate each track in its own `git worktree` and branch so two agents never mutate overlapping `allowed_paths` in the same working tree. Re-verify `base_commit` and full scope after integration.
- **Conversation Forking:** Fork conversations when exploring competing architectural hypotheses or running an independent audit/evaluation pass without polluting the primary implementation trajectory.

## 3. Environments & Sandbox (`Request Review`)

| Environment | Purpose | Agent Access |
|:---|:---|:---|
| `local` | Development & testing | Yes (within workspace & sandbox) |
| `preview` / `staging` | Integration review | Limited, explicit operational approval |
| `production` | Live users | **Zero** credentials held by agent |

- Prefer **Request Review** sandbox / terminal confirmation policies alongside `.agents/hooks.json` so risky host commands (`egress`, destructive ops, outside-workspace writes) always require interactive developer confirmation.

## 4. Mechanical Enforcement Layers (CI Is the Trust Root)

| Layer | Enforcement |
|:---|:---|
| Runtime Hooks (`.agents/hooks.json`) | `PreToolUse` (`mf-pretool-guard.mjs`) + `PreInvocation` (`mf-session-context.mjs`) |
| Local `pre-commit` (`.githooks/pre-commit`) | Path-filtered fast tests + `check-approval.mjs --strict-scope --staged-only` |
| GitHub Actions CI (**Tamper-Proof Trust Root**) | Full suite (`test-check-approval`, `test-hooks`, `skill-lint`, `check-rules`) + merge-tree verification against `origin/main` signers |
| Branch Protection & `CODEOWNERS` | Protect `main`, require status checks, guard `.agents/hooks.json` & `.mf/**` |
| Architecture & DB | Boundary lint rules, PITR backups, least-privilege app DB roles |

## 5. Keeping `AGENTS.md` Lean

Keep `AGENTS.md` concise (10–15 lines) and synchronized across all IDE rule files via `node scripts/generate-bundle.mjs --sync-rules` / `--check-rules`.
