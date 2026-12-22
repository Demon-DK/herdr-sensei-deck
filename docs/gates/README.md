# Gates

The rules this repo holds itself to, and what enforces each one. A rule here either names the check that fails when it's broken, or says that it relies on judgment.

Run them all with `npm run check`, or only the gates with `npm run check:gates`.

## Enforced by a script

These block a PR once their CI job is a required check in the ruleset for `main`.

| Rule | Enforced by | CI job | Waiver |
| :--- | :--- | :--- | :--- |
| [mod-structure](mod-structure.md): every mod has docs, a recipe, tests and table rows | `check:gates` | `gates` | none |
| [docs-follow-code](docs-follow-code.md): a mod's docs change with its code | `check:gates` | `gates` | `Docs-not-needed:` |
| [tests-follow-code](tests-follow-code.md): a mod's tests change with its code | `check:gates` | `gates` | `Tests-not-needed:` |
| [journal](journal.md): changes to the deck are logged | `check:gates` | `gates` | `Journal-not-needed:` |
| [repo-layout](repo-layout.md): nothing unexpected in the repo, no large files | `check:gates` | `gates` | none |
| [gate-pages](gate-pages.md): every gate has a page here | `check:gates` | `gates` | none |
| Everything is in English (non-Latin scripts only) | `check:english` | `docs-gate` | `tests/checks/english-allow.txt` |
| Files parse, layouts and keys name real mods, nothing private or generated is committed | `check:repo` | `repo` | none |
| Workflows use actions pinned to a commit | `check:repo` | `repo` | none |
| Shell scripts pass shellcheck | `shellcheck`, in CI only | `repo` | none |
| No secrets, in any commit or in files not yet committed | `check:secrets` (gitleaks) | `secrets` | `.gitleaksignore`, only for a false alarm the user has confirmed |
| Code is correct, matches herdr-app's API, and Markdown is well formed | `lint` | `lint` | `tests/typecheck-baseline.txt`, inherited errors only |
| Unit tests pass | `npm test` | `test-js` | none |

## Enforced in Claude Code only

Only the user merges pull requests, by hand in GitHub's UI. The hook `.claude/hooks/no-merge.mjs` refuses an agent's merge commands. For other agents it's a rule in `AGENTS.md`: GitHub can't tell an agent from the user when both use the same account.

## Run locally, not in CI

The installers work: `npm run test:install`, before a PR that changes `scripts/windows/`, `scripts/macos/`, `tests/install/` or `layouts/`. It tests only the system it runs on, so say in the PR which one that was. The supervisor runs it too.

## Relies on judgment

No script can check these. The [conventions supervisor](../../.claude/agents/sd-project-conventions-supervisor.md) does, locally, before work is finished and before a push. It doesn't run in CI, so nothing blocks a PR that skipped it.

- The RECIPE and README describe what the mod does **now**, not only that they were edited.
- Tests exercise the behaviour that changed.
- A waiver's reason is true.
- AGENTS.md's mod conventions hold: names start with the mod's id, a rename migrates old data, shell commands are POSIX `sh`.
- A new file or folder is ignored or listed, whichever is right.
- Finished TODOs in the journal are ticked.
- Text in Latin-script languages other than English is translated.

## Waivers

A waiver is a line of its own in a commit message on the branch:

```text
Docs-not-needed: agents-spaces - renamed a local variable, nothing visible changes
```

It needs a real reason. It covers that mod for the whole branch, so it stays in git history for anyone to question. Fixing a malformed one means rewording that commit.

## Adding a gate

1. Write its tests in `tests/checks/gates*.test.mjs`, then the rule in `tests/checks/gates.mjs`, with its id in `GATES`.
2. Add `docs/gates/<id>.md`: the rule, why it exists, what enforces it, the waiver. The `gate-pages` gate fails until it's there.
3. Add a row to the table above.
