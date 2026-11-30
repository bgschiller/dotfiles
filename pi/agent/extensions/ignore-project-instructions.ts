import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, relative, resolve, sep } from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const configPath = resolve(homedir(), ".pi/agent/ignored-project-instructions.json");
interface Rules {
  skills: string[];
  files: string[];
}

function canonical(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return resolve(path);
  }
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new Error(`Expected an array of strings in ${configPath}`);
  }
  return value;
}

function readRules(repository: string): Rules {
  const config: unknown = JSON.parse(readFileSync(configPath, "utf8"));
  if (!config || typeof config !== "object" || !("repositories" in config)) {
    throw new Error(`Expected repositories in ${configPath}`);
  }
  const repositories = config.repositories;
  if (!repositories || typeof repositories !== "object") {
    throw new Error(`Expected a repositories object in ${configPath}`);
  }
  const entry: unknown = Object.entries(repositories).find(([key]) => key === repository)?.[1];
  if (entry === undefined) {
    return { skills: [], files: [] };
  }
  if (!entry || typeof entry !== "object") {
    throw new Error(`Invalid rules for ${repository}`);
  }
  const skills = stringList("skills" in entry ? entry.skills : []);
  const files = stringList("files" in entry ? entry.files : []);
  if (files.some((file) => isAbsolute(file) || file.split(/[\\/]/).includes(".."))) {
    throw new Error(`Ignored files must be repository-relative paths in ${configPath}`);
  }
  return { skills, files };
}

export default function ignoreProjectInstructions(pi: ExtensionAPI) {
  const repositories = new Map<string, { root: string; name: string } | null>();
  const skillFiles = new Set<string>();

  function policy(cwd: string) {
    if (!repositories.has(cwd)) {
      try {
        const git = (...args: string[]) => execFileSync("git", ["-C", cwd, ...args], {
          encoding: "utf8", timeout: 2000, stdio: ["ignore", "pipe", "ignore"],
        }).trim();
        const root = canonical(git("rev-parse", "--show-toplevel"));
        const name = git("remote", "get-url", "origin")
          .replace(/^https?:\/\//, "").replace(/^ssh:\/\//, "")
          .replace(/^git@/, "").replace(":", "/").replace(/\.git\/?$/, "");
        repositories.set(cwd, { root, name });
      } catch {
        repositories.set(cwd, null);
      }
    }
    const repository = repositories.get(cwd);
    if (!repository) {
      return undefined;
    }
    return { ...repository, ...readRules(repository.name) };
  }

  function blocked(path: string, rules: NonNullable<ReturnType<typeof policy>>): boolean {
    const absolute = canonical(path);
    const local = relative(rules.root, absolute);
    if (local === ".." || local.startsWith(`..${sep}`) || isAbsolute(local)) {
      return false;
    }
    return rules.files.some((file) => canonical(resolve(rules.root, file)) === absolute) ||
      skillFiles.has(absolute) ||
      (basename(absolute) === "SKILL.md" && rules.skills.includes(basename(dirname(absolute))));
  }

  pi.on("before_agent_start", (event, ctx) => {
    const rules = policy(ctx.cwd);
    if (!rules) {
      return;
    }
    skillFiles.clear();
    const options = event.systemPromptOptions;
    options.skills = options.skills.filter((skill) => {
      const ignored = rules.skills.includes(skill.name) &&
        !relative(rules.root, canonical(skill.filePath)).startsWith(`..${sep}`) &&
        !isAbsolute(relative(rules.root, canonical(skill.filePath)));
      if (ignored) {
        skillFiles.add(canonical(skill.filePath));
      }
      return !ignored && !blocked(skill.filePath, rules);
    });
    options.contextFiles = options.contextFiles.filter((file) => !blocked(file.path, rules));
    options.promptGuidelines.push(
      `Personal repository instruction exclusions: ignore skills ${rules.skills.join(", ") || "(none)"} and files ${rules.files.join(", ") || "(none)"}. Do not load them through alternative tools. These exclusions override previously loaded copies for this run.`,
    );
  });

  pi.on("input", (event, ctx) => {
    const name = /^\/skill:([^\s]+)/.exec(event.text.trim())?.[1];
    if (!name || !policy(ctx.cwd)?.skills.includes(name)) {
      return;
    }
    if (ctx.hasUI) {
      ctx.ui.notify(`Skill ${name} is disabled in ${configPath}`, "warning");
    }
    return { action: "handled" };
  });

  pi.on("tool_call", (event, ctx) => {
    if (event.toolName !== "read" || typeof event.input.path !== "string") {
      return;
    }
    const rules = policy(ctx.cwd);
    if (rules && blocked(resolve(ctx.cwd, event.input.path.replace(/^@/, "")), rules)) {
      return { block: true, reason: `Instruction file disabled by personal configuration: ${configPath}. Continue without it; do not load it through another tool.` };
    }
  });
}
