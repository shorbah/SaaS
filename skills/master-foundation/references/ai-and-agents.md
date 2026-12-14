# AI & Agent Engineering Standards

Modern harness patterns for multi-turn agent loops, prompt efficiency, and safe MCP usage.

## 1. Model & Effort Advisory Rule (3 Lines — Model-Agnostic)

1. **Default:** Inherit the active session model and balanced effort (`medium`); never switch or escalate silently.
2. **Recommend:** Suggest deeper reasoning/model in one line before execution **only** for `L3`, `AUDIT`, or repeated stagnation — leave the decision to the developer.
3. **Skip:** Never emit an advisory on `solo-fast L0–L1` or simple queries.

## 2. Persistent Mode & Autonomous Loop Guardrails

Long-running autonomous modes (e.g., `/goal`, multi-step workflows, background swarms) MUST still enforce:
- **Zero relaxation of Security Red Lines:** Destructive ops, secret hygiene, and untrusted-content rules remain locked.
- **Operational Approval boundary:** Autonomous loops may edit/test locally within approved `allowed_paths`, but MUST pause for explicit approval before external mutations (PR merge, prod deploy, cloud DB migration, billing).
- **Bounded recovery & Anti-Drift:** Stop and report if verification stalls without new signal or if scope drifts outside `APPROVAL.json`.

## 3. Context Efficiency (`Prefix Caching` & `Thought Signatures`)

- **Prefix Caching:** Keep stable instructions at the top of context and avoid mutating static system prompts mid-turn. Debounce `PreInvocation` injections (`invocationNum === 0` + sanitized `.mf_hook_state.json`) so tool-call turns hit prompt cache cleanly.
- **Thought Signatures:** Preserve native reasoning continuity across tool calls; avoid unnecessary mid-task context resets or redundant full-file re-reads when state is already in context.
- **Log Truncation:** Keep tool outputs concise (summary/failure lines) to protect context quality.

## 4. Modern Tooling & MCP Architecture

- **MCP Tool Search (`defer_loading`):** Defer loading large MCP tool schemas until needed so unused tool definitions do not bloat every turn.
- **Programmatic Tool Calling:** For large fan-outs or repetitive multi-file verification, orchestrate in a single deterministic script or workflow rather than dozens of serial chat tool calls.
- **Skills over MCP:** Prefer auditable, version-controlled local skills and zero-dependency CLI scripts (like `scripts/check-approval.mjs`, `scripts/skill-lint.mjs`) over broad third-party MCP servers whenever deterministic local execution suffices.
