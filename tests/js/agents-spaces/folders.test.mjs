import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { reset, stub, calls, shared, setShared } from "herdr";
import { rule, folderOf, lastPart, indent, hostOf, refreshFolders, newSpaceIn, MOD } from "../../../mods/agents-spaces/folders.js";

beforeEach(reset);

test("rule: a bare name matches that folder at any depth, and what is in it", () => {
  const r = rule("wbso-ai");
  assert.ok(r.test("/home/me/code/wbso-ai"));
  assert.ok(r.test("/home/me/code/wbso-ai/src"));
  assert.ok(!r.test("/home/me/code/wbso-ai-old"));
  assert.ok(!r.test("/home/me/code/old-wbso-ai"), "a name only matches whole folder names");
});

test("rule: ~ is any home, * is one folder name, a trailing slash doesn't matter", () => {
  const r = rule("~/code/client-*/");
  assert.ok(r.test("/home/me/code/client-acme"));
  assert.ok(r.test("/Users/me/code/client-acme/web"));
  assert.ok(r.test("/root/code/client-x"));
  assert.ok(!r.test("/srv/code/client-acme"));
  assert.ok(!r.test("/home/me/code/clients/acme"));
  assert.equal(rule("   "), null);
});

test("rule: an absolute path only matches from the root", () => {
  const r = rule("/opt/work");
  assert.ok(r.test("/opt/work/x"));
  assert.ok(!r.test("/home/opt/work"));
});

const space = (id, folder) => ({ id, folder, tabs: [] });

test("folderOf: the deepest rule wins, and the first folder on a tie", () => {
  const list = [
    { id: "a", match: "~/projects" },
    { id: "b", match: "~/projects/client" },
    { id: "c", match: "~/projects/client" },
  ];
  assert.equal(folderOf(space("1", "/home/me/projects/client/web"), { list, of: {} }, []), "b");
  assert.equal(folderOf(space("2", "/home/me/projects/other"), { list, of: {} }, []), "a");
  assert.equal(folderOf(space("3", "/tmp"), { list, of: {} }, []), null);
});

test("folderOf: a space dragged somewhere stays there; dragged out (\"\") stays out", () => {
  const list = [{ id: "a", match: "~/projects" }, { id: "b", match: "" }];
  const s = space("1", "/home/me/projects/x");
  assert.equal(folderOf(s, { list, of: { 1: "b" } }, []), "b");
  assert.equal(folderOf(s, { list, of: { 1: "" } }, []), null);
  assert.equal(folderOf(s, { list, of: { 1: "gone" } }, []), null);
});

test("folderOf: a space's live terminal folder beats where it was made", () => {
  const list = [{ id: "a", match: "alpha" }, { id: "b", match: "beta" }];
  const s = { id: "1", folder: "/w/alpha", tabs: [{ id: "t1" }] };
  assert.equal(folderOf(s, { list, of: {} }, [{ tab: "t1", cwd: "/w/beta" }]), "b");
});

test("lastPart", () => {
  assert.equal(lastPart("~/Projects/herdr/"), "herdr");
  assert.equal(lastPart("C:\\code\\deck"), "deck");
  assert.equal(lastPart("~"), "");
  assert.equal(lastPart("/"), "");
});

test("indent: a step under a folder, two more for a machine in a folder", () => {
  assert.equal(indent(false, false), 8);
  assert.equal(indent(true, false), 26);
  assert.equal(indent(true, true), 62);
});

test("hostOf: hop, ssh -J and ProxyJump name the host; a libvirt VM is under this computer", () => {
  assert.equal(hostOf({ target: "hc-mirror-machines hop framework vm1" }), "framework");
  assert.equal(hostOf({ target: "ssh -J me@jump:22 vm" }), "jump");
  assert.equal(hostOf({ target: "ssh -o ProxyJump=bastion vm" }), "bastion");
  assert.equal(hostOf({ via: true, target: "ssh me@192.168.122.15" }), "");
  assert.equal(hostOf({ target: "ssh me@example.org" }), undefined);
});

test("refreshFolders reads the new file, else the one space-folders wrote", async () => {
  stub.exec = async () => ({ code: 0, stdout: JSON.stringify({ list: [{ id: "a" }], of: {}, at: 5 }) });
  await refreshFolders([null]);
  const script = calls.find((c) => c.name === "exec").args[1][1];
  assert.match(script, /cat ~\/\.config\/herdr-agents-spaces\.json 2>\/dev\/null \|\| cat ~\/\.config\/herdr-space-folders\.json/);
  assert.deepEqual(shared(MOD)[""].list, [{ id: "a" }]);
});

const spaceNew = () => calls.filter((c) => c.name === "run").map((c) => c.args);

test("newSpaceIn: a folder's + makes a space named shell, in the start folder on this computer", async () => {
  setShared(MOD, { "": { list: [{ id: "a", name: "deck", path: "/w/deck" }], of: {} } });
  await newSpaceIn(null, "a");
  assert.deepEqual(spaceNew(), [["space.new", { name: "shell", machine: "", folder: "/w/deck" }]]);
});

test("newSpaceIn: a machine's + makes one named shell there; the header's leaves the machine to Herdr", async () => {
  await newSpaceIn("vm", null);
  await newSpaceIn(undefined, null);
  assert.deepEqual(spaceNew(), [["space.new", { name: "shell", machine: "vm" }], ["space.new", { name: "shell" }]]);
});
