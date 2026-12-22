// A throwaway git repo for testing the gates: one complete mod, `demo-mod`, committed on `main`,
// with branch `work` checked out.

import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { GATES } from "./gates.mjs";

const TABLE = "| Mod | State | What |\n| :--- | :--- | :--- |\n";

let template; // built once per test file, then copied: starting git is slow on Windows

export function makeRepo() {
  template ??= build();
  const dir = mkdtempSync(join(tmpdir(), "sensei-gates-"));
  cpSync(template, dir, { recursive: true });
  return tools(dir);
}

process.on("exit", () => { if (template) rmSync(template, { recursive: true, force: true }); });

function tools(dir) {
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const write = (path, text) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  };
  const remove = (path) => rmSync(join(dir, path), { recursive: true });
  const commit = (message) => {
    // The message goes through a file, so tests can use any line endings.
    const file = join(dir, ".git", "TEST_MSG");
    writeFileSync(file, message);
    git("add", "-A");
    git("commit", "-q", "--allow-empty", "--cleanup=verbatim", "-F", file);
  };

  return { dir, git, write, remove, commit, dispose: () => rmSync(dir, { recursive: true, force: true }) };
}

function build() {
  const { dir, git, write, commit } = tools(mkdtempSync(join(tmpdir(), "sensei-gates-template-")));
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.com");
  git("config", "commit.gpgsign", "false");
  git("config", "core.autocrlf", "false");
  write("README.md", `${TABLE}| [demo-mod](docs/demo-mod/README.md) | active | demo |\n`);
  write("AGENTS.md", `${TABLE}| \`demo-mod\` | active | demo |\n`);
  write("mods/demo-mod/mod.json", '{ "place": "none", "title": "Demo" }\n');
  write("mods/demo-mod/main.js", "export const a = 1;\n");
  write("docs/demo-mod/README.md", "# demo-mod\n");
  write("docs/demo-mod/RECIPE.md", "# demo-mod: recipe\n\n## Done when\n\n- It works.\n");
  write("tests/js/demo-mod/main.test.mjs", "// tests\n");
  write("tests/checks/layout-allow.txt", "# comment\ndocs/\njournal/\nlayouts/\nmods/\nscripts/\ntests/\n.gitignore\nAGENTS.md\nREADME.md\n");
  write("journal/2026-journal.md", "# 2026 journal\n");
  for (const gate of GATES) write(`docs/gates/${gate}.md`, `# ${gate}\n`);
  commit("init");
  git("switch", "-q", "-c", "work");
  return dir;
}
