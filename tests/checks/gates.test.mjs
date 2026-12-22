import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { makeRepo } from "./fixture.mjs";
import { runGates } from "./gates.mjs";

let repo;
beforeEach(() => { repo = makeRepo(); });
afterEach(() => repo.dispose());

const run = (options = {}) => runGates({ dir: repo.dir, base: "main", ...options });
// The gates that failed, in order, without repeats.
const failed = (options) => [...new Set(run(options).map((p) => /^\[([\w-]+)\]/.exec(p)[1]))];

const editCode = () => repo.write("mods/demo-mod/main.js", "export const a = 2;\n");
const editDocs = () => repo.write("docs/demo-mod/RECIPE.md", "# demo-mod: recipe\n\n## Done when\n\n- It is 2.\n");
const editTests = () => repo.write("tests/js/demo-mod/main.test.mjs", "// tests of 2\n");
const editJournal = () => repo.write("journal/2026-journal.md", "# 2026 journal\n\nEntry.\n");

test("a complete repo with no changes passes", () => {
  assert.deepEqual(run(), []);
});

test("mod code alone fails docs, tests and journal; with all three it passes", () => {
  editCode();
  repo.commit("change");
  assert.deepEqual(failed(), ["docs-follow-code", "tests-follow-code", "journal"]);
  editDocs(); editTests(); editJournal();
  repo.commit("the rest");
  assert.deepEqual(run(), []);
});

test("uncommitted and untracked changes count, on both sides", () => {
  repo.write("mods/demo-mod/extra.js", "export const b = 1;\n");
  assert.deepEqual(failed(), ["docs-follow-code", "tests-follow-code", "journal"]);
  editDocs(); editJournal();
  repo.write("tests/js/demo-mod/extra.test.mjs", "// tests\n");
  assert.deepEqual(run(), []);
});

test("an image or mod.json needs docs, not tests; license files need neither", () => {
  repo.write("mods/demo-mod/icon.svg", "<svg/>\n");
  assert.deepEqual(failed(), ["docs-follow-code", "journal"]);
  repo.remove("mods/demo-mod/icon.svg");
  repo.write("mods/demo-mod/NOTICE", "notice\n");
  repo.write("mods/demo-mod/LICENSE-APACHE", "license\n");
  assert.deepEqual(run(), []);
});

test("a shell script without an extension is code", () => {
  repo.write("mods/demo-mod/fetch-icon", "#!/bin/sh\n");
  assert.ok(failed().includes("tests-follow-code"));
});

test("deleting a test or a doc doesn't satisfy the gate", () => {
  repo.write("tests/js/demo-mod/old.test.mjs", "// old\n");
  repo.write("docs/demo-mod/OLD.md", "# old\n");
  repo.git("add", "-A"); repo.git("commit", "-qm", "more"); repo.git("branch", "-f", "main");
  editCode(); editJournal();
  repo.remove("tests/js/demo-mod/old.test.mjs");
  repo.remove("docs/demo-mod/OLD.md");
  assert.deepEqual(failed(), ["docs-follow-code", "tests-follow-code"]);
});

test("another mod's docs and tests don't count", () => {
  editCode(); editJournal();
  repo.write("docs/demo-mod-two/README.md", "# two\n");
  repo.write("tests/js/demo-mod-two/a.test.mjs", "// two\n");
  assert.deepEqual(failed(), ["docs-follow-code", "tests-follow-code"]);
});

test("layouts and scripts need a journal entry; docs alone don't", () => {
  editDocs();
  assert.deepEqual(run(), []);
  repo.write("scripts/x.sh", "#!/bin/sh\n");
  assert.deepEqual(failed(), ["journal"]);
});

test("deleting a whole mod asks for a journal entry only", () => {
  for (const path of ["mods/demo-mod", "docs/demo-mod", "tests/js/demo-mod"]) repo.remove(path);
  assert.deepEqual(failed(), ["journal"]);
});

test("file names with spaces and non-ASCII letters are matched", () => {
  repo.write("mods/demo-mod/my \u00e9 file.js", "export const c = 1;\n");
  assert.ok(failed().includes("tests-follow-code"));
});

test("a branch behind main isn't blamed for main's changes", () => {
  repo.git("switch", "-q", "main");
  editCode();
  repo.commit("someone else's change");
  repo.git("switch", "-q", "work");
  assert.deepEqual(run(), []);
});
