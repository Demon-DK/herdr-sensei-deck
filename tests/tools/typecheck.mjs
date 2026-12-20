// Type-checks the mods against herdr-app's API (tsconfig.json) and fails on any error that is not
// in tests/typecheck-baseline.txt.
//
// The baseline holds errors that are known and harmless: places where TypeScript can't follow
// plain JS (a reduce seeded with null, spreading `shared()`, which herdr types as `unknown`).
// Most of that code is Herdr's own sidebar, cloned. A new error, such as a herdr export that
// went away or a call with the wrong arguments, fails the check.
//
//   node tests/tools/typecheck.mjs            check
//   node tests/tools/typecheck.mjs --update   rewrite the baseline from the current errors

import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { root } from "../checks/lib.mjs";

const BASELINE = join(root, "tests", "typecheck-baseline.txt");
const HEADER = "# Known type errors, one per line: <file>: <code>: <message>. Written by `node tests/tools/typecheck.mjs --update`.\n# Fix one, then run --update to drop it. Never add to it to make a new error pass: fix the error.\n";

const tsc = join(root, "node_modules", "typescript", "bin", "tsc");
const res = spawnSync(process.execPath, [tsc, "-p", "tsconfig.json", "--pretty", "false"], { cwd: root, encoding: "utf8" });
const out = (res.stdout ?? "") + (res.stderr ?? "");

// "path(line,col): error TS1234: message" -> "path: TS1234: message" (line numbers left out, so
// edits elsewhere in a file don't churn the baseline). Continuation lines are dropped.
const errors = [];
for (const line of out.split(/\r?\n/)) {
  const m = /^(.+?)\(\d+,\d+\): error (TS\d+): (.*)$/.exec(line);
  if (m) errors.push({ key: `${m[1].replace(/\\/g, "/")}: ${m[2]}: ${m[3]}`, line });
}
if (!errors.length && res.status !== 0) {
  console.error(out || `tsc exited with ${res.status}`);
  process.exit(1);
}

if (process.argv.includes("--update")) {
  writeFileSync(BASELINE, HEADER + errors.map((e) => e.key).sort().join("\n") + "\n");
  console.log(`typecheck: baseline written, ${errors.length} known error(s).`);
  process.exit(0);
}

// Counted, so the same message twice in one file needs two baseline lines.
const known = new Map();
for (const l of readFileSync(BASELINE, "utf8").split(/\r?\n/)) {
  if (l && !l.startsWith("#")) known.set(l, (known.get(l) ?? 0) + 1);
}
const fresh = [];
for (const e of errors) {
  const n = known.get(e.key) ?? 0;
  if (n > 0) known.set(e.key, n - 1);
  else fresh.push(e.line);
}
const gone = [...known.values()].reduce((a, b) => a + b, 0);

if (fresh.length) {
  console.error(fresh.join("\n"));
  console.error(`\ntypecheck: ${fresh.length} new type error(s). Fix them; the baseline is only for errors that were already there.`);
  process.exit(1);
}
console.log(`typecheck: ok (${errors.length} known error(s) in the baseline${gone ? `; ${gone} fixed, run with --update to drop them` : ""}).`);
