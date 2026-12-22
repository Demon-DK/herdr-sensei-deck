import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { readText, root } from "./lib.mjs";

function hook(input) {
  const res = spawnSync(process.execPath, [join(root, ".claude/hooks/no-merge.mjs")], { input: typeof input === "string" ? input : JSON.stringify(input), encoding: "utf8" });
  assert.equal(res.status, 0, res.stderr);
  return res.stdout ? JSON.parse(res.stdout).hookSpecificOutput.permissionDecision : null;
}
const bash = (command) => hook({ tool_name: "Bash", tool_input: { command } });

test("every way to merge a PR is denied", () => {
  for (const command of [
    "gh pr merge 3",
    "gh pr merge 3 --auto --squash",
    "gh -R owner/repo pr merge 3",
    "GH_TOKEN=x gh pr merge 3",
    "npm test && gh pr merge",
    "gh pr \\\n  merge 3",
    "gh.exe pr merge 3",
    "gh api -X PUT repos/o/r/pulls/3/merge",
    "curl -X PUT https://api.github.com/repos/o/r/pulls/3/merge",
    "gh api repos/$R/pulls/$N/merge -X PUT",
    "gh api graphql -f query='mutation { mergePullRequest(input: {}) { clientMutationId } }'",
    "gh api graphql -f query='mutation { enablePullRequestAutoMerge(input: {}) { clientMutationId } }'",
    "gh pr comment 3 --body '@dependabot squash and merge'",
  ]) assert.equal(bash(command), "deny", command);
  assert.equal(bash("gh api graphql -f query='mutation { enqueuePullRequest(input: {}) { clientMutationId } }'"), "deny");
  for (const command of ["gh pr merge 3", "gh pr `\r\n  merge 3"]) assert.equal(hook({ tool_name: "PowerShell", tool_input: { command } }), "deny", command);
  for (const tool_name of ["mcp__github__merge_pull_request", "mcp__x__pull_request_merge", "mcp__x__enable_auto_merge"]) assert.equal(hook({ tool_name, tool_input: { pullNumber: 3 } }), "deny", tool_name);
});

test("normal work is let through", () => {
  for (const command of [
    "gh pr create --title 'Merge the two tables'",
    "gh pr view 3 --json mergeable,mergeStateStatus",
    "gh pr checks 3; git merge-base origin/main HEAD",
    "git merge origin/main",
    "gh api 'repos/o/r/code-scanning/alerts?ref=refs/pull/3/merge'",
    "git push -u origin my-branch",
  ]) assert.equal(bash(command), null, command);
  assert.equal(hook({ tool_name: "mcp__docs__read", tool_input: { id: "3" } }), null);
});

test("input that can't be parsed is still searched", () => {
  assert.equal(hook("{ gh pr merge 3"), "deny");
  assert.equal(hook("{"), null);
});

test("the settings run it for every shell and MCP tool", () => {
  const entry = JSON.parse(readText(".claude/settings.json")).hooks.PreToolUse.find((e) => e.hooks.some((h) => h.args?.some((a) => a.endsWith("/no-merge.mjs"))));
  const matcher = new RegExp(`^(?:${entry.matcher})$`);
  for (const tool of ["Bash", "PowerShell", "mcp__github__merge_pull_request"]) assert.ok(matcher.test(tool), tool);
});
