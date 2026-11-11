#!/usr/bin/env node
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "fs";
import { dirname, join, relative, resolve, sep } from "path";
import { fileURLToPath } from "url";

const payloadDir = dirname(fileURLToPath(import.meta.url));

function existsFile(filePath) {
  return existsSync(filePath) && statSync(filePath).isFile();
}

function isInsideNodeModules(dir) {
  const parts = resolve(dir).split(sep);
  return parts.includes("node_modules");
}

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function kitVersion() {
  const versionFile = join(payloadDir, "VERSION");
  if (existsFile(versionFile)) {
    return readFileSync(versionFile, "utf8").trim();
  }
  let dir = payloadDir;
  for (let i = 0; i < 5; i += 1) {
    const pkgPath = join(dir, "package.json");
    if (existsFile(pkgPath)) {
      return readJson(pkgPath).version ?? "unknown";
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return "unknown";
}

function findProjectRoot(startDir) {
  let dir = resolve(startDir);
  while (true) {
    const pkgPath = join(dir, "package.json");
    if (existsFile(pkgPath) && !isInsideNodeModules(dir)) {
      return dir;
    }
    const parent = dirname(dir);
    if (parent === dir) {
      throw new Error(
        "Could not find the app package.json. Run setup from your application root."
      );
    }
    dir = parent;
  }
}

const skillName = "alabuga-ui-kit";
const targets = {
  codex: { skill: `.agents/skills/${skillName}` },
  cursor: {
    skill: `.cursor/skills/${skillName}`,
    extras: [
      ["rules/alabuga-ui-kit.mdc", ".cursor/rules/alabuga-ui-kit.mdc"],
      ["commands/review-kit.md", ".cursor/commands/review-kit.md"],
    ],
  },
  generic: { skill: `docs/${skillName}` },
};

function validateDestination(projectRoot, destination) {
  const rel = relative(projectRoot, destination);
  if (!rel || rel === ".." || rel.startsWith(`..${sep}`)) {
    throw new Error(`Destination must be inside the app: ${destination}`);
  }
  // Do not follow a junction/symlink into another project during replacement.
  let current = projectRoot;
  for (const part of rel.split(sep)) {
    current = join(current, part);
    try {
      if (lstatSync(current).isSymbolicLink()) {
        throw new Error(`Refusing to replace a linked destination: ${current}`);
      }
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

function setup(agent) {
  const projectRoot = findProjectRoot(process.cwd());
  const version = kitVersion();
  const agents = agent === "all" ? Object.keys(targets) : [agent];
  const copies = agents.flatMap((name) => [
    [`skills/${skillName}`, targets[name].skill],
    ...(targets[name].extras ?? []),
  ]);

  // Validate the whole request before replacing any installed instructions.
  for (const [source, destination] of copies) {
    const from = join(payloadDir, source);
    if (!existsSync(from)) throw new Error(`Missing AI payload: ${from}`);
    if (
      source === `skills/${skillName}` &&
      !existsFile(join(from, "SKILL.md"))
    ) {
      throw new Error(`Missing skill entrypoint: ${join(from, "SKILL.md")}`);
    }
    validateDestination(projectRoot, join(projectRoot, destination));
  }
  for (const [source, destination] of copies) {
    const to = join(projectRoot, destination);
    rmSync(to, { recursive: true, force: true });
    mkdirSync(dirname(to), { recursive: true });
    cpSync(join(payloadDir, source), to, { recursive: true });
    console.log(`  ${destination}`);
  }
  for (const name of agents) {
    writeFileSync(
      join(projectRoot, targets[name].skill, "KIT_VERSION"),
      `${version}\n`
    );
  }
  console.log(
    `Alabuga UI kit instructions installed for v${version} (${agent}).`
  );
  console.log(
    "Commit the installed instruction folders to share them with your team."
  );
  console.log(
    `After updating the kit, run: alabuga-ui-kit setup --agent ${agent}`
  );
  if (agents.includes("codex")) {
    console.log(
      "Codex: use $alabuga-ui-kit in the app project. Restart Codex if the skill does not appear."
    );
  }
  if (agents.includes("cursor")) {
    console.log(
      "Cursor: ask to use the alabuga-ui-kit skill; /review-kit reviews usage."
    );
  }
  if (agents.includes("generic")) {
    console.log(
      "Other agents: ask them to read docs/alabuga-ui-kit/SKILL.md and follow its references."
    );
  }
  console.log(
    "Only kit-owned instruction paths are replaced. Existing AGENTS.md and other project instructions are not edited."
  );
}

function printHelp() {
  console.log(`alabuga-ui-kit setup --agent <codex|cursor|generic|all>

Commands:
  setup --agent codex     Install the skill into .agents/skills/
  setup --agent cursor    Install the skill, rule, and /review-kit into .cursor/
  setup --agent generic   Install Markdown instructions into docs/alabuga-ui-kit/
  setup --agent all       Install all of the above for a mixed-agent team
  setup-codex             Alias for setup --agent codex
  setup-cursor            Backward-compatible alias for setup --agent cursor
  setup-docs              Alias for setup --agent generic

Run from your application root after installing the kit package.
No arguments prints help. Setup does not install dependencies or start the app.
`);
}

const args = process.argv.slice(2);
const command = args[0];

if (!command || ["-h", "--help", "help"].includes(command)) {
  printHelp();
  process.exit(0);
}

try {
  const aliases = {
    "setup-codex": "codex",
    "setup-cursor": "cursor",
    "setup-docs": "generic",
  };
  const agent =
    command === "setup" && args.length === 3 && args[1] === "--agent"
      ? args[2]
      : args.length === 1 && Object.hasOwn(aliases, command)
        ? aliases[command]
        : undefined;
  if (!agent || (agent !== "all" && !Object.hasOwn(targets, agent))) {
    printHelp();
    throw new Error("Choose an agent: setup --agent codex|cursor|generic|all");
  }
  setup(agent);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
