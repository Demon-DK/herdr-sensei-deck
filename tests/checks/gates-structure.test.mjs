import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { makeRepo } from "./fixture.mjs";
import { rowMod } from "./lib.mjs";
import { GATES, findBase, runGates } from "./gates.mjs";

let repo;
beforeEach(() => { repo = makeRepo(); });
afterEach(() => repo.dispose());

const run = (options = {}) => runGates({ dir: repo.dir, base: "main", ...options });
// The gates that failed, in order, without repeats.
const failed = (options) => [...new Set(run(options).map((p) => /^\[([\w-]+)\]/.exec(p)[1]))];

const editCode = () => repo.write("mods/demo-mod/main.js", "export const a = 2;\n");

test("a new mod without docs, tests, table rows or a notice fails mod-structure", () => {
  repo.write("mods/new-mod/mod.json", '{ "place": "none", "title": "New", "cloned_from": { "name": "x" } }\n');
  const problems = run({ structureOnly: true });
  for (const part of ["docs/new-mod/README.md", "docs/new-mod/RECIPE.md", "tests/js/new-mod/", "README.md: no row", "AGENTS.md: no row", "NOTICE"]) {
    assert.ok(problems.some((p) => p.startsWith("[mod-structure]") && p.includes(part)), part);
  }
});

test("a RECIPE without Done when fails", () => {
  repo.write("docs/demo-mod/RECIPE.md", "# demo-mod: recipe\n\nDone when it works.\n");
  assert.deepEqual(failed(), ["mod-structure"]);
});

test("a planned mod, a folder without mod.json, is left alone", () => {
  repo.write("mods/planned/README.md", "# planned\n");
  assert.deepEqual(run(), []);
});

test("every gate has a page", () => {
  repo.remove(`docs/gates/${GATES[0]}.md`);
  assert.deepEqual(failed(), ["gate-pages"]);
});

test("structureOnly skips the gates that need a diff", () => {
  editCode();
  assert.deepEqual(run({ structureOnly: true }), []);
});

test("findBase: a PR's base must exist in CI; a push checks structure only", () => {
  assert.throws(() => findBase(repo.dir, { CI: "true", GITHUB_BASE_REF: "main" }), /origin\/main/);
  assert.deepEqual(findBase(repo.dir, { CI: "true" }), { base: null, structureOnly: true });
  repo.git("update-ref", "refs/remotes/origin/main", "main");
  assert.deepEqual(findBase(repo.dir, { CI: "true", GITHUB_BASE_REF: "main" }), { base: "origin/main", structureOnly: false });
});

test("findBase: locally origin/main, else main", () => {
  assert.equal(findBase(repo.dir, {}).base, "main");
  repo.git("update-ref", "refs/remotes/origin/main", "main");
  assert.equal(findBase(repo.dir, {}).base, "origin/main");
});

test("a new tool's cache at the top is reported once, until it's ignored", () => {
  repo.write(".newtool_cache/a", "1\n");
  repo.write(".newtool_cache/b", "2\n");
  const problems = run({ structureOnly: true });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^\[repo-layout\] \.newtool_cache\//);
  repo.write(".gitignore", ".newtool_cache/\n");
  assert.deepEqual(run({ structureOnly: true }), []);
});

test("an unknown file at the top fails, committed or not; listing it passes", () => {
  repo.write("notes.txt", "x\n");
  repo.commit("notes");
  assert.match(run().join("\n"), /\[repo-layout\] notes\.txt/);
  repo.write("tests/checks/layout-allow.txt", "docs/\r\njournal/\r\nmods/\r\ntests/\r\nAGENTS.md\r\nREADME.md\r\nnotes.txt\r\n");
  assert.deepEqual(run(), []);
});

test("a dot folder inside a listed folder fails", () => {
  repo.write("mods/demo-mod/.cache_x/deep/a", "1\n");
  assert.match(run({ structureOnly: true }).join("\n"), /\[repo-layout\] mods\/demo-mod\/\.cache_x\/ /);
});

test("a file over 1 MB fails", () => {
  repo.write("docs/demo-mod/big.png", "x".repeat(1024 * 1024 + 1));
  assert.match(run({ structureOnly: true }).join("\n"), /big\.png is larger/);
});

test("rowMod: reads the mod's id from a table row, linked, in code or plain", () => {
  assert.equal(rowMod("| [agents-spaces](docs/agents-spaces/README.md) | active | x |"), "agents-spaces");
  assert.equal(rowMod("| `agents-usage` | planned | x |"), "agents-usage");
  assert.equal(rowMod("| agents-usage | planned | x |"), "agents-usage");
  for (const line of ["| :--- | :--- |", "agents-usage", ""]) assert.equal(rowMod(line), null, line);
});

test("a row for a mod with a longer name doesn't count", () => {
  repo.write("AGENTS.md", "| Mod |\n| :--- |\n| `demo-mod-two` | active | x |\n");
  assert.deepEqual(failed({ structureOnly: true }), ["mod-structure"]);
});
