# Interface Contract: Runtime Lifecycle Hooks (`hooks.json`) — v7.0.0

<div dir="rtl" style="text-align: right; direction: rtl;">

يحدد هذا العقد واجهات الإدخال والإخراج الصارمة (`protojson` camelCase) لخطافَي `Master Foundation v7.0.0` المطابقَين لمواصفات `Antigravity` (`hooks.md`) والمتطابقَين 1-to-1 مع [`data-model.md`](../data-model.md) §8. *(مؤجّل إلى `v7.1`: `SessionStart`, `PostToolUse`, `check-updates.mjs`, `claude-hooks.json`, والخطاف العالمي).*

## 1. ملف التهيئة `.agents/hooks.json`

</div>

<div dir="ltr" style="text-align: left;">

```json
{
  "mf-pretool-guard": {
    "PreToolUse": [
      {
        "matcher": "run_command|read_file|view_file|write_file|edit_file|write_to_file|replace_file_content|multi_replace_file_content|grep_search|find_by_name|list_dir",
        "hooks": [
          {
            "type": "command",
            "command": "node ../scripts/hooks/mf-pretool-guard.mjs",
            "timeout": 5
          }
        ]
      }
    ]
  },
  "mf-session-context": {
    "PreInvocation": [
      {
        "type": "command",
        "command": "node ../scripts/hooks/mf-session-context.mjs",
        "timeout": 5
      }
    ]
  }
}
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

> **ملاحظات تشغيلية إلزامية (`hooks.md`):**
> 1. مجلد التشغيل للخطاف هو `.agents/` (مجلد `hooks.json`)؛ لذلك يشير الأمر إلى `../scripts/hooks/...` وتُمرَّر جذور العمل صراحةً من `payload.cwd` وكافة عناصر `payload.workspacePaths` إلى جميع الدوال (لا اعتماد على `process.cwd()`).
> 2. تُقرأ بيانات `stdin` عبر stream غير متزامن (`for await (const chunk of process.stdin)`).
> 3. **قائمة بيضاء صارمة لمفاتيح `stdout` (مختبرة في `test-hooks.mjs`):**
>    - `PreToolUse`: فقط `decision` (`"allow" | "deny" | "ask" | "force_ask"`), `reason` (اختياري), `permissionOverrides` (اختياري عند `ask`/`allow`), `overwrite` (اختياري). يُحظر إخراج أي مفتاح آخر.
>    - `PreInvocation`: فقط `injectSteps`, `terminationBehavior` (أو `{}`). يُحظر إخراج أي مفتاح آخر مثل `additionalContext`.
> 4. **وضع التشغيل `MF_HOOK_MODE=shadow|enforce` (الافتراضي `enforce`):**
>    - في وضع `shadow`: عند أي قرار غير `allow`، يُسجَّل الحدث في `<artifactDirectoryPath>/scratch/mf-hooks-audit.jsonl` (حقول وصفية موحّدة مع `data-model.md` §4: `ts`, `mode`, `tool`, `rule`, `decision`, `targetHint` — **بلا قيم أسرار أو نصوص خام حساسة**) ثم يُرجع الخطاف `{"decision": "allow"}`.
>    - في وضع `enforce`: يُطبَّق القرار فعلياً ويُسجَّل الحدث المفلتر في نفس السجل عند `deny`/`force_ask`.
> 5. **المتانة (`try/catch`):** يُغلَّف `main()` بـ `try/catch`؛ عند أي خطأ غير متوقع في `PreToolUse` لأدوات الكتابة أو `run_command` يُرجع `{"decision":"force_ask","reason":"[MF Hook] Internal error — manual confirmation required"}` (ولأدوات القراءة البحتة `allow` أو `force_ask` حسب نوع الخطأ)، وفي `PreInvocation` يُرجع `{}` مع رمز خروج `0` دائماً.

---

## 2. عقد `mf-pretool-guard.mjs` (`PreToolUse`) — متطابق 1-to-1 مع `data-model.md` §8

- **فحص المعاملات (`toolCall.args`):** يفحص متداخلاً كل القيم النصية للمسارات والبحث والأوامر في `toolCall.args` (مثل `Path`, `TargetFile`, `AbsolutePath`, `file_path`, `SearchPath`, `DirectoryPath`, `Query`, `CommandLine`, `command`) لتغطية `grep_search`, `find_by_name`, `list_dir` وغيرها، مع **استثناء مفاتيح جسم المحتوى** (`Content`, `Replacement`, `Target`, `CodeContent`, `ArtifactMetadata`) في أدوات الكتابة/التعديل منعاً للحجب الخاطئ عند كتابة التوثيق أو الاختبارات أو `.gitignore`.
- **تطبيع المسارات والأوامر (Windows & PowerShell Hardening):**
  - إزالة النقاط والمسافات الختامية (`foo.env.` / `foo.env `) وإزالة NTFS Alternate Data Streams (`::$DATA`).
  - مطابقة غير حساسة لحالة الأحرف على Windows في `globToRegex`.
  - حل `fs.realpathSync.native` لأقرب مجلد أب موجود (لغلق Windows Junctions و Symlinks حتى للملفات غير المنشأة بعد).
  - تطبيع محرف الهروب في PowerShell (`` ` `` — مثل ``g`et-c`ontent`` أو ``r`m``) قبل مطابقة أنماط الأوامر.
- **ترتيب التقييم الإلزامي (8 خطوات متطابقة مع `data-model.md` §8):**
  1. **الأسرار (واعية بالفعل — `Verb-Aware`):**
     - الأنماط المحمية: `.env`, `.env.*`, `.npmrc`, `.aws/credentials`, `.netrc`, `.git-credentials`, `*.pem`, `*.key`, `*.pfx`, `*.p12`, `*.tfstate`, `*.tfstate.*`, `.pgpass`, `id_rsa*`, `id_ed25519*`, `.mf/id_*`, `credentials.json`.
     - **استثناءات آمنة صريحة:** لواحق `.example`, `.sample`, `.template`, `.dist` وامتداد `.pub`.
     - **الفعل:** أدوات القراءة/البحث (`read_file`, `view_file`, `grep_search`) أو أفعال القراءة/الطباعة في `run_command` (`cat`, `type`, `Get-Content`, `gc`, `more`, `less`, `head`, `tail`, `grep`, `Select-String`, `findstr`, `base64`, وأوامر تفريغ البيئة `printenv`, `env` المستقلة, `Get-ChildItem Env:`, `gci env:`, `dir env:`) ← **`deny`**. فحوصات الوجود الصرف بدون قراءة قيم (`Test-Path .env` تنفيذاً للخط الأحمر #2) ← **`allow`**. أي فعل تعديلي/نقل/حذف آخر على مسار سر (مثل `rm`, `mv`, `cp`) ← **`force_ask`**.
  2. **مجلد الـ Artifacts (`input.artifactDirectoryPath` — لأدوات الملفات فقط):**
     - إذا كانت الأداة من أدوات الملفات فقط (وليس `run_command`) والمسار المُطبَّع داخل `artifactDirectoryPath` (وغير سر) ← **`allow`**.
  3. **أوامر `run_command` الخطرة والتسريب والالتفاف (`force_ask`):**
     - **تدميرية (Linux + Windows):** `rm -rf`, `Remove-Item -Recurse` (`ri`/`rm`/`del` مع `-r`/`-Recurse`), `rd /s`, `rmdir /s`, `del /s`, `git reset --hard`, `git clean -fdx`, `git branch -D`, `git push --force`/`-f`, `terraform destroy`, `docker volume rm`, `prisma migrate reset` — **مع قائمة سماح صريحة** لحذف مجلدات البناء القابلة لإعادة التوليد فقط (`node_modules`, `dist`, `.next`) داخل جذور العمل.
     - **عمليات DB التدميرية:** `DROP` / `TRUNCATE` **فقط** عند اقترانها بعميل قاعدة بيانات (`psql`, `mysql`, `sqlite3`, `sqlcmd`, `supabase db`, `prisma`, `drizzle`, إلخ) منعاً للحجب الخاطئ على النصوص العادية.
     - **تسريب البيانات (`egress`):** `curl -d`/`--data`/`-F`/`--upload-file`, `iwr`/`Invoke-WebRequest`/`Invoke-RestMethod` مع `-Method Post`/`Put`, `scp`, `npm publish`, `git remote add`.
     - **الالتفاف على الحراسة ومفاتيح التوقيع:** `--no-verify`, `ALLOW_GUARDRAILS=true`, `core.hooksPath`, `--allow-unsigned`, `--allow-guardrails`, `--seal`, `--generate-key`, `--sign-key`.
  4. **الكتابة خارج جميع جذور العمل (`workspacePaths` + `cwd`) وخارج `artifactDirectoryPath`:** ← **`force_ask`**.
  5. **حراسة `GUARDRAIL_PATTERNS` داخل جذور العمل:**
     - **جذر الثقة المحلي (كسول مع كاش `mtime` ودعم Worktrees):** قراءة الموقّعين من `git show HEAD:.mf/allowed_signers.json` عند أول فحص حراسة/نطاق فقط (مع حل مسار `gitdir:` عبر `resolveGitDir(root)` إن كان `.git` ملفاً في `Git Worktree`)، والتحقق عبر `verifyApprovalRecord` (`{ skipBaseCommitCheck: true, quiet: true }`) مع قصر الخوارزمية في الـ Hook على **`ed25519` فقط** وتجاهل `process.env.ALLOW_GUARDRAILS`.
     - أي اعتماد منتهٍ أو غير صالح = **لا صلاحية حراسة ولا نطاق نشط**.
     - يُسمح بتعديل ملف ضمن `GUARDRAIL_PATTERNS` فقط عند وجود اعتماد نشط صالح بـ `ed25519` يحمل `allow_guardrails: true` ويطابق المسار `allowed_paths`؛ وإلا ← **`deny`**.
  6. **حماية ملفات المواصفات المختومة (`spec_hashes`):**
     - محاولة كتابة/تعديل ملف مدرج في `spec_hashes` لاعتماد نشط صالح (مثل `specs/001-mf-v7/tasks.md` بعد الختم) ← **`deny`** (لمنع كسر Anti-Drift؛ متابعة المهام عبر `update_steps`).
  7. **فحص `allowed_paths` لاعتماد `L3` نشط صالح (غير مؤرشف):**
     - يُفحَص أولاً في الذاكرة (`0.1ms`): هل المسار ضمن `specs/**` (غير المختوم في الخطوة 6) أو يطابق `allowed_paths` ← **`allow`**؛ ولا يُستدعى `git check-ignore` إلا كفحص كسول عند عدم التطابق فقط (فإن كان متجاهَلاً في Git ← **`allow`**).
     - إذا بقي المسار خارج `allowed_paths` ← **`force_ask`** (وليس `deny` لتجنب شلل العمل عند اكتشاف ملف ضروري، مع إبقاء `pre-commit` و CI مغلقي الفشل `Fail-Closed`).
  8. **عدا ذلك:** ← **`allow`**.

---

## 3. عقد `mf-session-context.mjs` (`PreInvocation` فقط)

- **المدخل (`stdin` JSON):** `hookEventName`, `conversationId`, `cwd`, `workspacePaths`, `artifactDirectoryPath`, `invocationNum`, `modelName`.
- **السلوك والمخرج (`stdout` JSON):**
  - إذا `invocationNum > 0`: يُرجع `{}` فوراً (صفر عمل إضافي).
  - يقرأ الفرع الحالي مباشرة من `.git/HEAD` (مع دعم `Git Worktrees` عبر `resolveGitDir(root)` لحل ملف `.git` الذي يحتوي `gitdir: ...`، وبدون تشغيل `git` كعملية فرعية).
  - يقرأ `MF_PROFILE` من إعداد المستخدم خارج المستودع (`env:MF_PROFILE` ← `~/.mf/profile` ← الافتراضي الآمن `production-strict`).
  - يفحص حالة الاعتمادات النشطة كسولاً (تعداد وحالة مختصرة فقط: `none | active | invalid_or_expired`).
  - **أمان `.mf_hook_state.json`:** يخزن فقط حقولاً بدائية مفلترة (`conversationId`, `branchSlug`, `profile`, `approvalState`, `hookMode`, `injectedAt`)؛ إذا تطابقت الحالة مع المحفوظة يُرجع `{}` (Debounce).
  - **قالب رسالة ثابت فقط:** لا يحقن أي سلاسل خام من اسم الفرع أو المستخدم؛ بل يُركّب رسالة مقتضبة (≤ 3 أسطر) من قالب محلي ثابت بقيم مفلترة (`[a-zA-Z0-9._/-]` فقط، مقصوصة الطول) ضمن `{"injectSteps":[{"systemMessage":{"systemMessage":"..."}}]}`.

</div>
