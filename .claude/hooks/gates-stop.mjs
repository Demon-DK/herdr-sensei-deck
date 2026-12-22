// Claude Code's Stop hook: when uncommitted work on a mod fails a gate, or a file turns up where
// none is expected, send the agent back once.
// The same diff is never flagged twice, so a waiver that waits for its commit doesn't nag.
// It answers with JSON on stdout: https://code.claude.com/docs/en/hooks

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { findBase, runGates } from "../../tests/checks/gates.mjs";

const answer = (value) => process.stdout.write(JSON.stringify(value));

function main() {
  let input = {};
  try { input = JSON.parse(readFileSync(0, "utf8")); } catch { /* no input: carry on */ }
  if (process.env.CI || input.stop_hook_active) return;

  const dir = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 });
  if (!git("status", "--porcelain")) return;
  const modWork = Boolean(git("status", "--porcelain", "--untracked-files=all", "--", "mods"));

  // Without mod work, the diff gates are about earlier commits: leave those to CI.
  const problems = runGates(modWork ? { ...findBase(dir, {}), dir } : { dir, structureOnly: true })
    .filter((p) => modWork || p.startsWith("[repo-layout]"));
  if (!problems.length) return;

  const hash = createHash("sha256").update(problems.join("\n")).update(git("diff", "HEAD"));
  for (const path of git("ls-files", "--others", "--exclude-standard", "-z").split("\0").filter(Boolean)) {
    hash.update(path).update(readFileSync(join(dir, path)));
  }
  const digest = hash.digest("hex");
  const seen = join(dir, ".cache", "gates-stop");
  try { if (readFileSync(seen, "utf8") === digest) return; } catch { /* first time */ }
  mkdirSync(join(dir, ".cache"), { recursive: true });
  writeFileSync(seen, digest);

  answer({
    decision: "block",
    reason: `The deck's gates fail for the uncommitted work:\n${problems.join("\n")}\n\n`
      + "If the work is still in progress, or you didn't make these changes, say so and stop. "
      + "If it's finished, run the sd-project-conventions-supervisor subagent in local mode to bring docs, tests, the journal and .gitignore up to date. "
      + "If one of them really needs no change, tell the user the waiver line for the commit message. See docs/gates/README.md.",
  });
}

try {
  main();
} catch (e) {
  answer({ systemMessage: `The gates hook couldn't run: ${e.message}. Run \`npm run check:gates\` by hand.` });
}
