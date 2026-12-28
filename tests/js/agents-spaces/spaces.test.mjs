import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { calls, reset, stub } from "herdr";
import { frontTab, SpaceList } from "../../../mods/agents-spaces/spaces.js";

beforeEach(reset);

const tabs = [{ id: "a", active: false }, { id: "b", active: true }];
const space = { id: "s", active: true, tabs };

test("frontTab: the tab in front, when it's listed under the space in front", () => {
  assert.equal(frontTab(space, tabs, false), "b");
});

test("frontTab: none in a space that isn't in front, though it has an active tab", () => {
  assert.equal(frontTab({ ...space, active: false }, tabs, false), null);
});

test("frontTab: none while the tabs are folded away", () => {
  assert.equal(frontTab(space, tabs, true), null);
});

test("frontTab: none when the space lists no tab rows (one tab, or the rail)", () => {
  assert.equal(frontTab(space, [tabs[1]], false), null);
  assert.equal(frontTab(space, [], false), null);
});

test("frontTab: none when the tab in front isn't listed (a shell put away)", () => {
  assert.equal(frontTab(space, [tabs[0], { id: "c", active: false }], false), null);
});

test("activeAt: the list scrolls to the tab in front, or to its space when the tabs are folded", () => {
  stub.spaces = () => [{ id: "s0", name: "other", tabs: [] }, { ...space, name: "space" }];
  const list = new SpaceList({ timer: { every() {} }, spawn() {}, notify() {} }, false);
  const activeAt = (collapsed) => { list.rows({}, collapsed, stub.spaces()); return list.activeAt; };
  // Children: s0, s, tab a, tab b.
  for (const s of ["s0", "s"]) list.shown.add(s);
  assert.equal(activeAt(false), 3);
  assert.equal(activeAt(true), 1);
  list.tabsFolded.add("s");
  assert.equal(activeAt(false), 1);
});

test("menu: a space's right-click opens this mod's menu, not Herdr's with its worktree items", () => {
  const list = new SpaceList({ timer: { every() {} }, spawn() {}, notify() {} }, false);
  calls.length = 0;
  list.menu({ id: "s" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, "openOverlay");
  assert.equal(calls[0].args[0].mod, "agents-spaces");
  assert.deepEqual(calls[0].args[0].props, { menu: "space", space: "s" });
});
