import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { reset, shared } from "herdr";
import { isImage } from "../../../mods/agents-spaces/icons.js";
import { formatShortcut } from "../../../mods/agents-spaces/menus.js";
import { findNode, expanded } from "../../../mods/agents-spaces/sidebar.js";
import { cycleFilter } from "../../../mods/agents-spaces/machine-filter.js";
import { FILTER } from "../../../mods/agents-spaces/folders.js";

beforeEach(reset);

test("isImage: URLs, websites and files are images; emoji and words are text", () => {
  for (const s of ["https://x.dev/i.png", "wbso.ai", "github.com/herdrdev", "~/icons/a.png", "/tmp/a.svg"]) assert.ok(isImage(s), s);
  for (const s of ["🚀", "AB", "my folder"]) assert.ok(!isImage(s), s);
});

test("formatShortcut: other platforms spell modifiers out; mac uses symbols", () => {
  assert.equal(formatShortcut("ctrl-shift-p", false), "Ctrl ⇧ P");
  assert.equal(formatShortcut("ctrl-shift-p", true), "⌃⇧P");
  assert.equal(formatShortcut("ctrl-space shift-n", false), "Ctrl Space, ⇧ N");
  assert.equal(formatShortcut("alt-pagedown", false), "Alt Page Down");
  assert.equal(formatShortcut("", false), "");
});

test("findNode and expanded", () => {
  const tree = { id: "root", children: [{ id: "sidebar", children: [{ id: "sidebar-card" }] }] };
  assert.equal(findNode(tree, "sidebar-card").id, "sidebar-card");
  assert.equal(findNode(tree, "nope"), null);
  assert.ok(expanded(268));
  assert.ok(!expanded(44));
  assert.ok(!expanded(undefined));
});

test("cycleFilter: all machines, this computer, then each machine, then round again", () => {
  const seen = [];
  for (let i = 0; i < 4; i++) { cycleFilter(["vm-b", "vm-a", "vm-a"]); seen.push(shared(FILTER)); }
  assert.deepEqual(seen, ["", "vm-a", "vm-b", null]);
});
