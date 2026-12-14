# UI, Brand Identity & Visual Verification

## 1. Before Any Visual Work

1. Look for `DESIGN.md` (or existing design tokens/theme) in the repository and follow it. For greenfield visual work larger than a small tweak, define `DESIGN.md` with the developer first.
2. Load the appropriate UI skill (`impeccable` / `frontend-design`, see `skills-map.md`). Never invent a competing identity in an existing product.

## 2. Minimum `DESIGN.md` Contract

- **Language & Direction:** `RTL`/`LTR` support and locale rules.
- **Color Tokens:** Semantic CSS/theme variables (primary, surface, ink, border, status states) — no scattered hardcoded hex values.
- **Typography:** Font families, scale, weights, fallbacks, and Arabic support (e.g., `IBM Plex Sans Arabic`).
- **Spacing, Radius, Elevation & Dark Mode:** Consistent scales and core component specs (buttons, inputs, cards, tables, dialogs).
- **UX Copy Tone:** Clear, concise labels and actionable error messages.

## 3. Implementation Standards

- **Full State Coverage:** Loading, empty, error, success, and long-text/overflow states on every screen.
- **Responsive & RTL-First:** Mobile-first across breakpoints; use CSS logical properties (`ms-`, `pe-`, `start-`, `end-`), mirror directional icons, and verify mixed Arabic/numeric strings.
- **Accessibility (WCAG AA):** Semantic labels, keyboard navigation, focus order, sufficient contrast, alt text, and never color-only meaning.
- **Performance & Security:** Optimized assets, lean fonts, no heavy libs for trivial effects, and never hide sensitive fields only in UI (`security.md` §5).

## 4. Decoupled Visual Verification (`Browser Evaluator` + `impeccable`)

1. **Deterministic Check (`impeccable detect`):** Run deterministic antipattern/craft detection (or `impeccable` audit/shot workflow) against built UI when available.
2. **Decoupled Browser Evaluator:** Delegate live UI verification to the `browser` subagent (or `webapp-testing` Playwright flow) to inspect real rendered flows, desktop + mobile viewports, RTL alignment, keyboard navigation, and console/network errors — separate from the coding pass.
3. Attach concise verification findings and explicitly state what was or was not checked.
