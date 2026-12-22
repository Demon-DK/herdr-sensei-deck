import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createMod } from "../../scripts/dev/new-mod.mjs";
import { makeRepo } from "./fixture.mjs";
import { runGates } from "./gates.mjs";
import { readText } from "./lib.mjs";

let repo;
beforeEach(() => { repo = makeRepo(); repo.write("tests/herdr-builtin-mods.txt", "# built in\nsheet-side\n"); repo.commit("builtin"); });
afterEach(() => repo.dispose());

const create = (id, title = "New one") => createMod({ dir: repo.dir, id, title });

test("a new mod passes every gate but the journal, which is for the author", () => {
  const written = create("new-mod");
  assert.ok(written.includes("mods/new-mod/main.js"));
  for (const path of written) assert.ok(existsSync(join(repo.dir, path)), path);
  const problems = runGates({ dir: repo.dir, base: "main" });
  assert.equal(problems.length, 1, problems.join("\n"));
  assert.match(problems[0], /^\[journal\]/);
  assert.equal(JSON.parse(readText("mods/new-mod/mod.json", repo.dir)).title, "New one");
});

test("the new rows go under the table's last row", () => {
  create("new-mod");
  assert.match(readText("AGENTS.md", repo.dir), /\| `demo-mod` \|.*\n\| `new-mod` \| in development \| New one \|\n/);
  assert.match(readText("README.md", repo.dir), /\| \[demo-mod\].*\n\| \[new-mod\]\(docs\/new-mod\/README\.md\) \| in development \| New one \|\n/);
});

test("a planned mod is taken over: its placeholder goes, and its rows are replaced", () => {
  repo.write("mods/planned/README.md", "# planned\n");
  repo.write("README.md", readText("README.md", repo.dir) + "| planned | planned | not started |\n");
  repo.write("AGENTS.md", readText("AGENTS.md", repo.dir) + "| `planned` | planned | not started |\n");
  create("planned", "Planned one");
  assert.ok(!existsSync(join(repo.dir, "mods/planned/README.md")));
  for (const table of ["README.md", "AGENTS.md"]) {
    assert.ok(!readText(table, repo.dir).includes("not started"), table);
    assert.equal(readText(table, repo.dir).match(/Planned one/g).length, 1, table);
  }
});

test("a title with quotes is safe in every file", () => {
  create("new-mod", 'The "best" one');
  assert.equal(JSON.parse(readText("mods/new-mod/mod.json", repo.dir)).title, 'The "best" one');
  assert.ok(readText("mods/new-mod/main.js", repo.dir).includes('export const TITLE = "The \\"best\\" one";'));
});

test("bad or taken ids and empty titles are refused, and nothing is written", () => {
  const cases = [["demo-mod", "X", /exists/], ["sheet-side", "X", /built into/], ["gates", "X", /reserved/], ["New Mod", "X", /lowercase/], ["../x", "X", /lowercase/], ["", "X", /lowercase/], ["new-mod", " ", /title/], ["new-mod", "a | b", /title/]];
  for (const [id, title, message] of cases) assert.throws(() => create(id, title), message, id);
  assert.equal(repo.git("status", "--porcelain"), "");
});

test("docs or tests that are already there are never overwritten", () => {
  repo.write("docs/new-mod/README.md", "# notes\n");
  assert.throws(() => create("new-mod"), /docs\/new-mod\/README\.md exists/);
  assert.equal(readText("docs/new-mod/README.md", repo.dir), "# notes\n");
  assert.ok(!existsSync(join(repo.dir, "mods/new-mod")));
});
