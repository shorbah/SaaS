# دليل إعداد الأجهزة الجديدة (New Device Setup Guide — v7.0.0)

<div dir="rtl" style="text-align: right; direction: rtl;">

يحتوي هذا الدليل على الخطوات الكاملة والسكربتات الموثوقة لتهيئة أي جهاز جديد للعمل مع **Antigravity** و**Spec Kit** وفق معيار **Master Foundation v7.0.0**.

---

## 1. المتطلبات الأساسية (Prerequisites)

1. **Node.js** (LTS — الإصدار 20 أو أحدث).
2. **pnpm** كمدير حزم أساسي للمشاريع.
3. **uv** لإدارة أدوات بايثون:

</div>

<div dir="ltr" style="text-align: left;">

```powershell
winget install --id=astral-sh.uv -e
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

4. **Plannotator** (بوابة المراجعة البصرية RTL للخطط والـ diffs):

</div>

<div dir="ltr" style="text-align: left;">

```powershell
npm install -g plannotator
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

---

## 2. تثبيت Specify CLI (أحدث إصدار رسمي)

</div>

<div dir="ltr" style="text-align: left;">

```powershell
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git
specify --version
specify --help
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

---

## 3. تنزيل المشروع وتهيئة الجهاز بالكامل (`RemoteSigned`)

1. استنسخ المستودع:

</div>

<div dir="ltr" style="text-align: left;">

```powershell
git clone https://github.com/shorbah/SaaS.git
cd SaaS
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

2. شغّل سكربت الإعداد الشامل بسياسة `RemoteSigned` (دون `Bypass`):

</div>

<div dir="ltr" style="text-align: left;">

```powershell
powershell -ExecutionPolicy RemoteSigned -File .\scripts\setup-device.ps1
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

*(اختياري: لتفعيل الوضع السريع `solo-fast` في ملف المستخدم الخارجي `~/.mf/profile` مرّر `-Profile solo-fast`؛ والافتراضي الآمن هو `production-strict`.)*

**ماذا يفعل السكربت تلقائياً؟**
- يربط خطافات Git المحلية (`.githooks/pre-commit` المفلتر للسرعة).
- يزامن مهارة `master-foundation` بالكامل وينسخ `frontend-design` (نسخاً فقط دون حذف أي مهارات عالمية أخرى).
- يضبط ملف المستخدم الخارجي `~/.mf/profile` إن طُلب، ويحدّث بوابة المراجعة في `~/.gemini/GEMINI.md` إلى `Master Foundation v7.0.0`.
- ينشئ أو يتحقق من مفتاحك الرقمي المشفر **Ed25519** في `~/.mf/id_ed25519` ويسجل المفتاح العام في `.mf/allowed_signers.json`.
- يشغّل حزمة التحقق الكاملة ديناميكياً (`test-check-approval.mjs`, `test-hooks.mjs`, `skill-lint.mjs`, `generate-bundle.mjs --check-rules`) ويتحقق محلياً من تطابق بصمات SHA-256 مع `~/.gemini/config/skills/master-foundation/`.

---

## 4. التحقق اليدوي ووضع خطافات التشغيل

</div>

<div dir="ltr" style="text-align: left;">

```powershell
node scripts/test-check-approval.mjs
node scripts/test-hooks.mjs
node scripts/skill-lint.mjs
node scripts/generate-bundle.mjs --check-rules
node scripts/check-approval.mjs --strict-scope
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

للتدقيق التجريبي على خطافات `.agents/hooks.json` دون حجب، يمكنك ضبط `MF_HOOK_MODE=shadow` (الافتراضي `enforce`). راجع [`scripts/hooks/README.md`](scripts/hooks/README.md) للتفاصيل.

---

## 5. التطبيق على المشاريع الجديدة والقائمة

### أ. مشروع جديد بالكامل

</div>

<div dir="ltr" style="text-align: left;">

```powershell
specify init . --integration agy
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

ثم اتبع مسار SDD (`speckit-specify` ← `speckit-plan` ← `speckit-tasks` ← بوابة `Plannotator RTL` وتوقيع `APPROVAL.json` ← `speckit-implement` بنهج TDD ومتابعة التقدم عبر `update_steps`).

### ب. مشروع قائم

</div>

<div dir="ltr" style="text-align: left;">

```powershell
specify init . --here --integration agy
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

يضيف بنية `.specify/` دون المساس بالأكواد القائمة؛ ويمكنك بعدها استخدام `clean-code-guard` و`test-guard` و`docs-guard` تدريجياً.

</div>
