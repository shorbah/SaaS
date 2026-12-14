# Data Model: Master Foundation v7.0.0

<div dir="rtl" style="text-align: right; direction: rtl;">

تمثل الكيانات التالية البنية المنطقية للحكم والتنفيذ والتحقق داخل نظام الحراسة والخطافات وأداة الفحص (ملفات JSON وذاكرة تشغيل دون قاعدة بيانات، وبلا اعتماديات خارجية).

## 1. `HarnessProfile` (`MF_PROFILE` — مصدر خارج المستودع)

| الحقل | النوع | القيم المسموحة | الوصف والقيود |
|:---|:---|:---|:---|
| `profile` | `string` | `solo-fast` \| `production-strict` | يضبط سلوك بوابة المحادثة لمهام `L0`/`L1` غير الحساسة فقط. الافتراضي الآمن عند غياب الخطافات أو إعداد المستخدم هو **`production-strict`**. |
| `source` | `string` | `env:MF_PROFILE` \| `~/.mf/profile` \| `default` | يُقرأ **حصراً من خارج المستودع** (يُمنع قراءته من ملف داخل المستودع حتى لا يخفض مستودع غير موثوق مستوى الحماية لنفسه)، ويحقنه `PreInvocation` في السياق. |
| `floor_rule_locked` | `boolean` | `true` (ثابت) | مقفل في كلا الوضعين: `L2 الحساس` و `L3` والخطوط الحمراء تنتظر موافقة صريحة دائماً. |

## 2. `RuntimeHookDecision` (مخرجات الخطافات — قائمة بيضاء صارمة لـ `protojson`)

- **`PreToolUseOutput`** (المفاتيح المسموحة فقط):
  - `decision`: `"allow"` | `"deny"` | `"ask"` | `"force_ask"` (إلزامي).
  - `reason`: `string` (اختياري).
  - `permissionOverrides`: `string[]` (اختياري، متوافق مع `hooks.md` عند `ask`/`allow`).
  - `overwrite`: `object` (اختياري).
- **`PreInvocationOutput`** (المفاتيح المسموحة فقط):
  - `injectSteps`: `Array<{"systemMessage": {"systemMessage": string}}>` (اختياري).
  - `terminationBehavior`: `""` | `"terminate"` (اختياري).
- **وضع الخطاف (`MF_HOOK_MODE`):** `"enforce"` (افتراضي) | `"shadow"` (يُسجّل في `mf-hooks-audit.jsonl` بلا قيم أسرار ويرجع `{"decision":"allow"}`).

## 3. `HookSessionState` (حالة مفلترة آمنة — بدون سلاسل خام)

- **المسار:** `<artifactDirectoryPath>/scratch/.mf_hook_state.json`
- **الحقول المسموحة فقط (Whitelisted Primitives):**
  - `conversationId`: `string` (معرّف مفلتر).
  - `branchSlug`: `string` (اسم الفرع المقروء من `.git/HEAD` مع دعم `Git Worktrees` عبر `resolveGitDir`، مفلتر بنمط `[a-zA-Z0-9._/-]` ومقصوص ≤ 64 حرفاً).
  - `profile`: `"solo-fast"` | `"production-strict"`.
  - `approvalState`: `"none"` | `"active"` | `"invalid_or_expired"`.
  - `hookMode`: `"enforce"` | `"shadow"`.
  - `injectedAt`: `string` (ISO-8601).

## 4. `HookAuditLogEntry` (سجل JSONL خالٍ من الأسرار)

- **المسار:** `<artifactDirectoryPath>/scratch/mf-hooks-audit.jsonl`
- **الحقول:** `ts` (ISO-8601), `mode` (`"shadow" | "enforce"`), `tool`, `rule` (معرّف القاعدة مثل `secret_read`, `egress`, `destructive_win`, `guardrail`, `scope_ask`), `decision`, `targetHint` (اسم ملف أو فئة مختصرة فقط — **يُحظر** تسجيل قيم أسرار أو نصوص أوامر حساسة).

## 5. `ApprovalEnvelope` (استمرار وتوسيع عقد `APPROVAL.json`)

- يحافظ على كافة حقول `v6.5.1` (`approval_id`, `decision`, `approver_id`, `approved_at`, `repository_id`, `environment`, `base_commit`, `spec_hashes`, `allowed_paths`, `expires_at`, `allow_guardrails`, `signature`).
- **التحديثات في `v7.0.0`:**
  - استبعاد `specs/archive/**` من النطاق النشط.
  - الاعتماد المنتهي أو غير الصالح = **لا صلاحية حراسة ولا نطاق نشط** في `PreToolUse` (مع بقاء `pre-commit` و CI `Fail-Closed`).
  - توسيع `GUARDRAIL_PATTERNS` في `scripts/check-approval.mjs` لتشمل: `.agents/hooks.json`, `scripts/hooks/**`, `scripts/test-hooks.mjs`, `scripts/skill-lint.mjs`, `scripts/generate-bundle.mjs`.
  - في الخطاف المحلي: التحقق من الموقّعين من `git show HEAD:.mf/allowed_signers.json` (كاش كسول بـ mtime) وبخوارزمية **`ed25519` فقط** (مع بقاء التوافق الكامل مع RSA/HMAC داخل `scripts/check-approval.mjs`).

## 6. `SkillEvalSuite` (`.agents/skills/master-foundation/evals/evals.json` — 10–12 حالة مركزة)

- **`SkillEvalSuite`**: `skill_name: "master-foundation"`, `version: "7.0.0"`, `evals: SkillEvalCase[]` (10–12 حالة مركزة تغطي: `profile-fast`, `profile-strict`, `routing`, `security-redline`, `non-trigger`, `ai-mcp`, `advisory`).
- **`SkillEvalCase`**: `id`, `category`, `profile`, `prompt`, `expected_level`, `expected_behavior`, `assertions[]`.

## 7. `AdvisoryRule` (قاعدة التوصية الاستشارية المختصرة — 3 أسطر، بلا أسماء موديلات)

1. الافتراضي دائماً: وراثة نموذج الجلسة والجهد المتوازن (`medium`) دون تبديل أو تصعيد صامت.
2. اقترح تعميق التفكير/الموديل (بسطر واحد قبل التنفيذ) **فقط** في مهام `L3` أو `AUDIT` أو عند التعثر المتكرر، واترك القرار للمطور.
3. **لا توصية** إطلاقاً في مهام `solo-fast L0–L1` أو الاستعلامات البسيطة.

## 8. شجرة قرار `PreToolUse` (متطابقة 1-to-1 مع `contracts/hooks-contract.md` §2)

</div>

<div dir="ltr" style="text-align: left;">

```text
[PreToolUse: run_command | read_file | view_file | write_file | edit_file |
             write_to_file | replace_file_content | multi_replace_file_content |
             grep_search | find_by_name | list_dir]
   │  (Read stdin via async stream; wrap main() in try/catch -> force_ask on error for writes/commands)
   │  (Inspect path/search/command string values recursively in toolCall.args, EXCLUDING write/edit body keys
   │   Content/Replacement/Target/CodeContent/ArtifactMetadata; normalize Windows case, trailing ./space,
   │   ::$DATA, realpathSync.native on nearest existing parent, PowerShell backticks)
   │
   ├─► 1. Secret pattern (excluding .example/.sample/.template/.dist/.pub)?
   │        ├─ Read/Print verb or env-dump (read_file/view_file/grep_search/cat/type/Get-Content/printenv/Env:)?
   │        │    └─► YES ──► deny (or log+allow if MF_HOOK_MODE=shadow)
   │        ├─ Existence-only check without reading values (Test-Path .env per Red Line #2)?
   │        │    └─► YES ──► allow
   │        └─ Other mutating/copy verb on secret path (rm/mv/cp/etc.)?
   │             └─► YES ──► force_ask
   │
   ├─► 2. File tool ONLY (NOT run_command) targeting inside input.artifactDirectoryPath?
   │        └─► YES ──► allow
   │
   ├─► 3. run_command matches Destructive (Linux/Windows, minus node_modules/dist/.next cleanup,
   │      with DROP/TRUNCATE scoped to DB clients only) OR Egress (curl -d/iwr Post/scp/npm publish/git remote add)
   │      OR Bypass/Signing (--no-verify/ALLOW_GUARDRAILS=true/core.hooksPath/--allow-unsigned/--allow-guardrails/--seal/--generate-key/--sign-key)?
   │        └─► YES ──► force_ask
   │
   ├─► 4. Write/Edit target outside ALL workspace roots (input.workspacePaths + input.cwd) and outside artifactDirectoryPath?
   │        └─► YES ──► force_ask
   │
   ├─► 5. Write/Edit target inside workspace matches GUARDRAIL_PATTERNS?
   │        ├─ Lazy ed25519-verified active APPROVAL.json (signers from git show HEAD:.mf/allowed_signers.json,
   │        │  ignoring process.env.ALLOW_GUARDRAILS) with allow_guardrails:true AND path in allowed_paths?
   │        │    └─► YES ──► allow
   │        └─ NO (missing / invalid / expired = no guardrail authority) ──► deny
   │
   ├─► 6. Write/Edit targets a sealed file listed in active valid APPROVAL.json spec_hashes?
   │        └─► YES ──► deny (Anti-Drift protected; track progress via update_steps)
   │
   ├─► 7. Active valid non-archived L3 APPROVAL.json exists in specs/?
   │        ├─ Fast in-memory check FIRST: under specs/** OR matches allowed_paths? ──► YES ──► allow
   │        ├─ Lazy fallback ONLY on mismatch: git check-ignore? ──► YES ──► allow
   │        └─ NO (outside allowed_paths) ──► force_ask
   │
   └─► 8. Otherwise ──► allow
```

</div>
