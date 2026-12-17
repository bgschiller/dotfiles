---
name: slack-thread-export
description: Pull Slack threads into local Markdown for context. Use for Slack message permalinks when asked to download, import, or archive the conversation and its linked threads.
---

# Slack thread export

Delegate the export to the configured `slack-thread-export` subagent (enable `subagent` if needed). This skill authorizes that one child. Pass the original Slack URL(s), the absolute path to `runbook.md` beside this skill, the current working directory, and the desired output directory (default `slack-threads/` under cwd). Omit `model` so the dedicated agent's configured budget model applies. Do not substitute a frontier model or another agent if the launch fails. Use native async completion; do not poll the child.

On completion, report paths, message counts, and unresolved links. Do not read full exports into the parent context unless the user wants to use their contents now.
