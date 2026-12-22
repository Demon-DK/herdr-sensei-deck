import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeRepo } from "./fixture.mjs";
import { readText } from "./lib.mjs";
import { copyCandidates, releaseAsset, verify } from "./secrets.mjs";

const pinned = JSON.parse(readText("tests/gitleaks.json"));

test("every platform we support has a pinned gitleaks", () => {
  for (const [platform, arch, end] of [["win32", "x64", "windows_x64.zip"], ["win32", "arm64", "windows_arm64.zip"], ["darwin", "arm64", "darwin_arm64.tar.gz"], ["darwin", "x64", "darwin_x64.tar.gz"], ["linux", "x64", "linux_x64.tar.gz"], ["linux", "arm64", "linux_arm64.tar.gz"]]) {
    const asset = releaseAsset(pinned, platform, arch);
    assert.ok(asset.url.endsWith(`/v${pinned.version}/gitleaks_${pinned.version}_${end}`), asset.url);
    assert.match(asset.sha256, /^[0-9a-f]{64}$/);
  }
  assert.throws(() => releaseAsset(pinned, "linux", "mips"), /no gitleaks for linux mips/);
});

test("a download with another checksum is refused", () => {
  verify("abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "x");
  assert.throws(() => verify("abd", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "x"), /not running it/);
});

test("untracked files are scanned; ignored and deleted ones aren't", () => {
  const repo = makeRepo();
  const to = mkdtempSync(join(tmpdir(), "sensei-secrets-test-"));
  try {
    repo.write(".gitignore", ".env\n");
    repo.write(".env", "REAL=1\n");
    repo.write("scripts/new.sh", "x\n");
    repo.remove("mods/demo-mod/main.js");
    copyCandidates(repo.dir, to);
    assert.ok(existsSync(join(to, "scripts/new.sh")));
    assert.ok(!existsSync(join(to, ".env")));
    assert.ok(!existsSync(join(to, "mods/demo-mod/main.js")));
  } finally {
    repo.dispose();
    rmSync(to, { recursive: true, force: true });
  }
});
