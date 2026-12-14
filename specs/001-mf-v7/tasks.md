# Tasks: Master Foundation v7.0.0 — Unhobbled & Hardened Agent Harness

**Input**: Design documents from `specs/001-mf-v7/`  
**Prerequisites**: [plan.md](./plan.md) (required), [spec.md](./spec.md) (required), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/hooks-contract.md](./contracts/hooks-contract.md), [contracts/evals-schema.md](./contracts/evals-schema.md), [quickstart.md](./quickstart.md)  
**Single Source of Truth**: تعديلات مهارة `master-foundation` تُجرى في **`.agents/skills/master-foundation/`** ثم تُزامَن آلياً إلى `skills/master-foundation/` والمجلدات العالمية عبر `scripts/sync-skills.ps1`.  
**Anti-Drift Execution Rule**: بعد ختم `specs/001-mf-v7/APPROVAL.json` (بـ `--expires-in 21 --allow-guardrails` وتمرير جميع الملفات الـ 9 داخل `specs/001-mf-v7/` بعد دمج PR #7 في `main`)، **يُمنع تعديل مربعات `- [ ]` داخل هذا الملف (`tasks.md`)** حتى لا ينكسر فحص `spec_hashes`؛ وتُتابع حالة المهام الحية عبر `update_steps` فقط.  
**Tests**: إلزامية بنهج TDD (`Red → Green → Refactor`) وتُراجع بـ `test-guard`، كما تُراجع الوثائق بـ `docs-guard`.

<div dir="rtl" style="text-align: right; direction: rtl;">

---

## Phase 1: Setup & Baseline Snapshot

- [ ] T001 Verify frozen `v6.5.1` baseline metrics for `AGENTS.md` (`1,740 B` / `1,157 chars`), `.agents/skills/master-foundation/SKILL.md` (`13,169 B` / `8,379 chars`), and `.agents/skills/master-foundation/references/workflow.md` (`19,427 B` / `12,399 chars`) totaling `34,336 B` / `21,935 chars` (targets: `≤ 22,318 B`, `≤ 14,257 chars`, ≥ 35% estimated token reduction) before any edits
- [ ] T002 Create `scripts/hooks/` directory and confirm baseline passes via `node scripts/test-check-approval.mjs` and `node scripts/generate-bundle.mjs --check-rules`

---

## Phase 2: Foundational (`scripts/check-approval.mjs` Exports, Guardrails & Windows Case)

> **TDD: Write failing tests in `T003` (`Red`) BEFORE implementing `T004` (`Green`)**

- [ ] T003 [P] Add failing regression tests in `scripts/test-check-approval.mjs` asserting: (a) `.agents/hooks.json`, `scripts/hooks/mf-pretool-guard.mjs`, `scripts/test-hooks.mjs`, `scripts/skill-lint.mjs`, and `scripts/generate-bundle.mjs` are blocked without signed `allow_guardrails: true`; (b) `findApprovalFiles` and `verifyApprovalRecord` (`{ skipBaseCommitCheck: true, quiet: true }`) are exported and verify real Ed25519 records accurately; (c) `globToRegex` supports Windows case-insensitive matching safely
- [ ] T004 Update `scripts/check-approval.mjs` to add `.agents/hooks.json`, `scripts/hooks/**`, `scripts/test-hooks.mjs`, `scripts/skill-lint.mjs`, and `scripts/generate-bundle.mjs` to `GUARDRAIL_PATTERNS`, export `findApprovalFiles` and `verifyApprovalRecord` (with optional `skipBaseCommitCheck: true`), add Windows case-insensitive matching option in `globToRegex`, and confirm `node scripts/test-check-approval.mjs` passes

---

## Phase 3: User Story 1 — Unhobbling & Concise English Agent Instructions (Priority: P1)

- [ ] T005 [P] [US1] Create `.agents/skills/master-foundation/references/approval-protocol.md` in concise English extracting the `APPROVAL.json` schema, RFC 8785 / Ed25519 signing rules, `--expires-in 21`, archive lifecycle (`specs/archive/`), strict scope checks, and Plannotator decision matrix
- [ ] T006 [P] [US1] Update `.agents/skills/master-foundation/SKILL.md` to `v7.0.0` in concise English (≤ 95 lines, preserving brief Arabic activation keywords in `description`), with AAIF frontmatter, `MF_PROFILE` (`solo-fast` vs `production-strict` from outside-repo user config), the 3-line model-agnostic Advisory Rule, `Context7` on doubt/version-sensitive APIs, and links to `approval-protocol.md` and `ai-and-agents.md`
- [ ] T007 [US1] Streamline `.agents/skills/master-foundation/references/workflow.md` in concise English removing chunked-read caps, rigid text-only single-question locks, fixed 3-retry stops, and unnecessary review stacking while referencing `approval-protocol.md` and `update_steps` progress tracking
- [ ] T008 [P] [US1] Convert remaining core references (`architecture-and-profiles.md`, `data-and-migrations.md`, `deliverables.md`, `decisions-adr.md`) to concise English AND update `skills/frontend-design/SKILL.md` to the clean justification-first guide

---

## Phase 4: User Story 2 — Hardened `PreToolUse` + `PreInvocation` Hooks & Red-Team Suite (Priority: P1)

> **TDD: Write `scripts/test-hooks.mjs` (`T009`, including +40 Red-Team cases) FIRST and confirm failure (`Red`) BEFORE implementing hooks (`T010`–`T013`)**

- [ ] T009 [US2] Write failing TDD + **+40 Red-Team bypass test suite** in `scripts/test-hooks.mjs` (running with `cwd = .agents/` AND against an Arabic + space temp workspace) covering:
  - Strict `protojson` stdout key allowlist for both `PreToolUse` and `PreInvocation`
  - `MF_HOOK_MODE=shadow|enforce` and secret-free JSONL audit logging (`ts, mode, tool, rule, decision, targetHint`)
  - Verb-aware secret protection (`deny` on read/print verbs & env dumps `printenv`/`env`/`Get-ChildItem Env:` across `.env`, `.npmrc`, `.aws/credentials`, `.netrc`, `.git-credentials`, `*.pfx`, `*.p12`, `*.tfstate`, `.pgpass`, `*.pem`, `*.key`, `.mf/id_*`; `allow` on existence-only `Test-Path .env` per Red Line #2; `force_ask` on mutating/copy verbs; `allow` on `.example`/`.sample`/`.template`/`.dist`/`.pub`)
  - Expanded matcher (`grep_search`, `find_by_name`, `list_dir`, `view_file`) and recursive scan of path/search/command strings in `toolCall.args` while excluding write/edit file-body keys (`Content`, `Replacement`, `Target`, `CodeContent`, `ArtifactMetadata`) so docs/tests mentioning `.env` are not falsely flagged
  - Tier 2 (`artifactDirectoryPath`) restricted to file tools ONLY (never `run_command`)
  - Windows & PowerShell hardening: case-insensitive globs, trailing `.`/` ` & `::$DATA` stripping, Junction resolution via `fs.realpathSync.native` on nearest existing parent, PowerShell backtick normalization, Windows destructive commands (`Remove-Item -Recurse`, `rd /s`, `del /s`, `git clean -fdx`, `git branch -D`, `git push -f`, `terraform destroy`, `docker volume rm`, `prisma migrate reset`), `node_modules`/`dist`/`.next` cleanup allowlist, DB-client-scoped `DROP`/`TRUNCATE`
  - Egress `force_ask` (`curl -d`, `iwr -Method Post`, `scp`, `npm publish`, `git remote add`) and Bypass/Signing `force_ask` (`--no-verify`, `ALLOW_GUARDRAILS=true`, `core.hooksPath`, `--allow-unsigned`, `--allow-guardrails`, `--seal`, `--generate-key`, `--sign-key`)
  - Lazy trust root via `git show HEAD:.mf/allowed_signers.json` (`ed25519` only in hook, with Git Worktree `.git` file support), ignoring `process.env.ALLOW_GUARDRAILS`, expired/invalid approval = no authority & no scope, `allowed_paths` → `force_ask` (fast in-memory `specs/**` & `allowed_paths` check before lazy `git check-ignore`), sealed `spec_hashes` → `deny`
  - Multi-root `workspacePaths`, `try/catch` `force_ask` fallback on internal error, async stream `stdin`, `PreInvocation` (`invocationNum === 0`, `.git/HEAD` direct read including Git Worktree `gitdir:` file, user-level `MF_PROFILE`, sanitized `.mf_hook_state.json`, fixed local template), and latency assertion (`< 2000ms` CI hard limit, warning `> 500ms`)
- [ ] T010 [P] [US2] Implement `scripts/hooks/mf-hook-lib.mjs` (zero external deps, explicit `root`/`workspacePaths` params, `resolveGitDir(root)` for standard repos & Git Worktrees, async stream `stdin` reader, Windows/PowerShell path & command normalizers, verb-aware secret & command classifiers with `Test-Path` existence allow, lazy `git show HEAD:.mf/allowed_signers.json` with mtime cache, `ed25519`-only verification via exported `verifyApprovalRecord`, user-level `MF_PROFILE` reader from `env:MF_PROFILE` / `~/.mf/profile` defaulting to `production-strict`, and secret-free `MF_HOOK_MODE` JSONL logger with fields `ts, mode, tool, rule, decision, targetHint`)
- [ ] T011 [US2] Implement `scripts/hooks/mf-pretool-guard.mjs` implementing the exact 8-step decision tree in `contracts/hooks-contract.md` & `data-model.md` §8 with recursive `toolCall.args` scanning (excluding write/edit body keys `Content`/`Replacement`/`Target`/`CodeContent`/`ArtifactMetadata`), fast in-memory `allowed_paths` check before lazy `git check-ignore`, and `try/catch` `force_ask` fallback
- [ ] T012 [P] [US2] Implement `scripts/hooks/mf-session-context.mjs` (`PreInvocation` only, `invocationNum === 0`, direct `.git/HEAD` reader via `resolveGitDir` for Git Worktree compatibility, filtered `.mf_hook_state.json`, fixed local template without raw strings, `try/catch` returning `{}`)
- [ ] T013 [US2] Create `.agents/hooks.json` wiring `PreToolUse` (with expanded `matcher` including `grep_search|find_by_name|list_dir|view_file`) and `PreInvocation` (flat array) per `hooks.md`, and run `node scripts/test-hooks.mjs` to confirm 100% pass (Green)
- [ ] T014 [US2] **Mandatory Live Acceptance Test on Antigravity:** Trigger real Antigravity tool calls against `.agents/hooks.json` (verify `PreInvocation` context injection and `PreToolUse` blocking/prompting live without silent `protojson` fail-open) and record observed evidence
- [ ] T015 [US2] Update `.agents/skills/master-foundation/references/security.md` in concise English documenting `hooks.json`, `MF_HOOK_MODE=shadow|enforce`, verb-aware secrets, `egress`, Windows/PowerShell hardening, `Skills over MCP`, and explicitly stating GitHub Actions CI is the true tamper-proof trust root

---

## Phase 5: User Story 3 — Platform Capabilities & 3-Line Advisory (Priority: P2)

- [ ] T016 [P] [US3] Create `.agents/skills/master-foundation/references/ai-and-agents.md` in concise English covering the 3-line model-agnostic Advisory Rule, `Persistent Mode` guardrails, `Prefix Caching`, `Thought Signatures`, MCP `Tool Search` (`defer_loading`), `Programmatic Tool Calling`, and `Skills over MCP`
- [ ] T017 [P] [US3] Update `.agents/skills/master-foundation/references/skills-map.md` in concise English (trigger `Context7` on doubt or version-sensitive libraries, integrate `impeccable` `detect`/`shot`, decoupled browser evaluator, `ask_question`, no hardcoded external tool versions)
- [ ] T018 [P] [US3] Update `.agents/skills/master-foundation/references/ui-and-brand.md` in concise English adding decoupled Browser Evaluator and deterministic `impeccable detect` check
- [ ] T019 [P] [US3] Update `.agents/skills/master-foundation/references/git-and-environments.md` in concise English aligning `Request Review` Sandbox, `Git Worktree`, and `Conversation Forking`

---

## Phase 6: User Story 4 — `scripts/skill-lint.mjs` & Focused Evals (Priority: P2)

> **TDD: Create `scripts/skill-lint.mjs` (`T020`) BEFORE finalizing `evals.json` (`T021`)**

- [ ] T020 [US4] Create `scripts/skill-lint.mjs` validating `.agents/skills/master-foundation/evals/evals.json` (10–12 focused cases, 7 categories), `SKILL.md` budgets (`≤ 100` lines, `description ≤ 1024` chars with Arabic activation keywords), reference links, and `SC-001` reduction measured in **estimated tokens, characters, and bytes** vs `v6.5.1` baseline (`34,336 B` / `21,935 chars` → targets `≤ 22,318 B`, `≤ 14,257 chars`, ≥ 35% tokens) — without any fragile version-number regex
- [ ] T021 [P] [US4] Create `.agents/skills/master-foundation/evals/evals.json` with 10–12 focused evaluation cases covering all 7 categories per `contracts/evals-schema.md`
- [ ] T022 [P] [US4] Update `.agents/skills/master-foundation/evals/trigger-evals.md` aligning with `v7.0.0` profiles, hooks, 3-line advisory, and Ablation Audit

---

## Phase 7: Documentation, Distribution Sync, CI & Verification (`docs-guard` & `test-guard`)

- [ ] T023 [P] Create `scripts/hooks/README.md` in Arabic documenting `PreToolUse` + `PreInvocation` contracts, `MF_HOOK_MODE=shadow|enforce`, verb-aware secrets, `egress`, Windows/PowerShell hardening, and live acceptance verification
- [ ] T024 Update `scripts/generate-bundle.mjs` for `v7.0.0` (concise English `CANONICAL_MF_BLOCK` harmonized so `L2-sensitive`/`L3` always wait while `L0/L1` follow `MF_PROFILE`; `${MF_VERSION}` in `.cursor/rules/master-foundation.mdc`; per-entry `lang` code fence for `evals.json`; updated preamble/tree/changelog; output `MASTER_FOUNDATION_V7_0_BUNDLE.md`) AND archive `MASTER_FOUNDATION_V6_5_BUNDLE.md` to `docs/archive/MASTER_FOUNDATION_V6_5_BUNDLE.md`
- [ ] T025 Update `scripts/sync-skills.ps1` (save with **UTF-8 BOM**; full sync for `master-foundation`; **copy-only** for `skills/frontend-design` without deleting unrelated global files) and `scripts/setup-device.ps1` (save with **UTF-8 BOM**; generalize `~/.gemini/GEMINI.md` replace regex `# بوابة المراجعة \(Master Foundation[^\)]*\)` and harmonize `L2-sensitive`/`L3` vs `L0/L1` `MF_PROFILE`; use `RemoteSigned`; run full verification suite; local-only `~/.gemini` parity)
- [ ] T026 [P] Update Arabic human-facing docs (`.agents/skills/master-foundation/README.md`, `README.md`, `new-device-setup.md` — remove `specify-cli==0.8.1`, `--ai agy` → `--integration agy`, `Bypass` → `RemoteSigned`, dynamic test verification) and align `.specify/memory/constitution.md` (`6.3.0` → `7.0.0`)
- [ ] T027 Update `.github/CODEOWNERS` (protect `.agents/hooks.json`), `.githooks/pre-commit` (**path-filtered** local test execution + `check-approval.mjs --strict-scope --staged-only`), and `.github/workflows/check-approval.yml` (full suite: `test-check-approval.mjs`, `test-hooks.mjs`, `skill-lint.mjs`, `generate-bundle.mjs --check-rules`)
- [ ] T028 Run `docs-guard` review across all updated/new docs and `test-guard` review across `scripts/test-hooks.mjs` and `scripts/test-check-approval.mjs`
- [ ] T029 Run `powershell -ExecutionPolicy RemoteSigned -File .\scripts\sync-skills.ps1`, `node scripts/generate-bundle.mjs --sync-rules`, and full verification (`node scripts/test-check-approval.mjs`, `node scripts/test-hooks.mjs`, `node scripts/skill-lint.mjs`, `node scripts/generate-bundle.mjs --check-rules`, `node scripts/check-approval.mjs --strict-scope`, and cross-folder SHA-256 parity with local-only `~/.gemini`) and attach real outputs
- [ ] T030 *(Post-Merge)* After merging `feat/mf-v7.0.0` PR into `main`, archive `specs/001-mf-v7/` to `specs/archive/001-mf-v7/` so the 21-day expiry does not block future PRs

</div>
