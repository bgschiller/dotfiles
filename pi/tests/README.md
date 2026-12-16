# Slash-command usage ranking

`pi/agent/extensions/slash-command-usage.ts` wraps Pi's autocomplete provider.
Run `/reload` after adding or changing it.

Accepting a slash-command completion with Tab or Enter increments its count.
Merely displaying a suggestion does not count. Manually typed commands that
bypass completion do not count; accepting a completion and then abandoning the
prompt still counts. Existing command history is not imported.

Exact matches come first, then prefix matches, then fuzzy matches. Within each
group, more frequently selected commands come first. Equal counts preserve Pi's
original ordering. File and argument completions are unchanged.

Counts are shared across Pi sessions in `~/.pi/agent/slash-command-usage.jsonl`
(or the configured Pi agent directory). Only command names are stored, not
arguments or prompts. The journal is gitignored. Delete it to reset ranking.

Run the tests against the locally installed managed Pi version:

```sh
node --test pi/tests/slash-command-usage.test.mjs
```

The tests include Pi's real extension loader and editor Tab-completion path.

# Review handoff

`pi/agent/extensions/review-handoff.ts` attaches the new branch summary to
`mitsupi`'s **Return and fix findings** prompt. If Pi returns without a new
summary, it warns instead of asking the fixer to guess or use an older review.
Run `/reload` to pick up the extension in an open Pi session.

```sh
node --test pi/tests/review-handoff.test.mjs
```

The test loads the installed `mitsupi` command and uses Pi's session tree,
substituting the UI and model-generated summary.
