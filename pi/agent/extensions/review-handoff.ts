import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// mitsupi queues this prompt after navigating back and clearing its review state.
const fixPrompt = "Use the latest review summary in this session and implement the review findings now.";

export default function (pi: ExtensionAPI) {
  pi.on("input", (event, ctx) => {
    if (event.source !== "extension" || event.text.split("\n", 1)[0] !== fixPrompt) return;

    const [summary, state] = ctx.sessionManager.getBranch().slice(-2);
    const review = ctx.sessionManager.getEntries().findLast(entry =>
      entry.type === "custom" && entry.customType === "review-session" && entry.id !== state?.id,
    );
    if (
      state?.type !== "custom" || state.customType !== "review-session" || state.data?.active !== false ||
      summary?.type !== "branch_summary" || !summary.summary.trim() ||
      review?.type !== "custom" || review.data?.active !== true || review.data.originId !== summary.parentId
    ) {
      ctx.ui.notify("No review summary was attached to this return. Reopen the review branch to recover the findings.", "warning");
      return { action: "handled" };
    }

    return {
      action: "transform",
      text: `${event.text}\n\nVerify the review scope against the current tree before editing. Use the review handoff below.\n\n${summary.summary}`,
    };
  });
}
