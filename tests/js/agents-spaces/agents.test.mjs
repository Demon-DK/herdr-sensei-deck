import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { reset, shared, setShared } from "herdr";
import { age, programTab, keepChanges, CHANGED } from "../../../mods/agents-spaces/agents.js";

beforeEach(reset);

test("age: minutes, hours, days", () => {
  assert.equal(age(30 * 1000), "<1m");
  assert.equal(age(5 * 60000), "5m");
  assert.equal(age(3 * 3600000), "3h");
  assert.equal(age(50 * 3600000), "2d");
});

test("programTab: a tab named after its program counts as unnamed", () => {
  const program = { name: "Claude Code", key: "claude" };
  assert.ok(programTab({ name: "claude" }, program));
  assert.ok(programTab({ name: " Claude Code " }, program));
  assert.ok(!programTab({ name: "fix the build" }, program));
  assert.ok(!programTab({ name: "" }, program));
  assert.ok(!programTab(undefined, program));
});

test("keepChanges: new agents get a time; an unchanged state keeps it", () => {
  keepChanges([{ address: "t1", status: "working" }], 1000);
  assert.equal(shared(CHANGED).t1, 1000);
  keepChanges([{ address: "t1", status: "working" }], 2000);
  assert.equal(shared(CHANGED).t1, 1000);
  keepChanges([{ address: "t1", status: "idle" }], 3000);
  assert.equal(shared(CHANGED).t1, 3000);
});

test("keepChanges: takes over the record space-folders kept", () => {
  setShared("space-folders.states", { t1: { s: "idle", at: 42 } });
  setShared("space-folders.changed", { t1: 42 });
  keepChanges([{ address: "t1", status: "idle" }, { address: "t2", status: "working" }], 9000);
  assert.equal(shared(CHANGED).t1, 42);
  assert.equal(shared(CHANGED).t2, 9000);
});
