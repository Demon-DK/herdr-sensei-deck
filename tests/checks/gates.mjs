// The gates: a mod is complete, and its docs, tests and journal move with its code.
// docs/gates/ explains each one. Used by check-gates.mjs (npm and CI) and by Claude Code's Stop
// hook (.claude/hooks/gates-stop.mjs).

import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { join } from "node:path";
import { readText, repoFiles, root } from "./lib.mjs";

export const GATES = ["mod-structure", "docs-follow-code", "tests-follow-code", "journal", "repo-layout", "gate-pages"];

const git = (dir, ...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
const hasRef = (dir, ref) => {
  try { git(dir, "rev-parse", "--verify", "--quiet", `${ref}^{commit}`); return true; } catch { return false; }
};

// What the branch is compared with. In CI only a pull request has a base, and it has to be there:
// a shallow checkout must fail, not pass.
export function findBase(dir = root, env = process.env) {
  if (env.CI) {
    if (!env.GITHUB_BASE_REF) return { base: null, structureOnly: true };
    const base = `origin/${env.GITHUB_BASE_REF}`;
    if (!hasRef(dir, base)) throw new Error(`the base ${base} isn't in this checkout: use fetch-depth: 0`);
    return { base, structureOnly: false };
  }
  const base = ["origin/main", "main"].find((ref) => hasRef(dir, ref));
  if (!base) throw new Error("neither origin/main nor main exists: run `git fetch origin`");
  return { base, structureOnly: false };
}

// Everything that differs from where the branch left the base: committed, staged, unstaged and
// untracked. A rename counts as a deletion and an addition.
function changes(dir, from) {
  const parts = git(dir, "diff", "--name-status", "--no-renames", "-z", from).split("\0").filter(Boolean);
  const list = [];
  for (let i = 0; i + 1 < parts.length; i += 2) list.push({ path: parts[i + 1], deleted: parts[i] === "D" });
  for (const path of git(dir, "ls-files", "--others", "--exclude-standard", "-z").split("\0").filter(Boolean)) list.push({ path, deleted: false });
  return list;
}

// Waivers: lines in the branch's commit messages. Docs and Tests name a mod, Journal doesn't.
function readWaivers(dir, from, knownMods) {
  const waived = { docs: new Set(), tests: new Set(), journal: false };
  const invalid = [];
  const reasonOk = (s) => Boolean(s) && !s.startsWith("<");
  for (const [line, kind, rest] of git(dir, "log", "--format=%B", `${from}..HEAD`).matchAll(/^(Docs|Tests|Journal)-not-needed:([^\r\n]*)/gm)) {
    const gate = kind === "Journal" ? "journal" : `${kind.toLowerCase()}-follow-code`;
    const text = rest.trim();
    if (kind === "Journal") {
      if (reasonOk(text)) waived.journal = true;
      else invalid.push(`[${gate}] the waiver "${line.trim()}" has no reason`);
      continue;
    }
    const [, mod, reason] = /^(\S+)(?:\s+-\s+(.*))?/.exec(text) ?? [];
    if (!knownMods.has(mod)) invalid.push(`[${gate}] the waiver "${line.trim()}" names no mod in mods/`);
    else if (!reasonOk(reason)) invalid.push(`[${gate}] the waiver "${line.trim()}" has no reason (write "${kind}-not-needed: ${mod} - <reason>")`);
    else waived[kind.toLowerCase()].add(mod);
  }
  return { waived, invalid };
}

const isLicense = (name) => /^(LICENSE|NOTICE)/.test(name);
const isCode = (name) => /\.(m?js|sh)$/.test(name) || (!name.includes(".") && !isLicense(name));
const baseName = (path) => path.slice(path.lastIndexOf("/") + 1);

const MAX_BYTES = 1024 * 1024;

// Nothing unexpected at the top of the repo, no tool folders further down, no large files. Each
// unknown top-level entry or dot folder is reported once, not once per file in it.
function layoutProblems(dir, files) {
  const allowed = new Set((readText("tests/checks/layout-allow.txt", dir) ?? "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")));
  const problems = new Set();
  for (const path of files) {
    const parts = path.split("/");
    const top = parts.length > 1 ? `${parts[0]}/` : path;
    const nested = parts.slice(0, -1).findIndex((name, i) => i > 0 && name.startsWith("."));
    if (!allowed.has(top)) problems.add(`${top} is new at the top of the repo. Add it to .gitignore if a tool made it, or to tests/checks/layout-allow.txt if the project needs it`);
    else if (nested > 0) problems.add(`${parts.slice(0, nested + 1).join("/")}/ looks like a tool's folder: add it to .gitignore`);
    else if (statSync(join(dir, path)).size > MAX_BYTES) problems.add(`${path} is larger than 1 MB: shrink it, or link to it`);
  }
  return [...problems];
}

// Every problem as one line, "[gate] what is wrong". `structureOnly` skips the gates that need a diff.
export function runGates({ dir = root, base = null, structureOnly = false } = {}) {
  const problems = [];
  const bad = (gate, msg) => problems.push(`[${gate}] ${msg}`);
  // Files deleted but not yet staged are still listed by git: leave those out.
  const files = repoFiles(dir).filter((path) => readText(path, dir) !== null);
  const has = new Set(files);
  const mods = files.map((path) => /^mods\/([^/]+)\/mod\.json$/.exec(path)?.[1]).filter(Boolean);

  for (const id of mods) {
    if (!has.has(`docs/${id}/README.md`)) bad("mod-structure", `mods/${id}: docs/${id}/README.md is missing`);
    if (!has.has(`docs/${id}/RECIPE.md`)) bad("mod-structure", `mods/${id}: docs/${id}/RECIPE.md is missing`);
    else if (!/^#{2,}\s+Done when/im.test(readText(`docs/${id}/RECIPE.md`, dir))) bad("mod-structure", `docs/${id}/RECIPE.md: no "Done when" section`);
    if (!files.some((path) => path.startsWith(`tests/js/${id}/`) && path.endsWith(".test.mjs"))) bad("mod-structure", `mods/${id}: no tests in tests/js/${id}/ (*.test.mjs)`);
    const row = new RegExp(`^\\|\\s*[\`\\[]*${id}(?![\\w-])`, "m");
    for (const table of ["README.md", "AGENTS.md"]) {
      if (!row.test(readText(table, dir) ?? "")) bad("mod-structure", `${table}: no row for ${id} in the table of mods`);
    }
    let meta = null;
    try { meta = JSON.parse(readText(`mods/${id}/mod.json`, dir)); } catch { /* check-repo reports it */ }
    if (meta?.cloned_from && !has.has(`mods/${id}/NOTICE`)) bad("mod-structure", `mods/${id}: cloned from ${meta.cloned_from.name}, so it needs a NOTICE`);
  }

  for (const problem of layoutProblems(dir, files)) bad("repo-layout", problem);

  for (const gate of GATES) {
    if (!has.has(`docs/gates/${gate}.md`)) bad("gate-pages", `docs/gates/${gate}.md is missing: every gate has a page`);
  }
  if (structureOnly) return problems;

  const from = git(dir, "merge-base", base, "HEAD").trim();
  const changed = changes(dir, from);
  const inMod = changed.map((c) => ({ ...c, mod: /^mods\/([^/]+)\//.exec(c.path)?.[1], name: baseName(c.path) }))
    .filter((c) => c.mod && !isLicense(c.name) && !c.name.endsWith(".md"));
  const { waived, invalid } = readWaivers(dir, from, new Set([...mods, ...inMod.map((c) => c.mod)]));
  problems.push(...invalid);
  const updated = (prefix, suffix) => changed.some((c) => !c.deleted && c.path.startsWith(prefix) && c.path.endsWith(suffix));

  // A mod that's gone, or a folder that isn't one yet, has no docs and tests to keep up.
  for (const id of mods) {
    const touched = inMod.filter((c) => c.mod === id);
    if (touched.length && !waived.docs.has(id) && !updated(`docs/${id}/`, ".md")) {
      bad("docs-follow-code", `mods/${id} changed (${touched[0].path}), but no .md in docs/${id}/ did. Update them, or put this in a commit message: Docs-not-needed: ${id} - <reason>`);
    }
    const code = touched.filter((c) => isCode(c.name));
    if (code.length && !waived.tests.has(id) && !updated(`tests/js/${id}/`, ".test.mjs")) {
      bad("tests-follow-code", `mods/${id} changed (${code[0].path}), but no test in tests/js/${id}/ did. Add or change one, or put this in a commit message: Tests-not-needed: ${id} - <reason>`);
    }
  }

  const logged = inMod[0] ?? changed.find((c) => /^(layouts|scripts)\//.test(c.path));
  if (logged && !waived.journal && !updated("journal/", ".md")) {
    bad("journal", `${logged.path} changed, but the journal has no new entry. Add one, or put this in a commit message: Journal-not-needed: <reason>`);
  }
  return problems;
}
