# Implementation Plan: Master Foundation v7.0.0 — Unhobbled & Hardened Agent Harness

**Branch**: `feat/mf-v7.0.0` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)  
**Input**: [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/hooks-contract.md](./contracts/hooks-contract.md), [contracts/evals-schema.md](./contracts/evals-schema.md)

<div dir="rtl" style="text-align: right; direction: rtl;">

## Summary

ترقية معيار `Master Foundation` من `v6.5.1` إلى `v7.0.0` بنطاق مركّز ومحصّن (بعد تأجيل الزوائد إلى `v7.1` وعزل ترقيات الأدوات الخارجية في PR مستقل [#7](https://github.com/shorbah/SaaS/pull/7)):
1. **تحرير النماذج وخفض التوكنز (`Unhobbling` + اللغة الإنجليزية المختصرة للوكيل):** تحويل تعليمات الوكيل الداخلية (`SKILL.md`, `references/*.md`, `CANONICAL_MF_BLOCK`) إلى إنجليزية تقنية مختصرة (مع إبقاء كلمات تفعيل عربية في `description` لـ `SKILL.md`، والوثائق البشرية بالعربية)، وفصل تفاصيل التوقيع إلى `references/approval-protocol.md`، وتوحيد مصدر `MF_PROFILE` من إعداد مستخدم خارج المستودع (`~/.mf/profile` / `env:MF_PROFILE`، والافتراضي `production-strict`)، مع مواءمة `CANONICAL_MF_BLOCK` و `~/.gemini/GEMINI.md` بحيث تنتظر `L2 الحساس` و `L3` دائماً بينما تتبع `L0/L1` الوضع النشط.
2. **خطافان حتميان محصّنان فقط في `.agents/hooks.json` (`PreToolUse` + `PreInvocation`):**
   - `mf-pretool-guard.mjs`: وضع `MF_HOOK_MODE=shadow|enforce` مع سجل JSONL بلا أسرار (`ts, mode, tool, rule, decision, targetHint`)؛ فحص متداخل لقيم المسارات والبحث والأوامر في `toolCall.args` (مع استثناء حقول جسم المحتوى `Content`/`Replacement`/`Target` منعاً للحجب الخاطئ) و `matcher` موسّع (`grep_search|find_by_name|list_dir`)؛ قواعد واعية بالفعل (`verb-aware`) للأسرار مع استثناء `.example/.sample/.template/.dist/.pub` وفحص الوجود الصرف (`Test-Path .env`)؛ فئة `egress` (`force_ask`)؛ سد ثغرات Windows/PowerShell (`globToRegex` غير حساس لحالة الأحرف، إزالة `.`/` ` و `::$DATA`، `realpathSync.native` لأقرب أب، قصر `artifactDirectoryPath` على أدوات الملفات فقط، أوامر Windows التدميرية وتطبيع backticks، استثناء `node_modules`/`dist`/`.next`، حصر `DROP/TRUNCATE` بعملاء DB، أوامر الالتفاف `--no-verify`/`--seal`/إلخ)؛ جذر ثقة كسول من `git show HEAD:.mf/allowed_signers.json` (مع دعم `Git Worktrees`) بـ `ed25519` فقط؛ `allowed_paths` ← `force_ask` (بفحص الذاكرة أولاً ثم `git check-ignore` كسولاً عند عدم التطابق فقط، مع حماية `spec_hashes`)؛ والاعتماد المنتهي/غير الصالح = لا صلاحية ولا نطاق.
   - `mf-session-context.mjs` (`PreInvocation` عند `invocationNum === 0`): قراءة الفرع مباشرة من `.git/HEAD` (مع دعم `Git Worktrees` عبر `resolveGitDir`)، حقول مفلترة فقط في `.mf_hook_state.json`، وقالب رسالة محلي ثابت بلا سلاسل خام.
3. **التوصية الاستشارية المختصرة (3 أسطر، بلا أسماء موديلات):** ورث الجلسة افتراضياً، اقترح تعميقاً فقط في `L3`/`AUDIT`/التعثر المتكرر، ولا اقتراح في `solo-fast L0–L1`؛ وتفعيل `Context7` عند الشك أو الإصدارات الحساسة.
4. **أداة `scripts/skill-lint.mjs` + اختبارات Red-Team (+40 حالة) + بوابات مفلترة:** 10–12 حالة تقييم مركزة بلا regex أرقام هش، وقياس `SC-001` بالتوكنز التقديرية والأحرف والبايت، وفلترة `.githooks/pre-commit` بالمسارات المتغيرة مقابل فحص كامل في CI.

> **ملاحظات الحراسة والختم (`Anti-Drift & Guardrails`):**
> 1. **عزل PR الأدوات أولاً:** تم فصل ترقيات `.specify/` و `speckit-*` و `impeccable/` في PR [#7](https://github.com/shorbah/SaaS/pull/7). **يجب دمج PR #7 في `main` وإعادة تأسيس `feat/mf-v7.0.0` على `main` الجديد قبل تشغيل `--seal`** حتى يبقى نطاق `001-mf-v7` محصوراً بملفات `Master Foundation v7.0.0` فقط.
> 2. **الختم بمهلة 21 يوماً وملفات المواصفة الـ 9:** عند الختم، مرّر `--allow-guardrails --expires-in 21` وجميع الملفات التسعة داخل `specs/001-mf-v7/` مع قائمة `allowed_paths` الصريحة في القسم 5 أدناه.
> 3. **عدم تعديل `tasks.md` بعد الختم:** بعد ختم `APPROVAL.json` يُمنع تعديل أي ملف داخل `specs/001-mf-v7/` (بما فيها مربعات `- [ ]` في `tasks.md`)؛ تُتابع المهام الحية عبر `update_steps` فقط. وبعد دمج `v7.0.0` في `main` يُنقل المجلد إلى `specs/archive/001-mf-v7/` (`T030`).

### المؤجّل صراحةً إلى `v7.1` (خارج نطاق `v7.0.0`)

`SessionStart` | `mf-postedit-sensor.mjs` (`PostToolUse`) | `scripts/check-updates.mjs` (`24h` TTL) | `scripts/hooks/templates/claude-hooks.json` | الخطاف العالمي (`~/.gemini/config/hooks.json`) | `scripts/verify.mjs` | `tools.lock`.

---

## Technical Context

**Language/Version**: Node.js LTS (ESM `.mjs`, Zero External Dependencies)، PowerShell (`5.1+`/`7+` محفوظة بـ **UTF-8 BOM**)، Markdown + JSON (`Agent Skills AAIF`).  
**Internal vs Human Language**: تعليمات الوكيل الداخلية (`SKILL.md`, `references/*.md`, `CANONICAL_MF_BLOCK`) بالإنجليزية المختصرة (مع كلمات تفعيل عربية مختصرة في `description` لـ `SKILL.md`)؛ الوثائق البشرية (`README.md`, `new-device-setup.md`, `master-foundation/README.md`, `scripts/hooks/README.md`, الخطط، الشات) بالعربية.  
**Single Source of Truth**: مجلد **`.agents/skills/master-foundation/`** (يُزامَن آلياً إلى `skills/master-foundation/` والمجلدات العالمية عبر `scripts/sync-skills.ps1`).  
**Performance Goals**: حد أقصى **2s في CI** (وتحذير محلي عند تجاوز `< 500ms`)؛ عدم تشغيل عمليات فرعية غير ضرورية (قراءة `.git/HEAD` مباشرة مع دعم `Git Worktrees`، كاش `mtime` كسول لـ `git show HEAD:.mf/allowed_signers.json`، وفحص `git check-ignore` كسولاً عند عدم تطابق `allowed_paths` فقط)؛ وخفض الحمولة الإلزامية لـ `L1/L2` بنسبة ≥ 35% قياساً على خط الأساس المقاس فعلياً لـ `v6.5.1` (**34,336 بايت** | **21,935 حرفاً** | ~8,500 توكن تقديري ← الهدف **≤ 22,318 بايت** و **≤ 14,257 حرفاً** ووفر ≥ 35% في التوكنز التقديرية).  
**Resilience & Portability**: قراءة `stdin` عبر async stream؛ تغليف `main()` بـ `try/catch` يُرجع `force_ask` لأدوات الكتابة والأوامر عند الخطأ؛ تمرير `root` صراحةً؛ اعتبار كل `workspacePaths` جذوراً داخلية؛ حفظ `.ps1` بـ UTF-8 BOM؛ وجعل فحص تطابق `~/.gemini` محلياً فقط.

---

## Constitution Check

| المبدأ في [`constitution.md`](../../.specify/memory/constitution.md) | الحالة | كيف يضمن التصميم الالتزام |
|:---|:---|:---|
| **I.1 Zero Destructive Data Operations** | ✅ متوافق | اعتراض أوامر Linux/Windows التدميرية (مع تطبيع backtick وحصر `DROP/TRUNCATE` بعملاء DB واستثناء `node_modules`/`dist`/`.next`) و `egress` بـ `force_ask`. |
| **I.2 Secret Hygiene** | ✅ متوافق | قواعد `verb-aware`: `deny` لقراءة/طباعة الأسرار الموسّعة، `force_ask` للأفعال الأخرى، استثناء `.example/.sample/.template/.dist/.pub`، وسجل JSONL خالٍ من قيم الأسرار. |
| **I.3 Untrusted External Content** | ✅ متوافق | قراءة `MF_PROFILE` من خارج المستودع فقط، وتصفية `.mf_hook_state.json` بقالب رسالة ثابت، وضوابط `Skills over MCP` في `security.md`. |
| **I.4 Server & Database Enforcement** | ✅ متوافق | بقاء قواعد الأمان الخادمية و RLS في `security.md` و `data-and-migrations.md` مع توثيق CI كجذر الثقة الحقيقي. |
| **I.5 Evidence-Based Completion** | ✅ متوافق | اختبارات TDD + +40 Red-Team + اختبار قبول حي على Antigravity (`T014`) + `docs-guard` و `test-guard`. |
| **II.1–II.4 Gates & TDD** | ✅ متوافق | بقاء `Plannotator RTL` و `APPROVAL.json` (`--expires-in 21`) لـ `L3`، ومواءمة `CANONICAL_MF_BLOCK` و `GEMINI.md` بحيث تنتظر `L2 الحساس`/`L3` دائماً بينما تتبع `L0/L1` `MF_PROFILE`، وتقديم الاختبارات (Red → Green). |

---

## 1. القاعدة الاستشارية المختصرة للموديل والتفكير (3 أسطر — بلا أسماء موديلات)

1. **الافتراضي:** ورث نموذج الجلسة والجهد المتوازن (`medium`) دائماً دون تبديل أو تصعيد صامت.
2. **التوصية:** اقترح تعميق التفكير/النموذج (في سطر واحد قبل التنفيذ) **فقط** في مهام `L3` أو `AUDIT` أو عند التعثر المتكرر دون تقدم، واترك القرار للمطور.
3. **الاستثناء:** **لا توصية** في مهام `solo-fast L0–L1` أو الاستعلامات البسيطة.

---

## 2. خطة التوثيق (`Documentation Strategy & docs-guard`)

| الوثيقة المستهدفة | اللغة | التحديث المطلوب |
|:---|:---|:---|
| `.agents/skills/master-foundation/SKILL.md` | إنجليزية مختصرة (+ كلمات عربية في `description`) | العمود الفقري `v7.0.0` (≤ 95 سطراً)، AAIF، جدول `MF_PROFILE`، القاعدة الاستشارية (3 أسطر)، و `Context7` عند الشك/الإصدارات الحساسة |
| `.agents/skills/master-foundation/references/*.md` (كلها + `approval-protocol.md` + `ai-and-agents.md`) | إنجليزية مختصرة | فصل البروتوكول التشفيري، توثيق `hooks.json` و `MF_HOOK_MODE` و CI كجذر الثقة الحقيقي في `security.md`، `Persistent Mode` و MCP الحديث في `ai-and-agents.md`، وتبسيط `workflow.md` وبقية المراجع |
| `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, `.windsurfrules`, `.cursor/rules/master-foundation.mdc`, `.github/copilot-instructions.md` | إنجليزية مختصرة | `CANONICAL_MF_BLOCK` موجز متسق مع `MF_PROFILE` (`L2-sensitive`/`L3` تنتظر دائماً؛ `L0/L1` تتبع الوضع)، مع `${MF_VERSION}` في `.mdc` |
| `README.md`, `.agents/skills/master-foundation/README.md`, `new-device-setup.md`, `scripts/hooks/README.md` | عربية (بشرية) | توثيق تجربة `v7.0.0`، `MF_PROFILE`، `MF_HOOK_MODE=shadow\|enforce`، تنظيف `new-device-setup.md` (`latest`, `--integration agy`, `RemoteSigned`) |
| `.specify/memory/constitution.md` | إنجليزية (متسقة مع النسخة الحالية) | مواءمة الإصدار من `6.3.0` إلى `7.0.0` (`MF_PROFILE` + `hooks.json`) |
| `.github/CODEOWNERS`, `.githooks/pre-commit`, `.github/workflows/check-approval.yml` | إعدادات | حماية `.agents/hooks.json`، فلترة `pre-commit` بالمسارات المتغيرة، وتشغيل المصفوفة الكاملة في CI |

---

## 3. خطة الاختبارات والتحقق (`Testing Strategy & test-guard + TDD`)

| المجموعة | الملف | السيناريوهات المختبرة |
|:---|:---|:---|
| **1. الخطافات + Red-Team (+40 حالة)** | `scripts/test-hooks.mjs` | قائمة بيضاء لمفاتيح `stdout`؛ `MF_HOOK_MODE=shadow\|enforce` + JSONL بلا أسرار؛ قواعد `verb-aware` للأسرار واستثناء `.example/.sample/.template/.dist/.pub`؛ أوامر Windows التدميرية + backtick + `node_modules`/`dist`/`.next` + `DROP/TRUNCATE` لعملاء DB فقط؛ فئة `egress`؛ أوامر الالتفاف (`--no-verify`, `ALLOW_GUARDRAILS=true`, `core.hooksPath`, `--allow-unsigned`, `--allow-guardrails`, `--seal`, `--generate-key`, `--sign-key`)؛ حيل Windows (`::$DATA`, trailing `.`/` `, case-insensitivity, Junction `realpathSync.native`)؛ Tier 2 (`artifactDirectoryPath`) لأدوات الملفات فقط؛ جذر الثقة من `git show HEAD:.mf/allowed_signers.json` بـ `ed25519` فقط؛ `allowed_paths` ← `force_ask` (مع استثناء git-ignored و `specs/**` وحماية `spec_hashes`)؛ اعتماد منتهٍ/غير صالح = لا صلاحية ولا نطاق؛ `try/catch` `force_ask`؛ multi-root `workspacePaths`؛ `.mf_hook_state.json` مفلتر وقالب ثابت وقراءة `.git/HEAD`؛ تشغيل من `.agents/` وبمسار عربي ومسافة؛ حد `2s` في CI وتحذير `< 500ms`. |
| **2. القبول الحي على Antigravity** | `T014` | تشغيل حي فعلي لـ `.agents/hooks.json` داخل Antigravity لتأكيد عدم وجود فشل `protojson` صامت. |
| **3. بوابة الاعتماد والتصدير** | `scripts/test-check-approval.mjs` | اختبارات `v6.5.1` القائمة + حماية `.agents/hooks.json` و `scripts/hooks/**` و `scripts/test-hooks.mjs` و `scripts/skill-lint.mjs` و `scripts/generate-bundle.mjs` + تصدير `findApprovalFiles` و `verifyApprovalRecord` (`skipBaseCommitCheck`) + `globToRegex` غير حساس لحالة الأحرف على Windows. |
| **4. فحص المهارة والميزانية** | `scripts/skill-lint.mjs` | صلاحية `evals/evals.json` (10–12 حالة، 7 فئات)؛ روابط المراجع وميزانية `SKILL.md`؛ تحقق `SC-001` بالتوكنز التقديرية والأحرف والبايت (بلا regex أرقام هش). |
| **5. المزامنة والتطابق** | `sync-skills.ps1` + `generate-bundle.mjs --check-rules` | تطابق القواعد الستة وتطابق SHA-256 بين `.agents/skills/master-foundation/` و `skills/master-foundation/` (و `~/.gemini` محلياً فقط). |

---

## 4. Project Structure & Concrete `allowed_paths` (صافية لـ `v7.0.0` فقط)

</div>

<div dir="ltr" style="text-align: left;">

```text
.agents/
├── hooks.json                                    # NEW: PreToolUse + PreInvocation (hooks.md compliant)
└── skills/
    └── master-foundation/                        # SINGLE SOURCE OF TRUTH (concise English internals + Arabic README)
        ├── SKILL.md                              # UPDATED: v7.0.0 spine (English + Arabic keywords in description)
        ├── README.md                             # UPDATED: Arabic human-facing documentation
        ├── evals/
        │   ├── evals.json                        # NEW: 10–12 focused evaluation cases (7 categories)
        │   └── trigger-evals.md                  # UPDATED: v7.0.0 & Ablation Audit guide
        └── references/
            ├── ai-and-agents.md                  # NEW: 3-line Advisory, Persistent Mode, Prefix Caching, MCP 2026
            ├── approval-protocol.md              # NEW: Extracted RFC 8785 / Ed25519 / CI contract
            ├── architecture-and-profiles.md      # UPDATED: Concise English
            ├── data-and-migrations.md            # UPDATED: Concise English
            ├── decisions-adr.md                  # UPDATED: Concise English
            ├── deliverables.md                   # UPDATED: Concise English
            ├── git-and-environments.md           # UPDATED: Concise English (Sandbox, Worktrees, Forking)
            ├── security.md                       # UPDATED: Concise English (Hooks, Shadow/Enforce, CI trust root, MCP)
            ├── skills-map.md                     # UPDATED: Concise English (Context7 on doubt, Browser, Impeccable)
            ├── ui-and-brand.md                   # UPDATED: Concise English (Browser Evaluator, Impeccable detect)
            └── workflow.md                       # UPDATED: Concise English & streamlined (-40%+)

.specify/memory/constitution.md                   # UPDATED: Align v6.3.0 -> v7.0.0

skills/
├── frontend-design/
│   └── SKILL.md                                  # UPDATED: Clean justification-first guide
└── master-foundation/                            # SYNCED mirror via scripts/sync-skills.ps1

scripts/
├── hooks/
│   ├── README.md                                 # NEW: Arabic human-facing hooks guide
│   ├── mf-hook-lib.mjs                           # NEW: Pure-Node shared helpers, Windows/PS hardening, lazy HEAD signers
│   ├── mf-pretool-guard.mjs                      # NEW: PreToolUse 8-step guard (shadow|enforce, verb-aware, egress)
│   └── mf-session-context.mjs                    # NEW: PreInvocation (invocationNum===0, .git/HEAD, fixed template)
├── check-approval.mjs                            # UPDATED: Expand GUARDRAIL_PATTERNS, export verifiers, Win case glob
├── generate-bundle.mjs                           # UPDATED: English CANONICAL_MF_BLOCK, ${MF_VERSION}, lang fences, V7
├── setup-device.ps1                              # UPDATED: UTF-8 BOM, GEMINI.md regex + profile sync, RemoteSigned
├── skill-lint.mjs                                # NEW: Evals (10-12), links, SC-001 tokens/chars/bytes (no version regex)
├── sync-skills.ps1                               # UPDATED: UTF-8 BOM, mirror master-foundation, copy-only frontend-design
├── test-check-approval.mjs                       # UPDATED: New guardrails, exports & Windows case tests
└── test-hooks.mjs                                # NEW: TDD + 40+ Red-Team bypass tests + strict stdout allowlist

.github/
├── CODEOWNERS                                    # UPDATED: Protect .agents/hooks.json
├── copilot-instructions.md                       # SYNCED via generate-bundle.mjs --sync-rules
└── workflows/
    └── check-approval.yml                        # UPDATED: Full suite (test-hooks.mjs + skill-lint.mjs)

.githooks/
└── pre-commit                                    # UPDATED: Path-filtered fast local tests + check-approval

AGENTS.md                                         # SYNCED via generate-bundle.mjs --sync-rules
CLAUDE.md                                         # SYNCED via generate-bundle.mjs --sync-rules
.cursorrules                                      # SYNCED via generate-bundle.mjs --sync-rules
.windsurfrules                                    # SYNCED via generate-bundle.mjs --sync-rules
.cursor/rules/master-foundation.mdc               # SYNCED via generate-bundle.mjs --sync-rules
MASTER_FOUNDATION_V6_5_BUNDLE.md                  # MOVED -> docs/archive/MASTER_FOUNDATION_V6_5_BUNDLE.md
docs/archive/MASTER_FOUNDATION_V6_5_BUNDLE.md     # ARCHIVED v6.5.1 bundle snapshot
MASTER_FOUNDATION_V7_0_BUNDLE.md                  # GENERATED unified v7.0.0 bundle
README.md                                         # UPDATED Arabic root documentation
new-device-setup.md                               # UPDATED Arabic setup guide (latest, --integration agy, RemoteSigned)
specs/001-mf-v7/**                                # 9 sealed files + signed APPROVAL.json (--expires-in 21)
```

**Exact `--allowed-paths` globs for `--seal --expires-in 21 --allow-guardrails` (after merging PR #7):**

```text
.agents/hooks.json,.agents/skills/master-foundation/**,.specify/memory/constitution.md,skills/master-foundation/**,skills/frontend-design/SKILL.md,scripts/hooks/**,scripts/check-approval.mjs,scripts/skill-lint.mjs,scripts/generate-bundle.mjs,scripts/setup-device.ps1,scripts/sync-skills.ps1,scripts/test-check-approval.mjs,scripts/test-hooks.mjs,.github/CODEOWNERS,.github/workflows/check-approval.yml,.github/copilot-instructions.md,.githooks/pre-commit,.cursor/rules/master-foundation.mdc,.cursorrules,.windsurfrules,AGENTS.md,CLAUDE.md,MASTER_FOUNDATION_V6_5_BUNDLE.md,MASTER_FOUNDATION_V7_0_BUNDLE.md,docs/archive/MASTER_FOUNDATION_V6_5_BUNDLE.md,README.md,new-device-setup.md,specs/001-mf-v7/**
```

</div>
