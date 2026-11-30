---
description: Review current branch changes or a GitHub/GitLab MR/PR URL using the Superhuman review skills
argument-hint: "[MR/PR URL or review instructions]"
---
Use the installed `review@superhuman-aidev` Pi skills to review code.

Arguments: $ARGUMENTS

If the arguments contain a GitHub pull request URL or GitLab merge request URL, load and follow the `review-url` skill with these exact arguments.

Otherwise, review the current branch's local changes. Prefer the `pre-review-medium` skill for a thorough bounded review; use any extra arguments above as `$ADDITIONAL_INSTRUCTIONS`. Detect the base ref and head ref from git, scope findings only to changed lines, and return actionable findings with severity, confidence, file/line, impact, and suggested fix.

## Required handoff to the fixing agent

Apply this handoff to either review route, in addition to the selected skill's requirements. A review is not complete until its findings are saved and returned to this conversation; a child-agent result or terminal-only output is not the handoff.

1. Save the complete review as Markdown outside the repository at `~/.cache/pi/reviews/<absolute-working-directory-without-leading-slash>/latest.md`. Resolve the working directory physically and expand `~` to an absolute path. Include the repository path, reviewed base/head SHAs, review scope (including uncommitted changes, if any), and PR/MR URL when applicable. This is the latest review for that working directory; replace an older report only when the new review is complete. Do not modify repository files during review.
2. Use these exact sections in the saved report and final reply:
   - **Findings**: assign stable IDs (`F1`, `F2`, …), ordered P0, P1, P2, P3. For each, include priority, title, confidence, file/line, impact, supporting evidence, and a concrete fix. If none, explicitly say `No actionable findings.`
   - **Fix Queue**: unchecked checklist entries keyed to finding IDs. Include the implementation change, regression-test expectation, and relevant verification commands. Include enough detail to implement without reconstructing the review conversation. Do not create tasks without an explicit finding.
   - **Human Reviewer Callouts (Non-Blocking)**: informational observations only; explicitly state that these are not fix tasks. Keep them separate from findings and the checklist.
3. Read the saved report back with the read tool to confirm it exists and contains the complete handoff. If saving or reading fails, report that failure explicitly; do not claim a durable handoff exists.
4. Return the findings and fix queue directly in your final assistant reply, not merely a link or a statement that a subagent finished. End with `Review handoff: <absolute report path>` and tell the next fixing agent to read that file first if the summary is missing from context, verify its reviewed revision/scope against the current tree, and use its Findings/Fix Queue as the checklist. Never require terminal scrollback to recover findings.
