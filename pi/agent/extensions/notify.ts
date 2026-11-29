import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/**
 * Desktop notification via OSC 777 (Ghostty, iTerm2, WezTerm, rxvt-unicode).
 *
 * tmux swallows unknown OSC sequences, so when running inside tmux we wrap the
 * OSC 777 sequence in tmux's DCS passthrough (`ESC P tmux; <payload> ESC \`)
 * so tmux forwards it to the outer terminal. Requires `allow-passthrough all`
 * in tmux (already set in this dotfiles repo).
 */

const MAX_BODY = 200;

const isTextPart = (part: unknown): part is { type: "text"; text: string } =>
  Boolean(part && typeof part === "object" && "type" in part && part.type === "text" && "text" in part);

function lastAssistantText(messages: Array<{ role?: string; content?: unknown }>): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (message?.role !== "assistant") continue;
    const content = message.content;
    if (typeof content === "string") {
      const text = content.trim();
      if (text) return text;
    } else if (Array.isArray(content)) {
      const text = content.filter(isTextPart).map((part) => part.text).join("\n").trim();
      if (text) return text;
    }
  }
  return "";
}

function plainText(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>]+/g, "")
    .replace(/[\x00-\x1f\x7f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function emit(title: string, body: string): void {
  const osc = `\x1b]777;notify;${title};${body}\x07`;
  const payload = process.env.TMUX
    ? `\x1bPtmux;${osc.replace(/\x1b/g, "\x1b\x1b")}\x1b\\`
    : osc;
  process.stdout.write(payload);
}

export default function (pi: ExtensionAPI) {
  let lastText = "";
  pi.on("agent_end", async (event) => {
    lastText = lastAssistantText(event.messages ?? []);
  });
  pi.on("agent_settled", async () => {
    const text = plainText(lastText);
    const body = text.length > MAX_BODY ? `${text.slice(0, MAX_BODY - 1)}…` : text;
    emit("Pi", body || "Ready for input");
    lastText = "";
  });
}
