# Terminals and worktrees

- For a process Brian should be able to watch or take over (such as a long-running dev server), split the agent's pane in the current Rex tab: `rex run -b "$REX_BLOCK" --split=below --focus=false -c "$PWD" --label dev-server -- COMMAND ...`. Tell Brian the pane label and leave the process running for handoff.

# MCP integrations

- Prefer built-in MCP integrations when available.
- In codemode, use `return await api()` to discover available integrations. For example, `return await api("mcp__linear")` lists Linear tools.
- Let Pi's built-in MCP client handle authentication. If a server needs sign-in, ask Brian to sign in through `/mcp`.

# Pi subagent model routing

In Pi, use configured subagent models rather than Cursor model slugs from `.cursor/rules/pstack-models.mdc` or similar Cursor-specific routing files. Omit explicit model arguments so Pi's configured per-agent overrides apply, unless the user explicitly requests a model for that run. Keep the repository's shared Cursor configuration unchanged.

Use `reviewer` for independent reviews, `worker` for implementation, and `scout` for exploration. Before using an unfamiliar agent name, call `subagent({ action: "list" })`; do not assume names from other harnesses, such as `general-purpose`, exist in Pi.

The built-in `reviewer` has no shell/Git access. For committed code reviews, prepare a saved diff outside the repository and provide its absolute path, the base/head SHAs, and relevant source paths in the handoff. Keep the review read-only; do not broaden its tools just to retrieve a diff.
