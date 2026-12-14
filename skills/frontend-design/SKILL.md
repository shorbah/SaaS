---
name: frontend-design
description: >-
  Guides creation of distinctive, production-grade frontend interfaces with
  intentional typography, calibrated color systems, purposeful motion, and
  accessible layouts tailored to each product context.
tags: [frontend, UI/UX, web design, React, HTML, CSS, accessibility, RTL]
---

# Frontend Design — Justification-First Craft

Build cohesive, production-grade interfaces where every visual choice serves the product's domain, audience, and usability rather than defaulting to generic templates.

## 1. Design Direction (Before Writing Code)

Define four concrete choices before implementing:
- **Purpose & Audience:** Core user job, reading density, and primary action.
- **Visual Tone:** A single committed aesthetic aligned to the domain (editorial, technical/industrial, warm minimal, luxury refined, crisp SaaS workspace, etc.) — intentionality over visual noise.
- **Typography & Direction:** Pair a purposeful display face with a readable body face (e.g., `IBM Plex Sans Arabic` for Arabic/bilingual UIs). Use CSS logical properties (`ms-`, `pe-`, `start-`, `end-`) for native RTL/LTR parity.
- **Design Tokens:** Define semantic CSS variables (`--surface`, `--ink`, `--accent`, `--border`) with calibrated contrast (WCAG AA minimum) and a clear dominant surface + focused accent hierarchy.

## 2. Composition & Component Discipline

- **shadcn/ui First:** Start from existing `shadcn/ui` primitives (buttons, inputs, cards, dialogs, tables, dropdowns) and theme them via Tailwind tokens rather than re-implementing accessible primitives from scratch.
- **Spatial Rhythm:** Use deliberate whitespace, clear hierarchy, responsive grids, and restrained card nesting (avoid cards inside cards inside cards).
- **Purposeful Motion:** Favor lightweight CSS transitions or Motion for high-signal state feedback (entrance stagger, dialog/tab transitions, hover/focus affordances) and respect `prefers-reduced-motion`.
- **Visual Polish:** Support real empty, loading, and error states; verify responsive breakpoints (mobile, laptop, desktop) and contrast visually in a real browser.

## 3. Anti-Generic Justification Check

Before shipping, verify each choice has a real domain justification:
- Avoid uncalibrated rainbow palettes, default white-with-purple-gradient SaaS clichés, and cluttered decorative widgets that compete with content.
- Keep implementation complexity proportional to the chosen direction — refined minimalism relies on precise spacing and typography, while expressive interfaces earn their visual depth through clear focal points.
