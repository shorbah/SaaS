# Feature Specification: Master Foundation v7.0.0 — Unhobbled & Hardened Agent Harness

**Feature Branch**: `feat/mf-v7.0.0`  
**Created**: 2026-12-12  
**Updated**: 2026-12-14  
**Status**: Ready for Plannotator RTL Gate  
**Input**: ترقية معيار `Master Foundation` من `v6.5.1` إلى `v7.0.0` بنطاق مركّز ومحصّن يجمع بين تحرير النماذج الحديثة (`Unhobbling` عبر تعليمات داخلية إنجليزية مختصرة ووضع `MF_PROFILE`)، وحراسة حتمية في وقت التشغيل (`PreToolUse` + `PreInvocation` بوضع `shadow|enforce` وفئة `egress` واختبارات Red-Team +40 حالة)، وتوصية استشارية مختصرة للموديل/التفكير، وأداة فحص خفيفة (`scripts/skill-lint.mjs`)، مع تأجيل المزايا الثانوية إلى `v7.1`.

<div dir="rtl" style="text-align: right; direction: rtl;">

## Scope Boundary (`v7.0.0` vs Deferred `v7.1`)

- **ضمن نطاق `v7.0.0`:**
  - خطافان حتميان فقط في `.agents/hooks.json`: `PreToolUse` (`mf-pretool-guard.mjs`) و `PreInvocation` (`mf-session-context.mjs` عند `invocationNum === 0` مع قراءة الفرع من `.git/HEAD` مباشرة).
  - وضع تشغيل الخطاف `MF_HOOK_MODE=shadow|enforce` مع سجل JSONL خالٍ من قيم الأسرار، وفئة `egress` (`force_ask`)، ومجموعة اختبارات Red-Team (+40 حالة التفاف) في `scripts/test-hooks.mjs`.
  - تحويل ملفات تعليمات الوكيل الداخلية (`SKILL.md`, `references/*.md`, `CANONICAL_MF_BLOCK`) إلى **إنجليزية مختصرة** (مع إبقاء كلمات تفعيل عربية مختصرة في `description` لـ `SKILL.md`)، وإبقاء الوثائق البشرية (`README.md`, `new-device-setup.md`, `master-foundation/README.md`, الخطط، الشات) بالعربية.
  - أداة `scripts/skill-lint.mjs` (10–12 حالة مركزة بدون regex هش لأرقام الإصدارات) وقياس `SC-001` بالتوكنز التقديرية والأحرف بجانب البايت.
  - توصية استشارية مختصرة (3 أسطر، بلا أسماء موديلات محددة) قبل التنفيذ، وتفعيل `Context7` عند الشك أو الإصدارات الحساسة.
  - فلترة `.githooks/pre-commit` بالمسارات المتغيرة (والفحص الكامل في CI)، وتحديث `.github/CODEOWNERS` و `.github/workflows/check-approval.yml`، وأرشفة `MASTER_FOUNDATION_V6_5_BUNDLE.md` إلى `docs/archive/`، ومواءمة `.specify/memory/constitution.md` إلى `7.0.0`.
- **مؤجّل صراحةً إلى `v7.1`:** `SessionStart`، `mf-postedit-sensor.mjs` (`PostToolUse`)، `check-updates.mjs` (`24h` TTL)، قالب `claude-hooks.json`، تثبيت الخطاف العالمي في `~/.gemini/config/hooks.json`، `scripts/verify.mjs`، و `tools.lock`.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - التطوير الرشيق المتدرج وتحرير النماذج (Adaptive Lane & Unhobbling) (Priority: P1)

كمطور يعمل مع نماذج حديثة، أريد أن تكيّف المهارة الإجراءات وفق وضع المشروع (`MF_PROFILE`: `solo-fast` مقابل `production-strict`) المُقرأ من إعداد على مستوى المستخدم خارج المستودع (والافتراضي `production-strict` عند غياب الخطافات)، وأن تكون تعليمات الوكيل الداخلية بالإنجليزية المختصرة بلا حشو إجرائي، مع بقاء الخطوط الحمراء و `Floor Rule` و `L2 الحساس` و `L3` محمية بلا استثناء.

**Why this priority**: يزيل الاحتكاك اليومي ويحقق وفراً حقيقياً في التوكنز والأحرف والبايت (SC-001 ≥ 35%) مع إغلاق تعارض القواعد بين `GEMINI.md`/`AGENTS.md` ووضع `solo-fast`.

**Independent Test**: قياس التوكنز التقديرية والأحرف والبايت عبر `scripts/skill-lint.mjs`، والتحقق من أن `L0/L1` تتبع `MF_PROFILE` بينما تنتظر `L2 الحساس` و `L3` الموافقة دائماً في كلا الوضعين.

**Acceptance Scenarios**:

1. **Given** `MF_PROFILE=solo-fast` مضبوطاً في إعداد المستخدم خارج المستودع وعلى فرع عمل غير `main`، **When** يطلب المطور تعديلاً شكلياً موضعياً (`L0`) في ملف غير حساس، **Then** ينفّذ الوكيل التعديل مباشرة ويتحقق من البناء ويعرض النتيجة دون توقف مسبق لانتظار "نفّذ".
2. **Given** `MF_PROFILE=solo-fast`، **When** يلمس الطلب المصادقة أو RLS أو قاعدة البيانات أو الأسرار أو المدفوعات (`Floor Rule`)، **Then** يرتفع التصنيف تلقائياً إلى `L2 الحساس` على الأقل ويعرض الوكيل الفرق/الاستعلام وينتظر موافقة صريحة قبل التطبيق.
3. **Given** `MF_PROFILE=production-strict` أو غياب الخطافات/إعداد المستخدم، **When** يُطلب أي تعديل من `L0` إلى `L3`، **Then** تُطبَّق بوابات المراجعة كاملة وبوابة `APPROVAL.json` المشفرة لمهام `L3`.
4. **Given** مهمة برمجية يقرأ فيها الوكيل `SKILL.md` و `workflow.md`، **When** يحمّل التعليمات، **Then** تكون مكتوبة بإنجليزية تقنية مختصرة خالية من قيود القراءة المجزأة وتكديس المراجعات غير اللازم، مع بقاء كلمات تفعيل عربية في `description` ووثائق بشرية عربية.

---

### User Story 2 - الحراسة الحتمية في وقت التشغيل ومقاومة الالتفاف (Hardened Runtime Hooks & Red-Team) (Priority: P1)

كمطور يعمل داخل Antigravity على Windows و POSIX، أريد خطافَي `PreToolUse` و `PreInvocation` بـ Node.js نقي (بلا اعتماديات خارجية) يحميان الأسرار بقواعد واعية بالفعل (`verb-aware`)، ويعترضان الأوامر التدميرية وأوامر التسريب (`egress`) وأوامر الالتفاف على الحراسة (`--no-verify`, `--seal`, إلخ)، ويغلقان ثغرات Windows/PowerShell (`Junctions`, `::$DATA`, backticks, case-insensitivity)، مع دعم وضع `MF_HOOK_MODE=shadow|enforce` وسجل JSONL بلا أسرار.

**Why this priority**: يحوّل الأمان من نص إرشادي إلى حاجز تشغيلي حتمي مقاوم لحالات الالتفاف الواقعية دون تعطيل العمل اليومي بحجب خاطئ (`False Positives`).

**Independent Test**: تشغيل `node scripts/test-hooks.mjs` (شاملاً +40 حالة Red-Team وتشغيلاً من `.agents/` وبمسار عربي ومسافة) + اختبار قبول حي إلزامي على Antigravity في `T014`.

**Acceptance Scenarios**:

1. **Given** جلسة نشطة بوضع `enforce`، **When** تحاول أداة قراءة/طباعة سر (`.env`, `.npmrc`, `.aws/credentials`, `.netrc`, `.git-credentials`, `*.pfx`, `*.p12`, `*.tfstate`, `.pgpass`, `*.pem`, `*.key`, `.mf/id_*`, `printenv`/`Get-ChildItem Env:`) عبر `read_file`/`view_file`/`grep_search`/`find_by_name`/`list_dir` أو أوامر طباعة (`cat`/`type`/`Get-Content`/`grep`)، **Then** يصدر `decision: "deny"` فوراً، بينما تُستثنى قوالب `.example`/`.sample`/`.template`/`.dist` وملفات `.pub` وفحوصات الوجود الصرف بدون قراءة قيم (`Test-Path .env` تنفيذاً للخط الأحمر #2)، وتتحول الأفعال التعديلية/النقل (`rm`/`mv`/`cp`) إلى `force_ask`.
2. **Given** جلسة نشطة، **When** يُنفَّذ أمر تدميري (Linux أو Windows مثل `Remove-Item -Recurse`, `rd /s`, `del /s`, `git clean -fdx`, `git branch -D`, `git push -f`, `terraform destroy`, `docker volume rm`, `prisma migrate reset` أو `DROP`/`TRUNCATE` عبر عميل DB فقط) أو أمر تسريب `egress` (`curl -d`, `iwr -Method Post`, `scp`, `npm publish`, `git remote add`) أو أمر التفاف (`--no-verify`, `ALLOW_GUARDRAILS=true`, `core.hooksPath`, `--allow-unsigned`, `--allow-guardrails`, `--seal`, `--generate-key`, `--sign-key`)، **Then** يصدر `decision: "force_ask"` (مع استثناء تنظيف `node_modules`/`dist`/`.next`).
3. **Given** وجود اعتماد `L3` نشط سليم موقع بـ `ed25519` ضد `git show HEAD:.mf/allowed_signers.json`، **When** يُعدَّل ملف حراسة دون `allow_guardrails: true` موثّق أو ملف مواصفة مختوم في `spec_hashes` ← `deny`؛ وعند كتابة ملف داخل `cwd` خارج `allowed_paths` (غير git-ignored وغير `specs/**`) ← `force_ask`؛ أما إن كان الاعتماد منتهياً أو غير صالح فلا يمنح أي صلاحية حراسة ولا يفرض نطاقاً.
4. **Given** `MF_HOOK_MODE=shadow`، **When** يُرصد حدث يستوجب `deny` أو `force_ask`، **Then** يُسجَّل الحدث في ملف JSONL (بدون قيم أسرار أو نصوص خام حساسة) ويُرجع الخطاف `allow` للتدقيق الآمن.
5. **Given** `PreInvocation` عند `invocationNum === 0`، **When** تتغير حالة الفرع (مقروءة من `.git/HEAD` مباشرة) أو `MF_PROFILE` أو حالة الاعتماد، **Then** يحقن قالب سياق محلي ثابت بحقول مفلترة فقط (دون حقن أي سلاسل خام)، ويُرجع `{}` عند `invocationNum > 0`.

---

### User Story 3 - قدرات المنصة والتوصية الاستشارية المختصرة (Platform Capabilities & 3-Line Advisory) (Priority: P2)

كمطور، أريد أن تستفيد المهارة من قدرات المنصة (وكيل المتصفح المستقل و `impeccable`، العمل المتوازي بـ `Git Worktree`، Sandbox `Request Review`، و `Context7` عند الشك أو الإصدارات الحساسة)، مع قاعدة استشارية موجزة (3 أسطر بلا أسماء موديلات محددة) تُبقي القرار بيدي دون إزعاج في `solo-fast L0–L1`.

**Why this priority**: يرفع جودة المخرجات ويحمي الحصة والتكلفة دون تقييد المهارة بأسماء موديلات تتقادم سريعاً.

**Independent Test**: مراجعة `SKILL.md` و `ai-and-agents.md` و `skills-map.md` و `ui-and-brand.md` و `git-and-environments.md` والتحقق من اجتياز `scripts/skill-lint.mjs`.

**Acceptance Scenarios**:

1. **Given** مهمة `L3` أو `AUDIT` أو تعثر متكرر دون تقدم، **When** يقدّم الوكيل خطته قبل التنفيذ، **Then** يعرض نصيحة استشارية قصيرة (≤ 3 أسطر، بلا أسماء موديلات تجارية) باقتراح تعميق التفكير/الموديل ويترك القرار للمطور؛ أما في `solo-fast L0–L1` فلا يعرض توصية.
2. **Given** مهمة واجهة أو مكتبة حساسة للإصدارات، **When** يتحقق الوكيل قبل الكود أو بعده، **Then** يستخدم `Context7` عند الشك أو تغيّر الإصدارات، ويتحقق بصرياً وتفاعلياً عبر وكيل المتصفح المستقل / `impeccable`.

---

### User Story 4 - الفحص الآلي للمهارة وبوابات الالتزام و CI (Skill Lint & Filtered Gates) (Priority: P2)

كمشرف على المستودع، أريد أداة `scripts/skill-lint.mjs` مع 10–12 حالة تقييم مركزة في `evals/evals.json` (بلا regex هش لأرقام الإصدارات)، وخطاف `pre-commit` مفلتر بالمسارات المتغيرة للسرعة محلياً مقابل تشغيل كامل في GitHub Actions CI.

**Why this priority**: يمنع عودة تضخم التوكنز أو انكسار الروابط ويحافظ على سرعة التطوير المحلي مع صرامة كاملة في CI.

**Independent Test**: تشغيل `node scripts/skill-lint.mjs` واختبار الفلترة في `.githooks/pre-commit` وتشغيل مجموعة التحقق الكاملة.

---

### Edge Cases

- **خطأ داخلي مفاجئ داخل `mf-pretool-guard.mjs`:** يُغلَّف `main()` بـ `try/catch` يُرجع `{"decision":"force_ask","reason":"[MF Hook] Internal error — manual confirmation required"}` لأدوات الكتابة والأوامر (بدلاً من الصمت المفتوح)، بينما يُرجع `PreInvocation` الكائن `{}`.
- **تعدد جذور العمل (`workspacePaths`):** تُعامَل جميع المسارات في `input.workspacePaths` (مع `input.cwd`) كجذور داخلية مشروعة، ويُمرَّر `root` صراحةً لجميع الدوال المساعدة دون الاعتماد على `process.cwd()`.
- **اعتماد منتهي أو غير صالح في `specs/`:** يُعامَل صراحةً كـ **"لا صلاحية حراسة ولا نطاق نشط"** في `PreToolUse` (بينما يبقى `pre-commit` و CI مغلقي الفشل `Fail-Closed`).
- **البيئات بلا `hooks.json`:** يبقى `MF_PROFILE` افتراضياً على `production-strict` وتعمل `SKILL.md` و `AGENTS.md` و `check-approval.mjs` و CI بكامل فاعليتها.
- **حيل Windows NTFS و PowerShell:** تطبيع حالة الأحرف، وإزالة النقطة/المسافة الأخيرة و `::$DATA`، وحل `fs.realpathSync.native` لأقرب أب موجود (لغلق Junctions)، وتطبيع backticks (`` ` ``) في PowerShell.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support two operational profiles (`solo-fast`, `production-strict`) read from a **user-level config outside the repository** (`~/.mf/profile` or `env:MF_PROFILE`) injected by `PreInvocation`, defaulting to `production-strict` when hooks or user config are absent, while locking Security Red Lines, `Floor Rule`, `L2-sensitive`, and `L3` approvals unconditionally.
- **FR-002**: System MUST author agent-internal instruction files (`SKILL.md`, `references/*.md`, `CANONICAL_MF_BLOCK`) in concise English (preserving brief Arabic activation keywords in `SKILL.md` `description`) and keep human-facing documentation (`README.md`, `new-device-setup.md`, `master-foundation/README.md`, specs, chat) in Arabic, separating deep cryptographic signing details into `references/approval-protocol.md`.
- **FR-003**: System MUST remove legacy model-hobbling prescriptions (chunked-read caps, rigid text-only single-question locks, fixed 3-retry stops, booster/negative-only phrasing) and align `CANONICAL_MF_BLOCK` & `~/.gemini/GEMINI.md` so `L2-sensitive`/`L3` always wait while `L0/L1` follow the active `MF_PROFILE`.
- **FR-004**: System MUST provide two hardened Antigravity hooks in `.agents/hooks.json` (`PreToolUse` via `mf-pretool-guard.mjs`, `PreInvocation` via `mf-session-context.mjs` on `invocationNum === 0` reading `.git/HEAD` directly) with `MF_HOOK_MODE=shadow|enforce`, secret-free JSONL audit logging, verb-aware secret protection, `egress` `force_ask`, and `allowed_paths` `force_ask` (exempting git-ignored & `specs/**` while protecting sealed `spec_hashes`).
- **FR-005**: System MUST harden `PreToolUse` against Windows/PowerShell bypasses: expanded `matcher` (`grep_search|find_by_name|list_dir`) + recursive inspection of path/search/command string values in `toolCall.args` (excluding file-body keys `Content`, `Replacement`, `Target`, `CodeContent`, `ArtifactMetadata` on write/edit tools to prevent false positives); case-insensitive Windows matching, trailing dot/space & `::$DATA` stripping, `realpathSync.native` on nearest existing parent (Junctions); Tier 2 (`artifactDirectoryPath`) restricted to file tools only; Windows destructive commands & PowerShell backtick normalization; bypass command detection (`--no-verify`, `ALLOW_GUARDRAILS=true`, `core.hooksPath`, `--allow-unsigned`, `--allow-guardrails`, `--seal`, `--generate-key`, `--sign-key`); missing secrets (`.npmrc`, `.aws/credentials`, `.netrc`, `.git-credentials`, `*.pfx`, `*.p12`, `*.tfstate`, `.pgpass`, `printenv`/`env`/`Get-ChildItem Env:`); safe exceptions (`.example`/`.sample`/`.template`/`.dist`/`.pub`, `node_modules`/`dist`/`.next`, and existence-only `Test-Path` checks per Red Line #2); DB-client-scoped `DROP`/`TRUNCATE`; Git Worktree `.git` file resolution (`gitdir:`); and async stream `stdin` + `try/catch` `force_ask` fallback.
- **FR-006**: System MUST verify local hook trust root lazily from `git show HEAD:.mf/allowed_signers.json` (cached by mtime with Git Worktree support, `ed25519` only in hooks while preserving full algorithm compatibility in `check-approval.mjs`), ignore unsigned `process.env.ALLOW_GUARDRAILS` inside hooks, sanitize `.mf_hook_state.json` to whitelisted primitive fields rendered via a fixed local template, and document GitHub Actions CI as the true tamper-proof trust root in `security.md`.
- **FR-007**: System MUST expand `GUARDRAIL_PATTERNS` in `scripts/check-approval.mjs` to protect `.agents/hooks.json`, `scripts/hooks/**`, `scripts/test-hooks.mjs`, `scripts/skill-lint.mjs`, and `scripts/generate-bundle.mjs`, export `findApprovalFiles` and `verifyApprovalRecord` (`{ skipBaseCommitCheck: true }`), add `.agents/hooks.json` to `.github/CODEOWNERS`, filter `.githooks/pre-commit` by staged paths, and run the full test suite in `.github/workflows/check-approval.yml`.
- **FR-008**: System MUST align `SKILL.md` frontmatter with AAIF Agent Skills metadata, integrate platform capabilities (decoupled browser evaluator + `impeccable`, parallel `Git Worktree`, `Request Review` Sandbox, `Context7` on doubt or version-sensitive APIs), and modernize `skills/frontend-design/SKILL.md`.
- **FR-009**: System MUST provide a concise, model-agnostic **3-line Advisory Rule** (default inherit session; suggest deeper reasoning/model only on `L3`, `AUDIT`, or repeated stagnation; no suggestion on `solo-fast L0–L1`) plus modern AI/MCP engineering practices (`Prefix Caching`, `Thought Signatures`, `Tool Search`, `Programmatic Tool Calling`, `Skills over MCP`, `Persistent Mode` guardrails) in `references/ai-and-agents.md`.
- **FR-010**: System MUST provide `scripts/skill-lint.mjs` validating `evals/evals.json` (10–12 focused cases, no fragile version regex), `SKILL.md` budgets, link integrity, and `SC-001` reduction measured in estimated tokens, characters, and bytes.
- **FR-011**: System MUST provide a deterministic TDD & Red-Team suite (+40 bypass cases) in `scripts/test-hooks.mjs` (validating strict protojson stdout key allowlist, running from `.agents/` and with Arabic + space paths, respecting `2s` CI hard limit / `< 500ms` local warning) plus a mandatory live Antigravity acceptance check in `T014`.
- **FR-012**: System MUST update distribution & setup tooling (`generate-bundle.mjs` with per-entry `lang` fence & `${MF_VERSION}` + archiving `MASTER_FOUNDATION_V6_5_BUNDLE.md` to `docs/archive/`, `sync-skills.ps1` copy-only for `frontend-design` & UTF-8 BOM, `setup-device.ps1` regex fix & `RemoteSigned` & UTF-8 BOM & local-only `~/.gemini` parity, `new-device-setup.md`, `README.md`, `.specify/memory/constitution.md` → `7.0.0`) and include a post-merge archive step for `specs/001-mf-v7/`.

### Success Criteria *(mandatory)*

- **SC-001**: انخفاض الحجم الإلزامي المحمَّل لمهام `L1/L2` (`AGENTS.md` + `SKILL.md` + `workflow.md`) بنسبة **≥ 35%** قياساً على خط أساس `v6.5.1` (`34,336` بايت، مع رصد التوكنز التقديرية والأحرف والبايت معاً عبر `scripts/skill-lint.mjs`).
- **SC-002**: نجاح **100%** من اختبارات `scripts/test-hooks.mjs` (شاملة +40 حالة Red-Team وقائمة بيضاء لمفاتيح `stdout` ومسار عربي ومسافة والتنفيذ من `.agents/`) بمهلة قصوى **2 ثانية في CI** وتحذير عند تجاوز **500 مللي ثانية** محلياً، بالإضافة إلى اجتياز اختبار القبول الحي على Antigravity (`T014`).
- **SC-003**: نجاح **100%** من `test-check-approval.mjs` و `test-hooks.mjs` و `skill-lint.mjs` و `generate-bundle.mjs --check-rules` و `check-approval.mjs --strict-scope` في جولة واحدة بعد آخر تعديل.
- **SC-004**: عدم حدوث أي تراجع أمني (0% Regression) في الخطوط الحمراء وبوابات `v6.5.1` في كلا وضعي `MF_PROFILE`.
- **SC-005**: تطابق **100%** في بصمات SHA-256 بين `.agents/skills/master-foundation/` و `skills/master-foundation/` (ومحلياً مع `~/.gemini/config/skills/master-foundation/`) ومزامنة 100% لملفات القواعد الستة.

## Assumptions

- البيئة الأساسية هي `Google Antigravity` (`v2.39+`) على Windows + GitHub Actions (`ubuntu-24.04`) مع `Node.js` القياسي فقط (`Zero External Dependencies`).
- تم عزل ترقيات الأدوات الخارجية (`.specify/`, `speckit-*`, `impeccable/`) في PR مستقل ([#7](https://github.com/shorbah/SaaS/pull/7)) يُدمج في `main` قبل ختم `APPROVAL.json` (`--expires-in 21 --allow-guardrails`).

</div>
