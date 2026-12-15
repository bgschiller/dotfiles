# Terminals and worktrees

- Run routine commands with the agent's existing tools in the current checkout. Use Git to inspect other revisions before creating a worktree just to compare files.
- For a process Brian should be able to watch or take over (such as a long-running dev server), split the agent's pane in the current Rex tab: `rex run -b "$REX_BLOCK" --split=below --focus=false -c "$PWD" --label dev-server -- COMMAND ...`. Tell Brian the pane label and leave the process running for handoff.
- Use PRQ only when the work needs a separate checkout, such as fixing an unrelated bug on a fresh branch off `main` for its own PR, or comparing versions when Git alone isn't enough. In Rex, `prq worktree create PROJECT --branch BRANCH --no-focus --json` creates the worktree and opens a background tab. Verify the checkout and branch base before starting work there. Reuse that tab rather than opening a duplicate.
- If you need to open an existing separate checkout in a tab, use `rex window new -s "$REX_BLOCK" --focus=false -c "$worktree_path" "$tab_name"`. Target the agent's Rex location explicitly; don't rely on whichever tab Brian is viewing. If `REX_BLOCK` is unset, use the agent's tools rather than guessing a Rex target or starting a tmux session.

# Pi subagent model routing

In Pi, use configured subagent models rather than Cursor model slugs from `.cursor/rules/pstack-models.mdc` or similar Cursor-specific routing files. Omit explicit model arguments so Pi's configured per-agent overrides apply, unless the user explicitly requests a model for that run. Keep the repository's shared Cursor configuration unchanged.

Use `reviewer` for independent reviews, `worker` for implementation, and `scout` for exploration. Before using an unfamiliar agent name, call `subagent({ action: "list" })`; do not assume names from other harnesses, such as `general-purpose`, exist in Pi.

The built-in `reviewer` has no shell/Git access. For committed code reviews, prepare a saved diff outside the repository and provide its absolute path, the base/head SHAs, and relevant source paths in the handoff. Keep the review read-only; do not broaden its tools just to retrieve a diff.
