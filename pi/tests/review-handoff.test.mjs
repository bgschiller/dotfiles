import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const version = readFileSync(new URL("../agent/install/current-version", import.meta.url), "utf8").trim();
const core = new URL(`../agent/install/releases/${version}/node_modules/@earendil-works/pi-coding-agent/dist/core/`, import.meta.url);
const { loadExtensions } = await import(new URL("extensions/loader.js", core));
const { SessionManager } = await import(new URL("session-manager.js", core));
const { initTheme, theme } = await import(new URL("../modes/interactive/theme/theme.js", core));
initTheme("dark");
const base = new URL("../agent/", import.meta.url);
const { extensions, errors, runtime } = await loadExtensions([
  new URL("npm/node_modules/mitsupi/extensions/review.ts", base).pathname,
  new URL("extensions/review-handoff.ts", base).pathname,
], process.cwd());
assert.deepEqual(errors, []);
const [review, handoff] = extensions;
const [onInput] = handoff.handlers.get("input");
const summary = "## Findings\n[P2] A test finding\n\n## Fix Queue\n1. Test the fix.";

function setup() {
  const sessionManager = SessionManager.inMemory();
  const root = sessionManager.appendCustomEntry("origin", {});
  const origin = sessionManager.branchWithSummary(root, "An older summary", {});
  const reviewBranch = sessionManager.appendCustomEntry("review-session", { active: true, originId: origin });
  const notifications = [];
  const ui = {
    select: async () => "Return and fix findings",
    custom: (render) => new Promise(resolve => {
      const loader = render({ requestRender() {} }, theme, {}, resolve);
      loader.dispose();
    }),
    setWidget() {},
    notify: (...args) => notifications.push(args),
  };
  return { sessionManager, origin, reviewBranch, notifications, ui };
}

for (const attachSummary of [true, false]) {
  test(`mitsupi Return and fix findings ${attachSummary ? "carries the new summary" : "stops when there is no new summary"}`, async () => {
    const ctx = setup();
    const { sessionManager, origin, reviewBranch, notifications } = ctx;
    const inputs = [];
    // Substitute only the UI and model-backed navigation. Run the installed command and local hook.
    const commandCtx = {
      ...ctx,
      hasUI: true,
      navigateTree: async (id, options) => {
        assert.equal(id, origin);
        assert.equal(options.summarize, true);
        if (attachSummary) sessionManager.branchWithSummary(id, summary, {});
        else sessionManager.branch(id);
        return { cancelled: false };
      },
    };
    // Binding these methods mirrors the runtime delegates used by loaded extensions.
    runtime.appendEntry = (type, data) => sessionManager.appendCustomEntry(type, data);
    runtime.sendUserMessage = (text) => inputs.push(onInput({ source: "extension", text }, commandCtx));
    assert.equal(sessionManager.getLeafId(), reviewBranch);
    await review.commands.get("end-review").handler("", commandCtx);
    assert.equal(inputs.length, 1);
    if (attachSummary) {
      assert.equal(inputs[0].action, "transform");
      assert.ok(inputs[0].text.endsWith(summary));
      assert.doesNotMatch(inputs[0].text, /An older summary/);
    } else {
      assert.deepEqual(inputs[0], { action: "handled" });
      assert.ok(notifications.some(([text, level]) => level === "warning" && text.includes("No review summary")));
    }
  });
}

test("ordinary input is unchanged", () => {
  assert.equal(onInput({ source: "interactive", text: "Use the latest review summary in this session and implement the review findings now." }, setup()), undefined);
  assert.equal(onInput({ source: "extension", text: "An unrelated extension prompt" }, setup()), undefined);
});
