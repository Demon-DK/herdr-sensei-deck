// Finding secrets with gitleaks: fetch the pinned version (tests/gitleaks.json), check its
// checksum, and scan every commit plus the files git would add. Used by check-secrets.mjs.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { readText, repoFiles, root } from "./lib.mjs";

const OS = { win32: "windows", darwin: "darwin", linux: "linux" };

// The release file for a computer, with the checksum it must have.
export function releaseAsset({ version, sha256 }, platform = process.platform, arch = process.arch) {
  const key = `${OS[platform]}_${arch}`;
  if (!sha256[key]) throw new Error(`tests/gitleaks.json has no gitleaks for ${platform} ${arch}`);
  const name = `gitleaks_${version}_${key}.${platform === "win32" ? "zip" : "tar.gz"}`;
  return { name, sha256: sha256[key], url: `https://github.com/gitleaks/gitleaks/releases/download/v${version}/${name}` };
}

export function verify(data, sha256, name) {
  const got = createHash("sha256").update(data).digest("hex");
  if (got !== sha256) throw new Error(`${name} has checksum ${got}, not ${sha256}: not running it`);
}

// The path of the gitleaks program, downloaded once per version into .cache/.
export async function fetchGitleaks(dir = root) {
  const pinned = JSON.parse(readText("tests/gitleaks.json", dir));
  const home = join(dir, ".cache", "gitleaks", pinned.version);
  const program = join(home, process.platform === "win32" ? "gitleaks.exe" : "gitleaks");
  if (existsSync(program)) return program;

  const asset = releaseAsset(pinned);
  const res = await fetch(asset.url);
  if (!res.ok) throw new Error(`${asset.url} answered ${res.status}`);
  const data = Buffer.from(await res.arrayBuffer());
  verify(data, asset.sha256, asset.name);
  mkdirSync(home, { recursive: true });
  writeFileSync(join(home, asset.name), data);
  // Windows' own tar opens zip files; the one in Git Bash doesn't.
  const tar = process.platform === "win32" ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
  const out = spawnSync(tar, ["-xf", asset.name], { cwd: home, encoding: "utf8" });
  if (out.status !== 0 || !existsSync(program)) throw new Error(`couldn't unpack ${asset.name}: ${out.stderr || out.error?.message}`);
  return program;
}

// Copies the files git tracks or would add. Ignored ones (.env, node_modules) are left out: they
// are never committed, and may well hold real secrets.
export function copyCandidates(dir, to) {
  for (const path of repoFiles(dir)) {
    if (!existsSync(join(dir, path))) continue; // deleted, not staged yet
    mkdirSync(dirname(join(to, path)), { recursive: true });
    copyFileSync(join(dir, path), join(to, path));
  }
}

// True when nothing was found. gitleaks prints what it finds, with the secrets themselves hidden.
export function scan(program, dir = root) {
  const run = (what, args, cwd) => {
    console.log(`check-secrets: ${what}`);
    const res = spawnSync(program, [...args, "--redact", "--verbose", "--no-banner", "--no-color", "--log-level", "warn", "."], { cwd, stdio: "inherit" });
    if (res.error) throw res.error;
    if (res.status !== 0 && res.status !== 1) throw new Error(`gitleaks exited with ${res.status}`);
    return res.status === 0;
  };
  const copy = mkdtempSync(join(tmpdir(), "sensei-secrets-"));
  try {
    copyCandidates(dir, copy);
    const history = run("every commit", ["git"], dir);
    const files = run("files as they are now", ["dir"], copy);
    return history && files;
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}
