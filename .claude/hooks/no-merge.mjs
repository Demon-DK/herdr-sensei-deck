// Claude Code's PreToolUse hook: an agent never merges a pull request, even when asked. The user
// merges in GitHub's UI (AGENTS.md, "Git"). Pushing straight to main is stopped by the ruleset.
//
// It looks for the text of a merge anywhere in a command, so a command that only mentions one is
// refused too. Use the Read, Grep, Edit and Write tools for files that do.

import { readFileSync } from "node:fs";

const MERGES = [
  /\bgh(\.exe)?["']?\s[^|;&\n]*\bpr\s+merge\b/i,
  /\bpulls\/[^/\s]+\/merge\b/i, // the REST API, through gh api, curl or anything else
  /\b(mergePullRequest|enablePullRequestAutoMerge|enqueuePullRequest)\b/, // GraphQL
  /@dependabot\s+(squash\s+and\s+)?merge\b/i,
];
const MERGE_TOOL = /merge_?pull_?request|pull_?request_?merge|auto_?merge/i; // MCP tools

const raw = readFileSync(0, "utf8");
let tool = "";
let command = raw; // input that can't be parsed is still searched
try {
  const input = JSON.parse(raw);
  tool = input.tool_name ?? "";
  command = typeof input.tool_input?.command === "string" ? input.tool_input.command : JSON.stringify(input.tool_input ?? {});
} catch { /* search the raw text */ }

// A line continued with \ or ` is one command.
const joined = command.replace(/[\\`]\r?\n/g, " ");
if (MERGE_TOOL.test(tool) || MERGES.some((re) => re.test(joined))) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: "Agents never merge pull requests in this repo, even when asked: the user does it in GitHub's UI (AGENTS.md, \"Git\"). Give the user the PR's link and the state of its checks. Don't look for another way to merge.",
    },
  }));
}
