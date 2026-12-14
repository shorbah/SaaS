# Architecture, Feature Isolation & Project Profiles

## 1. Precedence

**Follow existing project structure first.** Guidelines below are defaults for greenfield work or explicit refactors.

## 2. Feature Isolation

Keep cohesive domain features in a vertical slice with a single public entry point:

```text
src/features/<name>/
├── index.ts        # Only public surface
├── components/  hooks/  services/
├── types.ts
└── __tests__/
```

For small features, `index.ts` + `__tests__/` is enough; never create empty folders.

- Import only from `@/features/<name>` (public index) and `shared/` — avoid deep cross-feature imports.
- Prefer explicit named exports (`export { X } from './X'`) over `export *` to preserve tree-shaking.
- Keep single-page components alongside their page; a two-line helper does not need a slice.
- Enforce module boundaries with linter/tooling (`git-and-environments.md`), not prose alone.

## 3. Project Profiles (Composable)

- **Full-Stack Web App:** Feature isolation + `security.md` + `data-and-migrations.md`. Language and direction (`RTL`/`LTR`) are project settings defined in `DESIGN.md`; use CSS logical properties (`ms-`, `pe-`, `start-`, `end-`). State hierarchy: `URL` → local component state → server cache → global UI store (never duplicate server truth).
- **Mobile / Desktop App:** Store tokens in OS secure storage (Keychain/Keystore/SecureStore). Respect safe areas, deep links, offline modes, and OTA compatibility. Never embed secrets in client bundles.
- **Backend Service / API:** Schema validation on every endpoint, business logic decoupled from transport, rate limiting, structured secret-free logs, soft delete, and per-resource ownership checks.
- **Library / CLI Tool:** Small public API, minimal dependencies, strong cross-platform tests, and semantic versioning.
- **Public Site / Docs:** Core Web Vitals, accessibility, SEO, plus consent notice whenever collecting forms, analytics, or cookies.
