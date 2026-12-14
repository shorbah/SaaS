# Engineering Workflow

Applies in full to `L2`/`L3` software tasks; adapt proportionally for `L1` and bypass full ceremony for `L0`. Non-code deliverables follow `deliverables.md`.

## 1. Pre-flight & Exploration

- Check config/env variable **existence** only (never read secret values).
- Confirm you are on a feature branch, not `main` (see `git-and-environments.md`).
- Explore via targeted search (grep/symbol/file tree) and read full relevant files directly when context benefits; follow existing codebase types, naming, and patterns rather than inventing parallel abstractions.

## 2. Clarification & Planning (SDD)

- Ask clarifying questions only when a missing requirement materially affects correctness or safety; use structured multi-choice questions (`ask_question`) when options are clear, and state reasonable defaults for minor details.
- **Planning tiers:**
  - **L3 Large (Full SDD):** `speckit-specify` → `speckit-clarify` → `speckit-plan` → `speckit-tasks` → `Plannotator RTL` + signed `APPROVAL.json` (`references/approval-protocol.md`).
  - **L3 Medium (SDD-Lite):** Single unified plan `docs/plans/<name>.md` (goal, scope, risks, rollback) + signed `APPROVAL.json`.
  - **L2-sensitive:** Show exact SQL/diff in chat and wait for explicit approval (`Chat Gate`).
- **Live Progress & Anti-Drift:** After `APPROVAL.json` is sealed, **never** modify any sealed file under `specs/<name>/` (including `tasks.md` checkboxes). Track live progress with `update_steps` instead.

## 3. Live Documentation (`Context7`)

Check up-to-date docs for the installed version via `Context7` when unsure of signatures or working with fast-moving/version-sensitive libraries (Next.js, Supabase, React, Clerk, Tailwind, etc.). Skip for pure refactoring, business logic, or already-verified APIs in the repo.

## 4. Implementation & Pragmatic TDD

- **Logic, security, permissions, parsing, hooks, data transforms:** Write failing test first (`Red`), confirm failure, implement minimal passing code (`Green`), then clean up (`Refactor`).
- **Bugfixes:** Add a regression test that fails before the fix and passes after.
- **UI:** Verify visually and interactively in a real browser (decoupled Browser Evaluator / `impeccable`), not brittle mock unit tests.
- **Trivial (`L0`):** Build/lint and inspect output; no ceremonial unit tests.
- Build the smallest working slice first (YAGNI). Do not duplicate or stack redundant review passes when one focused gate covers the risk.

## 5. Quality Gates (Risk-Proportional)

| Gate | Checks | Fallback |
|:---|:---|:---|
| Clean Code (`clean-code-guard`) | Clarity, duplication, dead code, separation of concerns | Focused self-review + lint |
| Tests (`test-guard`) | Real behavioral assertions, failure sensitivity, no bloat | Manual check / mutation sanity |
| Docs (`docs-guard`) | README/CLI/API docs match actual code, zero drift | Diff-against-source review |
| UI (`webapp-testing` / `browser`) | Real flows, empty/error states, RTL, visual polish | Local run + interactive check |
| Security (`security.md`) | Red lines, auth/RLS, input validation, egress | Checklist in `security.md` |

Simplicity (YAGNI) beats dogmatic SOLID/DRY abstraction.

## 6. Verification & Recovery

1. Run real build, test, lint, typecheck, and approval checks as applicable.
2. **Log Truncation:** Attach concise, meaningful output excerpts (final summary or failure lines) rather than pasting full logs.
3. State explicitly what was verified, what was not verified, and any assumptions.
4. **Context Refresh:** On long `L3` tasks or after conversation compaction, re-read `SKILL.md`, `APPROVAL.json`, and `tasks.md` before continuing edits.
5. **Failure Recovery:** Diagnose the root cause and fix it cleanly; if repeated attempts stall without new signal, stop and report findings and options to the developer. Never silence tests, disable lint rules, add unjustified `@ts-ignore`/`any`, or weaken security to make a check pass.

## 7. Cross-Cutting Engineering Standards

- **Errors:** Handle every async failure explicitly; return safe user-facing messages without leaking internals.
- **Types & Boundaries:** Validate untrusted inputs at system boundaries; avoid unjustified `any`.
- **Performance & Logs:** Prefer minimal dependencies, avoid N+1 queries, and keep all logs free of secrets and raw PII.
