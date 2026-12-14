# Cryptographic Approval & Anti-Drift Protocol

Authoritative contract for `L3` mechanical approval (`Plannotator RTL` + `APPROVAL.json` + `scripts/check-approval.mjs`).

## 1. Gate & Sealing Flow

1. **Visual Gate (Agent runs):**
   ```powershell
   plannotator annotate <path-to-plan> --gate --json --result-file .mf/gate-result.json
   ```
   Output MUST be written outside the spec directory (`.mf/gate-result.json` is gitignored).
2. **Cryptographic Seal (Developer ONLY — outside agent context):**
   ```powershell
   node scripts/check-approval.mjs --seal specs/<name>/APPROVAL.json \
     --from-result .mf/gate-result.json --approver <id> --expires-in 21 \
     --sign-key "$HOME/.mf/id_ed25519" --sign-alg ed25519 \
     --allowed-paths "<glob1,glob2>" <all-spec-files...>
   ```
   Add `--allow-guardrails` ONLY when modifying protected guardrail files (seals `"allow_guardrails": true`).
3. **Verification (Agent & CI):**
   ```powershell
   node scripts/check-approval.mjs --strict-scope
   ```

## 2. Plannotator Decision Matrix

| Decision / State | Required Agent Behavior |
|:---|:---|
| `"approved"` | Run `node scripts/check-approval.mjs`, then execute tasks without an extra chat gate. |
| `"approved-with-notes"` | Surface notes to the developer; clarify questions and confirm new tasks before sealing. |
| `"feedback"` | Revise plan/spec and re-open the gate (iterate until approved or developer redirects). |
| Dismissed / Error / Timeout | Stop immediately; write no implementation code; report what happened. |
| Headless / SSH / No display | Render plan in chat/artifact and wait for developer-signed approval outside agent context. |

## 3. `APPROVAL.json` Required Schema

- `approval_id`: UUID.
- `decision`: `"approved"` or `"approved-with-notes"`.
- `approver_id`, `approved_at`: Authorized signer ID and ISO-8601 timestamp.
- `repository_id`, `environment`: Prevents cross-repo replay.
- `base_commit`: Git commit SHA the plan was authored against.
- `spec_hashes`: SHA-256 map (CRLF normalized to LF for text, raw bytes for binary) of **every** file under `specs/<name>/`.
- `allowed_paths`: Explicit normalized globs of permitted change targets (no implicit wildcard).
- `expires_at`: ISO-8601 expiry (default `7` days; use `--expires-in 21` for multi-week `L3` work).
- `allow_guardrails` *(optional boolean)*: Required to edit any file in `GUARDRAIL_PATTERNS`.
- `signature`: `{ "alg": "ed25519", "value": "<hex>" }` over RFC 8785 Canonical JSON (root `signature` omitted).

## 4. Cryptographic & Threat-Model Rules

1. **Private Key Isolation:** Agents MUST NEVER read, copy, print, or invoke `~/.mf/id_ed25519`, nor create/modify `.mf/gate-result.json` or `APPROVAL.json` (no self-sealing). Keys default to passphrase-encrypted PKCS#8 PEM (`aes-256-cbc`).
2. **Signature-First, Fail-Closed:** `check-approval.mjs` and CI verify the cryptographic signature **first** against trusted signers from `origin/main` (`.mf/allowed_signers.json`). Missing signers, unsigned payloads, unauthorized signers, invalid signatures, or expired active records fail closed.
3. **Runtime Hook Verification:** Local `PreToolUse` hooks verify lazily against `git show HEAD:.mf/allowed_signers.json` (`ed25519` only) and treat invalid/expired approvals as granting **zero** guardrail authority and **zero** active scope. GitHub Actions CI (`Verify Spec Approval Integrity & Anti-Drift`) on the actual merge tree is the tamper-proof trust root (preventing TOCTOU).

## 5. Strict Scope, Guardrails & Anti-Drift

- **Scope coverage:** Tracked changes, staged changes (`--staged-only` in `pre-commit`), untracked files (`git status --porcelain -z -uall` supporting spaces/Unicode), renames/deletes, and resolved symlink targets (`fs.realpathSync.native`). Path traversal (`..`) and absolute patterns are rejected.
- **Guardrails:** Files matching `GUARDRAIL_PATTERNS` (`.githooks/**`, `.agents/hooks.json`, `scripts/hooks/**`, `scripts/check-approval.mjs`, `scripts/test-check-approval.mjs`, `scripts/test-hooks.mjs`, `scripts/skill-lint.mjs`, `scripts/generate-bundle.mjs`, `.github/workflows/**`, `.github/CODEOWNERS`, `.mf/**`, agent rule files, and `master-foundation` skill directories) require signed `allow_guardrails: true` AND an explicit path match.
- **Anti-Drift:** Never edit any sealed file under `specs/<name>/` (including `- [ ]` checkboxes in `tasks.md`) after sealing; track live progress via `update_steps`. If scope/architecture changes mid-flight, re-open the gate and re-seal.
- **Archive Lifecycle (`specs/archive/`):** After merging an `L3` PR into `main`, move `specs/<name>/` to `specs/archive/<name>/`. Archived approvals remain hash- and signature-verified for tamper resistance, are exempt from `expires_at`, and do not inject `allowed_paths` into active scope.
