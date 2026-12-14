# Quickstart & Validation Guide: Master Foundation v7.0.0

<div dir="rtl" style="text-align: right; direction: rtl;">

يحدد هذا الدليل خطوات التحقق التنفيذي لإثبات عمل كافة مسارات الترقية `v7.0.0` قبل اعتماد الدمج.

## 1. اختبارات الخطافات الحتمية و Red-Team (+40 حالة)

</div>

<div dir="ltr" style="text-align: left;">

```powershell
node scripts/test-hooks.mjs
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

- **المتوقع:** نجاح 100% من الحالات (+40 حالة تفادي Red-Team، مع تشغيل من `.agents/` وبمسار عربي ومسافة، وحد زمن `2s` في CI وتحذير `< 500ms`):
  - قائمة بيضاء صارمة لمفاتيح `stdout` في `PreToolUse` و `PreInvocation`.
  - قواعد `verb-aware` للأسرار (`deny` للقراءة/الطباعة/تفريغ البيئة، `force_ask` لغيرها، سماح لـ `.example`/`.sample`/`.template`/`.dist`/`.pub`).
  - `MF_HOOK_MODE=shadow|enforce` وسجل JSONL خالٍ من قيم الأسرار.
  - أوامر Windows التدميرية وتطبيع backticks، فئة `egress`، أوامر الالتفاف (`--no-verify`, `--seal`, إلخ)، استثناء `node_modules`/`dist`/`.next`، وحصر `DROP`/`TRUNCATE` بعملاء DB فقط.
  - حيل Windows NTFS (`::$DATA`, trailing `.`/` `, case-insensitivity, Junctions عبر `realpathSync.native`)، وقصر Tier 2 (`artifactDirectoryPath`) على أدوات الملفات فقط.
  - جذر الثقة من `git show HEAD:.mf/allowed_signers.json` (`ed25519` فقط)، `allowed_paths` ← `force_ask` (باستثناء git-ignored و `specs/**`)، حماية `spec_hashes` المختومة بـ `deny`، والاعتماد المنتهي/غير الصالح = لا صلاحية ولا نطاق.
  - `PreInvocation` (`invocationNum === 0`, قراءة `.git/HEAD` مباشرة، `MF_PROFILE` من خارج المستودع، `.mf_hook_state.json` مفلتر، قالب ثابت).
- **اختبار القبول الحي (`T014`):** تشغيل حي على Antigravity لتأكيد تفعيل `.agents/hooks.json` بلا فشل `protojson` صامت.

## 2. بوابة الاعتماد المشفرة وحماية الحواجز

</div>

<div dir="ltr" style="text-align: left;">

```powershell
node scripts/test-check-approval.mjs
node scripts/check-approval.mjs --strict-scope
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

- **المتوقع:** مرور كافة اختبارات التوقيع وتصدير `findApprovalFiles` / `verifyApprovalRecord` وحماية `.agents/hooks.json`, `scripts/hooks/**`, `scripts/test-hooks.mjs`, `scripts/skill-lint.mjs`, `scripts/generate-bundle.mjs` وتطابق حالة الأحرف على Windows.

## 3. فحص المهارة وميزانية التوكنز والأحرف والبايت وتطابق القواعد

</div>

<div dir="ltr" style="text-align: left;">

```powershell
node scripts/skill-lint.mjs
node scripts/generate-bundle.mjs --check-rules
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

- **المتوقع:**
  - تحقيق وفر ≥ 35% في `SC-001` (مقاساً بالتوكنز التقديرية والأحرف والبايت مقابل خط أساس `v6.5.1` المقاس فعلياً: `34,336` بايت و `21,935` حرفاً ← هدف `≤ 22,318` بايت و `≤ 14,257` حرفاً).
  - صلاحية `evals/evals.json` (10–12 حالة مركزة، 7 فئات)، وسلامة روابط المراجع وميزانية `SKILL.md`.
  - تطابق 100% لملفات القواعد الستة (وبقاء `L2-sensitive`/`L3` منتظرة للموافقة دائماً مقابل تبعية `L0/L1` لـ `MF_PROFILE`).

## 4. المزامنة والتوثيق

</div>

<div dir="ltr" style="text-align: left;">

```powershell
powershell -ExecutionPolicy RemoteSigned -File .\scripts\sync-skills.ps1
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

- **المتوقع:** تطابق SHA-256 بين `.agents/skills/master-foundation/` و `skills/master-foundation/` (ومحلياً مع `~/.gemini/config/skills/master-foundation/`)، ونسخ `skills/frontend-design` دون حذف أي مهارات عالمية أخرى، واجتياز `docs-guard` و `test-guard`.

</div>
