import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { makeRepo } from "./fixture.mjs";
import { root } from "./lib.mjs";

let repo;
beforeEach(() => { repo = makeRepo(); repo.write(".gitignore", ".cache/\n"); repo.commit("ignore"); });
afterEach(() => repo.dispose());

function hook(input = {}, env = {}) {
  const clean = { ...process.env, CLAUDE_PROJECT_DIR: repo.dir };
  delete clean.CI;
  delete clean.GITHUB_BASE_REF;
  const res = spawnSync(process.execPath, [join(root, ".claude/hooks/gates-stop.mjs")], { input: JSON.stringify(input), encoding: "utf8", env: { ...clean, ...env } });
  assert.equal(res.status, 0, res.stderr);
  return res.stdout ? JSON.parse(res.stdout) : null;
}

test("a clean tree and a complete change are let through", () => {
  assert.equal(hook(), null);
  repo.write("docs/demo-mod/README.md", "# demo-mod, better\n");
  assert.equal(hook(), null);
});

test("a mod change that fails a gate blocks once per diff", () => {
  repo.write("mods/demo-mod/main.js", "export const a = 2;\n");
  const out = hook();
  assert.equal(out.decision, "block");
  assert.match(out.reason, /docs-follow-code/);
  assert.match(out.reason, /sd-project-conventions-supervisor/);
  assert.equal(hook(), null, "the same diff isn't flagged twice");
  repo.write("mods/demo-mod/main.js", "export const a = 3;\n");
  assert.equal(hook().decision, "block", "a new diff is");
});

test("an edit to an untracked file is a new diff", () => {
  repo.write("mods/demo-mod/extra.js", "export const b = 1;\n");
  assert.equal(hook().decision, "block");
  repo.write("mods/demo-mod/extra.js", "export const b = 2;\n");
  assert.equal(hook().decision, "block");
});

test("it never blocks twice in a row, nor in CI", () => {
  repo.write("mods/demo-mod/main.js", "export const a = 2;\n");
  assert.equal(hook({ stop_hook_active: true }), null);
  assert.equal(hook({}, { CI: "true" }), null);
});

test("committed work with gaps is left to CI", () => {
  repo.write("mods/demo-mod/main.js", "export const a = 2;\n");
  repo.commit("change");
  assert.equal(hook(), null);
});

test("when it can't check, it says so and doesn't block", () => {
  repo.write("mods/demo-mod/main.js", "export const a = 2;\n");
  repo.git("branch", "-m", "main", "trunk");
  const out = hook();
  assert.equal(out.decision, undefined);
  assert.match(out.systemMessage, /couldn't run/);
});

test("a tool's cache blocks without any mod work, once", () => {
  repo.write(".newtool_cache/a", "1\n");
  assert.match(hook().reason, /repo-layout/);
  assert.equal(hook(), null);
});
