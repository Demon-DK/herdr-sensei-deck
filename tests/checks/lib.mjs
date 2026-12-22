// Shared helpers for the repo checks: the tracked files, read as text.

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, extname } from "node:path";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const BINARY = new Set([".png", ".jpg", ".jpeg", ".gif", ".ico", ".webp", ".pdf", ".zip", ".gz"]);

// Every file git tracks or would add (tracked + untracked, not ignored), as repo-relative paths.
export function repoFiles(dir = root) {
  const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: dir });
  return [...new Set(out.toString("utf8").split("\0").filter(Boolean))];
}

export const isText = (path) => !BINARY.has(extname(path).toLowerCase());

export function readText(path, dir = root) {
  try { return readFileSync(join(dir, path), "utf8"); } catch { return null; }
}

// The mod a row in a table of mods is about: "| [agents-spaces](...) | ..." or "| `agents-spaces` | ...".
export const rowMod = (line) => /^\|\s*[`[]*([\w-]+)/.exec(line)?.[1] ?? null;

// Collects problems and prints them at the end; exit code 1 when there are any.
export function report(name, problems, hint) {
  if (!problems.length) { console.log(`${name}: ok`); return; }
  for (const p of problems) console.error(p);
  console.error(`\n${name}: ${problems.length} problem(s).${hint ? " " + hint : ""}`);
  process.exitCode = 1;
}
