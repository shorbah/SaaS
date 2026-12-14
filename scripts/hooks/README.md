# خطافات وقت التشغيل الحتمية (`Master Foundation v7.0.0`)

<div dir="rtl" style="text-align: right; direction: rtl;">

تحوّل خطافات وقت التشغيل في [`.agents/hooks.json`](../../.agents/hooks.json) الخطوط الحمراء الأمنية وقفل النطاق من إرشادات نصية إلى حواجز حتمية بـ **Node.js نقي** (دون أي اعتماديات خارجية)، ومتوافقة بالكامل مع عقد `Antigravity` (`protojson` camelCase).

## 1. الخطافات النشطة في `v7.0.0`

| الخطاف | السكربت | الحدث | الوظيفة الأساسية |
|:---|:---|:---|:---|
| **`mf-pretool-guard`** | `scripts/hooks/mf-pretool-guard.mjs` | `PreToolUse` | حارس ذو 8 خطوات لحماية الأسرار، الأوامر التدميرية، التسريب (`egress`)، أوامر الالتفاف، مسارات الحراسة، المواصفات المختومة، ونطاق `allowed_paths`. |
| **`mf-session-context`** | `scripts/hooks/mf-session-context.mjs` | `PreInvocation` | يعمل عند `invocationNum === 0` فقط؛ يقرأ الفرع مباشرة من `.git/HEAD` (مع دعم `Git Worktrees`)، و`MF_PROFILE` من خارج المستودع، ويحقن قالب سياق ثابت بحقول مفلترة. |

*(المؤجّل صراحةً إلى `v7.1`: `SessionStart`، `PostToolUse`، `check-updates.mjs`، `claude-hooks.json`، والخطاف العالمي في `~/.gemini/config/hooks.json`.)*

## 2. وضع التشغيل `MF_HOOK_MODE=shadow|enforce`

- **`enforce` (الافتراضي):** يطبّق قرارات `deny` و`force_ask` فعلياً، ويسجّل الحدث المفلتر في `<artifactDirectoryPath>/scratch/mf-hooks-audit.jsonl`.
- **`shadow`:** للتدقيق الآمن دون تعطيل العمل؛ يسجّل الحدث بنفس الحقول الوصفية ثم يرجع `{"decision":"allow"}`.
- **سجل JSONL خالٍ من الأسرار:** يقتصر كل سطر على المفاتيح الوصفية فقط (`ts`, `mode`, `tool`, `rule`, `decision`, `targetHint`) دون تسجيل أي قيم أسرار أو نصوص أوامر خام.

## 3. أبرز ضوابط التحصين (`Windows`, `PowerShell`, `Trust Root`)

1. **الأسرار الواعية بالفعل (`Verb-Aware Secrets`):**
   - **`deny`** لقراءة/بحث/طباعة الأسرار وتفريغ البيئة (`read_file`, `view_file`, `grep_search`, `find_by_name`, `list_dir`, `cat`, `type`, `Get-Content`, `printenv`, `env`, `Get-ChildItem Env:`) عبر `.env*`, `.npmrc`, `.aws/credentials`, `.netrc`, `.git-credentials`, `*.pem`, `*.key`, `*.pfx`, `*.p12`, `*.tfstate*`, `.pgpass`, `id_rsa*`, `id_ed25519*`, `.mf/id_*`, `credentials.json`.
   - **`allow`** لاستثناءات القوالب والمفاتيح العامة (`.example`, `.sample`, `.template`, `.dist`, `.pub`) وفحوصات الوجود الصرف بدون قراءة قيم (`Test-Path .env`).
   - **`force_ask`** لأفعال النقل/النسخ/التعديل على مسارات الأسرار (`cp`, `mv`, `rm`).
   - تُستثنى مفاتيح جسم المحتوى (`Content`, `Replacement`, `Target`, `CodeContent`, `ArtifactMetadata`) في أدوات الكتابة منعاً للحجب الخاطئ عند توثيق `.env` أو كتابة الاختبارات.
2. **الأوامر التدميرية والتسريب والالتفاف (`force_ask`):**
   - أوامر Linux وWindows التدميرية (`rm -rf`, `Remove-Item -Recurse`, `rd /s`, `del /s`, `git reset --hard`, `git clean -fdx`, `git branch -D`, `git push -f`, `terraform destroy`, `docker volume rm`, `prisma migrate reset`) مع سماح صريح لتنظيف مجلدات البناء القابلة لإعادة التوليد فقط (`node_modules`, `dist`, `.next`).
   - حصر `DROP` / `TRUNCATE` بعملاء قواعد البيانات فقط (`psql`, `mysql`, `sqlite3`, `sqlcmd`, `supabase db`, `prisma`, `drizzle`).
   - تسريب البيانات (`egress`: `curl -d`/`-F`/`--upload-file`, `iwr -Method Post`/`Put`, `scp`, `npm publish`, `git remote add`).
   - أوامر الالتفاف والتوقيع (`--no-verify`, `ALLOW_GUARDRAILS=true`, `core.hooksPath`, `--allow-unsigned`, `--allow-guardrails`, `--seal`, `--generate-key`, `--sign-key`).
3. **ثغرات Windows NTFS وPowerShell:**
   - مطابقة غير حساسة لحالة الأحرف، وإزالة النقاط والمسافات الختامية و`::$DATA`، وحل `fs.realpathSync.native` لأقرب أب موجود (لغلق Junctions وSymlinks)، وتطبيع backticks (`` ` ``) في PowerShell، وقصر Tier 2 (`artifactDirectoryPath`) على أدوات الملفات فقط.
4. **جذر الثقة المحلي مقابل CI:**
   - يقرأ الخطاف المحلي الموقّعين كسولاً من `git show HEAD:.mf/allowed_signers.json` بخوارزمية `ed25519` فقط (مع تجاهل `process.env.ALLOW_GUARDRAILS`).
   - **جذر الثقة الحقيقي غير القابل للتلاعب هو GitHub Actions CI** الذي يفحص شجرة الدمج الفعلية مقابل موقّعي `origin/main`.

## 4. التشغيل والتحقق (الآلي + القبول الحي)

</div>

<div dir="ltr" style="text-align: left;">

```powershell
# تشغيل حزمة TDD + أكثر من 40 حالة Red-Team (بمسار عربي ومسافة ومن cwd=.agents/)
node scripts/test-hooks.mjs
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

للتحقق الحي على **Antigravity**: افتح جلسة جديدة داخل المستودع وتأكد من ظهور رسالة `PreInvocation` (`[MF v7.0.0] profile=...`)، ومن حجب أي محاولة `read_file` على ملف يطابق `.env.*` برسالة `[MF Hook] Reading/searching secret` دون فشل `protojson` صامت.

</div>
