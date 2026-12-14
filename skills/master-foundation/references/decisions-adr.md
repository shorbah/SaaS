# Architecture Decision Records (ADR) & Disciplined Learning

## Purpose

Capture durable decisions that guide future agent and engineering behavior — not raw prompts or routine edits.

## Location & Format

Maintain a concise optional log at `docs/decisions/DECISIONS.md` (newest entry on top: context, decision, rationale, impact). Read only entries relevant to the current task.

Create a standalone ADR at `docs/decisions/NNNN-short-title.md` only for major architectural, security, or data decisions needing deeper rationale, and link it from `DECISIONS.md`:

```markdown
# NNNN — Decision Title
- Date: YYYY-MM-DD
- Type: architectural_correction | design_decision | lesson_learned
- Status: proposed | accepted | superseded-by-NNNN

## Context / Decision / Rationale & Alternatives / Impact
```

## When to Record

Record a concise entry when:
1. The developer corrects a recurring architectural direction or rule.
2. A lasting technical trade-off is settled.
3. A recurring pitfall or vulnerability class is discovered (or an explicit non-sensitive `skip-gate` exception is granted: developer ID, reason, timestamp, scope).

Do **not** log typos, routine edits, run commands, verbatim prompts, secrets, or PII.

## Learning Protocol (Human-Initiated Only)

1. Never auto-modify skill rules or `AGENTS.md` without approval.
2. When asked to learn from decisions, inspect relevant recent entries and propose concise, reusable rule updates.
3. Merge overlapping rules rather than inflating rule count; apply only after developer approval.
