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
const editTests = () => repo.write("tests/js/demo-mod/main.test.mjs", "// tests of 2\n");
const editJournal = () => repo.write("journal/2026-journal.md", "# 2026 journal\n\nEntry.\n");

test("waivers with a reason pass", () => {
  editCode();
  repo.commit("refactor\n\nDocs-not-needed: demo-mod - renamed a local\nTests-not-needed: demo-mod - same\nJournal-not-needed: tiny refactor\n");
  assert.deepEqual(run(), []);
});

test("a waiver with CRLF line endings is read", () => {
  editCode(); editJournal();
  repo.commit("refactor\r\n\r\nDocs-not-needed: demo-mod - renamed a local\r\nTests-not-needed: demo-mod - same\r\n");
  assert.deepEqual(run(), []);
});

test("a waiver without a reason, with the placeholder, or for an unknown mod fails", () => {
  editCode(); editTests(); editJournal();
  for (const line of ["Docs-not-needed: demo-mod", "Docs-not-needed: demo-mod - ", "Docs-not-needed: demo-mod - <reason>", "Docs-not-needed: nope - because"]) {
    repo.commit(`change\n\n${line}\n`);
    const problems = run();
    assert.ok(problems.some((p) => p.includes("waiver")), `${line} is reported`);
    assert.ok(problems.some((p) => p.startsWith("[docs-follow-code] mods/demo-mod")), `${line} waives nothing`);
    repo.git("reset", "-q", "--soft", "main");
  }
});

test("an empty journal waiver fails", () => {
  repo.write("layouts/Demo.json", "{}\n");
  repo.commit("layout\n\nJournal-not-needed:\n");
  assert.deepEqual(failed(), ["journal"]);
});

test("the message shows the waiver line to use", () => {
  editCode();
  assert.ok(run().some((p) => p.includes("Docs-not-needed: demo-mod - <reason>")));
});
