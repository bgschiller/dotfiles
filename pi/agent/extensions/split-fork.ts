import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { existsSync, promises as fs } from "node:fs";
import * as path from "node:path";
import { randomUUID } from "node:crypto";

function shellQuote(value: string): string {
	if (value.length === 0) return "''";
	return `'${value.replace(/'/g, `'"'"'`)}'`;
}

function getPiInvocationParts(): string[] {
	const currentScript = process.argv[1];
	if (currentScript && existsSync(currentScript)) {
		return [process.execPath, currentScript];
	}

	const execName = path.basename(process.execPath).toLowerCase();
	const isGenericRuntime = /^(node|bun)(\.exe)?$/.test(execName);
	if (!isGenericRuntime) {
		return [process.execPath];
	}

	return ["pi"];
}

function buildPiCommand(sessionFile: string | undefined, prompt: string): string {
	const commandParts = [...getPiInvocationParts()];

	if (sessionFile) {
		commandParts.push("--session", sessionFile);
	}

	if (prompt.length > 0) {
		commandParts.push("--", prompt);
	}

	return commandParts.map(shellQuote).join(" ");
}

async function createForkedSession(ctx: ExtensionCommandContext): Promise<string | undefined> {
	const sessionFile = ctx.sessionManager.getSessionFile();
	if (!sessionFile) {
		return undefined;
	}

	const sessionDir = path.dirname(sessionFile);
	const branchEntries = ctx.sessionManager.getBranch();
	const currentHeader = ctx.sessionManager.getHeader();

	const timestamp = new Date().toISOString();
	const fileTimestamp = timestamp.replace(/[:.]/g, "-");
	const newSessionId = randomUUID();
	const newSessionFile = path.join(sessionDir, `${fileTimestamp}_${newSessionId}.jsonl`);

	const newHeader = {
		type: "session",
		version: currentHeader?.version ?? 3,
		id: newSessionId,
		timestamp,
		cwd: currentHeader?.cwd ?? ctx.cwd,
		parentSession: sessionFile,
	};

	const lines = [JSON.stringify(newHeader), ...branchEntries.map((entry) => JSON.stringify(entry))].join("\n") + "\n";

	await fs.mkdir(sessionDir, { recursive: true });
	await fs.writeFile(newSessionFile, lines, "utf8");

	return newSessionFile;
}

export default function (pi: ExtensionAPI): void {
	pi.registerCommand("split-fork", {
		description: "Fork this session into a right-hand tmux or Rex split. Usage: /split-fork [optional prompt]",
		handler: async (args, ctx) => {
			const rexBlock = process.env.TMUX ? undefined : process.env.REX_BLOCK;
			const terminal = rexBlock ? "rex" : process.env.TMUX ? "tmux" : undefined;
			if (!terminal) {
				ctx.ui.notify("/split-fork requires running inside tmux or Rex.", "warning");
				return;
			}

			const wasBusy = !ctx.isIdle();
			const prompt = args.trim();
			const forkedSessionFile = await createForkedSession(ctx);
			// Pane servers may not inherit Pi's environment. Scope it to the child,
			// so the tmux fallback shell does not inherit agent markers.
			const envAssignments = Object.entries(process.env).flatMap(([key, value]) =>
				key.startsWith("PI_") && value !== undefined ? [shellQuote(`${key}=${value}`)] : [],
			);
			const piCommand = `env ${envAssignments.join(" ")} ${buildPiCommand(forkedSessionFile, prompt)}`;
			const shell = shellQuote(process.env.SHELL || "/bin/sh");
			const result = rexBlock
				? await pi.exec("rex", ["run", "-b", rexBlock, "--split=right", "-c", ctx.cwd,
					"--keep-open", "--shell=none", "--", "/bin/sh", "-c", `exec ${piCommand}`])
				: await pi.exec("tmux", ["split-window", "-h", "-c", ctx.cwd, "/bin/sh", "-c",
					`${piCommand}; echo; echo '[split-fork pane exited]'; exec ${shell}`]);

			if (result.code !== 0) {
				const reason = result.stderr?.trim() || result.stdout?.trim() || `unknown ${terminal} error`;
				ctx.ui.notify(`Failed to launch ${terminal} split: ${reason}`, "error");
				if (forkedSessionFile) {
					ctx.ui.notify(`Forked session was created: ${forkedSessionFile}`, "info");
				}
				return;
			}

			if (forkedSessionFile) {
				const fileName = path.basename(forkedSessionFile);
				const suffix = prompt ? " and sent prompt" : "";
				ctx.ui.notify(`Forked to ${fileName} in a new ${terminal} split${suffix}.`, "info");
				if (wasBusy) {
					ctx.ui.notify("Forked from current committed state (in-flight turn continues in original session).", "info");
				}
			} else {
				ctx.ui.notify(`Opened a new ${terminal} split (no persisted session to fork).`, "warning");
			}
		},
	});
}
