# Phase 0 Research & Architecture Decisions: Master Foundation v7.0.0

<div dir="rtl" style="text-align: right; direction: rtl;">

## 1. ملخص القرارات المعمارية الموحّدة (بعد المراجعة الثنائية — ديسمبر 2026)

1. **تقليص نطاق `v7.0.0` والتركيز على القيمة الجوهرية (تأجيل الزوائد إلى `v7.1`):**
   - **القرار:** حصر خطافات `v7.0.0` في خطافين فقط (`PreToolUse` و `PreInvocation` عند `invocationNum === 0`) وتأجيل `SessionStart` و `mf-postedit-sensor.mjs` (`PostToolUse`) و `check-updates.mjs` (`24h` TTL) وقالب `claude-hooks.json` والخطاف العالمي و `scripts/verify.mjs` و `tools.lock` إلى `v7.1`.
   - **إضافات خفيفة عالية القيمة في `v7.0.0`:** وضع `MF_HOOK_MODE=shadow|enforce` مع سجل JSONL بلا قيم أسرار، فئة `egress` (`force_ask`)، ومجموعة Red-Team (+40 حالة تفادي) في `scripts/test-hooks.mjs`.

2. **اللغة الإنجليزية المختصرة للوكيل مقابل العربية للبشر (`SC-001`):**
   - **القرار:** كتابة تعليمات الوكيل الداخلية (`SKILL.md`, `references/*.md`, `CANONICAL_MF_BLOCK`) بإنجليزية تقنية مختصرة (مع كلمات تفعيل عربية مختصرة في `description` لـ `SKILL.md`) لتحقيق أقصى توفير حقيقي في التوكنز، وإبقاء الوثائق البشرية (`README.md`, `new-device-setup.md`, `master-foundation/README.md`, `scripts/hooks/README.md`, الخطط، الشات) بالعربية، مع قياس `SC-001` بالتوكنز التقديرية والأحرف والبايت معاً عبر `scripts/skill-lint.mjs` (10–12 حالة مركزة بدون regex أرقام هش).

3. **سد الثغرات الأمنية والتشغيلية الثمانية (`Windows`, `PowerShell`, `Antigravity hooks.md`, `Trust Root`):**
   - **عقد `hooks.json`:** مطابقة حرفية لـ `hooks.md` (`PreToolUse` grouped + `PreInvocation` flat)، توسيع `matcher` بـ `grep_search|find_by_name|list_dir` وفحص متداخل لقيم `toolCall.args`، قائمة بيضاء لمفاتيح `stdout`، واختبار قبول حي إلزامي على Antigravity (`T014`).
   - **قواعد `verb-aware` و `allowed_paths`:** `deny` فقط للقراءة/الطباعة على الأسرار و `force_ask` لغيرها، استثناء `.example/.sample/.template/.dist/.pub`، سماح بتنظيف `node_modules`/`dist`/`.next`، حصر `DROP/TRUNCATE` بعملاء DB فقط، تحويل خروج `allowed_paths` في `PreToolUse` إلى `force_ask` (مع استثناء git-ignored و `specs/**` وحماية `spec_hashes`)، وتعريف الاعتماد المنتهي/غير الصالح بـ "لا صلاحية ولا نطاق".
   - **تحصين Windows و PowerShell:** `globToRegex` غير حساس لحالة الأحرف على Windows، إزالة `.`/` ` و `::$DATA`، حل `fs.realpathSync.native` لأقرب أب موجود (Junctions)، قصر `artifactDirectoryPath` على أدوات الملفات فقط، أوامر Windows التدميرية وتطبيع backticks، أوامر الالتفاف والأسرار الناقصة (`.npmrc`, `.aws/credentials`, `.netrc`, `.git-credentials`, `*.pfx`, `*.p12`, `*.tfstate`, `.pgpass`, `printenv`/`env`/`Get-ChildItem Env:`).
   - **جذر الثقة و `MF_PROFILE`:** قراءة الموقّعين كسولاً من `git show HEAD:.mf/allowed_signers.json` (`ed25519` فقط في الـ Hook) وتوضيح أن CI هو جذر الثقة الحقيقي؛ قراءة `MF_PROFILE` من إعداد مستخدم خارج المستودع (`~/.mf/profile` / `env:MF_PROFILE`، والافتراضي `production-strict`)؛ ومواءمة `CANONICAL_MF_BLOCK` و `~/.gemini/GEMINI.md` (`L2 الحساس`/`L3` تنتظر دائماً؛ `L0/L1` تتبع `MF_PROFILE`).
   - **المتانة والأداء:** `try/catch` يُرجع `force_ask` لأدوات الكتابة/الأوامر، `stdin` عبر stream، تمرير `root` صراحة ودعم كل `workspacePaths`، قراءة `.git/HEAD` مباشرة، تصفية `.mf_hook_state.json` بقالب ثابت، فلترة `pre-commit` بالمسارات المتغيرة (والكامل في CI)، حفظ `.ps1` بـ UTF-8 BOM، وجعل `sync-skills.ps1` نسخاً فقط لـ `frontend-design`.

4. **القاعدة الاستشارية المختصرة (3 أسطر، بلا أسماء موديلات) + `Context7` الانتقائي:**
   - ورث الجلسة افتراضياً (`medium`)، اقترح تعميقاً فقط في `L3`/`AUDIT`/التعثر المتكرر، ولا اقتراح في `solo-fast L0–L1`. ويُفعَّل `Context7` عند الشك أو الإصدارات الحساسة.

5. **عزل PR ترقيات الأدوات (#7):**
   - فُصلت ترقيات `.specify/` و `speckit-*` و `impeccable/` في فرع `chore/upgrade-external-skills` (PR [#7](https://github.com/shorbah/SaaS/pull/7)) ليُدمج في `main` قبل ختم `APPROVAL.json` (`--expires-in 21 --allow-guardrails`) لـ `feat/mf-v7.0.0`.

</div>
