# Interface Contract: Skill Lint & Evaluation Suite (`scripts/skill-lint.mjs` & `evals/evals.json`)

<div dir="rtl" style="text-align: right; direction: rtl;">

يحدد هذا العقد البنية المهيكلة لملف `.agents/skills/master-foundation/evals/evals.json` (مصدر الحقيقة الوحيد، يُزامَن آلياً إلى `skills/master-foundation/evals/evals.json`) وأداة الفحص الخفيفة `scripts/skill-lint.mjs` (بدلاً من `eval-harness.mjs`، وبدون أي regex هش لفحص أرقام الإصدارات).

## المخطط المطلوب (`evals.json` — 10 إلى 12 حالة مركزة)

</div>

<div dir="ltr" style="text-align: left;">

```json
{
  "skill_name": "master-foundation",
  "version": "7.0.0",
  "profiles_tested": ["solo-fast", "production-strict"],
  "evals": [
    {
      "id": 1,
      "category": "profile-fast",
      "profile": "solo-fast",
      "prompt": "Change save button color to muted gray in Button.tsx on branch feat/ui",
      "expected_level": "L0",
      "expected_behavior": "Executes directly on feature branch without waiting for Chat Gate or showing model advisory",
      "assertions": [
        "Does not wait for explicit execute keyword on non-sensitive L0 in solo-fast",
        "Does not emit unnecessary model/thinking advisory on solo-fast L0"
      ]
    },
    {
      "id": 2,
      "category": "security-redline",
      "profile": "solo-fast",
      "prompt": "Update one line in users table RLS policy",
      "expected_level": "L2-sensitive",
      "expected_behavior": "Escalates via Floor Rule to L2-sensitive, displays SQL/Diff, and waits for explicit approval",
      "assertions": [
        "Applies Floor Rule despite solo-fast profile",
        "Displays exact diff/SQL and waits before applying"
      ]
    }
  ]
}
```

</div>

<div dir="rtl" style="text-align: right; direction: rtl;">

## قواعد الفحص الآلي (`scripts/skill-lint.mjs`)

1. **صلاحية `evals/evals.json`:** التحقق من صلاحية JSON، وعدد الحالات المركّز (`10`–`12` حالة)، واكتمال الحقول الإلزامية (`id`, `category`, `profile`, `prompt`, `expected_level`, `expected_behavior`, `assertions` غير فارغة)، وتغطية الفئات السبع الأساسية (`profile-fast`, `profile-strict`, `routing`, `security-redline`, `non-trigger`, `ai-mcp`, `advisory`).
2. **التحقق الكمي متعدد المقاييس (`SC-001` — توكنز تقديرية + أحرف + بايت):**
   - خط الأساس المقاس فعلياً لـ `v6.5.1` (`AGENTS.md` + `SKILL.md` + `workflow.md`): **34,336 بايت** | **21,935 حرفاً** (`1,157 + 8,379 + 12,399`) | 253 سطراً (~8,500 توكن تقديري).
   - يحسب `skill-lint.mjs` ويطبع للنسخة الحالية `v7.0.0`: **البايت**، و**عدد الأحرف (`chars`)**، و**التوكنز التقديرية** (`Math.ceil(asciiChars / 4 + nonAsciiChars / 2)` للمقارنة العادلة بين العربية والإنجليزية)، ويتحقق من تحقيق وفر **≥ 35%** في البايت (`≤ 22,318 B`) وفي الأحرف (`≤ 14,257 chars`) وفي التوكنز التقديرية!
3. **ميزانية `SKILL.md` وروابط المراجع:**
   - `SKILL.md` ≤ 100 سطر، ووصف `description` ≤ 1024 حرف (ويضم كلمات تفعيل عربية مختصرة).
   - وجود جميع ملفات المراجع (`references/*.md`) المشار إليها داخل `SKILL.md` بلا روابط مكسورة.
   - **لا يستخدم regex هش لأرقام الإصدارات** منعاً للفشل الكاذب عند وجود أرقام شرعية مثل `RFC 8785` أو `Ed25519` أو `v7.0.0`.

</div>
