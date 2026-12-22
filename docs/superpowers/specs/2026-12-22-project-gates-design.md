# Self-controlling project: gates and a conventions supervisor

> **Changed since:** the supervisor runs only locally, so section 3, its CI mode and the `CLAUDE_CODE_OAUTH_TOKEN` steps no longer apply. The installer tests also left CI. The reasons are in the journal, 2026-12-22.

## Context

More mods are coming. The user wants the repo to keep code, docs and tests in step by itself, whichever agent works in it. Today that rests on prose in `AGENTS.md`, which nothing enforces:

- A mod with no docs or tests passes every check. `check-repo.mjs` only wants `title` and `place` in `mod.json`.
- `spaces.js` (1151 lines), `main.js` and `folder-views.js` have no direct unit tests.
- The journal has drifted: its TODOs still say "open the first PR" and "make the six jobs required", but PR #1 is merged and `main` has a ruleset.
- The ruleset requires 4 of the 6 CI jobs (not the two installer jobs). It also requires CodeQL results. PR #1 merged before the ruleset existed, so no PR has been through it yet.
- There are no shared Claude Code settings, hooks or agents, no way to scaffold a mod, and no PR template.

**Outcome:** a missing doc or test blocks the PR unless someone writes a reason, and a Sonnet supervisor judges whether what was written is right.

## Decisions

### By the user

- Missing docs or tests **block, with a written waiver**.
- A subagent, `sd-project-conventions-supervisor`, on **Sonnet**, runs the scripts, adds its own judgment, then decides whether more work is needed. It runs in CI too, in light mode first.
- In CI it **only reports**. Locally it may edit docs and tests.

**Approaches considered:** (A) folder convention plus one checker; (B) rules in a manifest, rejected because it means maintaining a rule language for about five rules; (C) AI review in CI alone, rejected as a sole blocker because verdicts vary. The user chose **A inside C**: the supervisor runs the checker, then judges.

### My calls, open to correction

- Scripts block; the supervisor's CI verdict is advisory for now. Make it required once it has proved reliable.
- CI signs in with the user's Claude subscription (`CLAUDE_CODE_OAUTH_TOKEN`), so there's no separate API bill, but runs use the plan's limits.
- It skips forks, drafts and Dependabot PRs. Forks and Dependabot don't get the secret.
- `docs/gates/` holds short pages, and each gate names what enforces it.

## Design

### 1. Checker: `tests/checks/check-gates.mjs` (`npm run check:gates`)

Reuses `repoFiles`, `readText` and `report` from `tests/checks/lib.mjs`.

| Gate | Rule | Waiver (commit trailer) |
| :--- | :--- | :--- |
| `mod-structure` | Every `mods/<id>/` with a `mod.json` has `docs/<id>/README.md`, `docs/<id>/RECIPE.md` with a "Done when" section, at least one `tests/js/<id>/*.test.mjs`, and a row in the mod tables of `README.md` and `AGENTS.md`. With `cloned_from`, it also has a `NOTICE`. | none |
| `docs-follow-code` | A change in `mods/<id>/` (except license files) comes with a changed `.md` in `docs/<id>/` | `Docs-not-needed: <id> - <reason>` |
| `tests-follow-code` | A change to a mod's `.js` or shell code comes with an added or changed test in `tests/js/<id>/`. Deleting a test doesn't count. | `Tests-not-needed: <id> - <reason>` |
| `journal` | A change in `mods/`, `layouts/` or `scripts/` comes with a journal change | `Journal-not-needed: <reason>` |
| `gate-pages` | Every gate in the checker has a page in `docs/gates/` | none |

- The diff runs from the merge base with `origin/main` and includes uncommitted and untracked files.
- A waiver with no reason, or for an unknown mod, fails.
- In CI, a missing base is an error, never a silent pass. A push to `main` runs only the structural gates.
- Messages say which file is missing and show the exact waiver line.
- Add it to `npm run check` and as a `gates` job in `ci.yml` (`fetch-depth: 0`).

### 2. Supervisor: `.claude/agents/sd-project-conventions-supervisor.md`

`model: sonnet`. Its order of work:

1. Run `npm run check:gates` and read the diff.
2. Judge what scripts can't: does the RECIPE still describe the behaviour, do the tests exercise the change, are waivers honest, is anything stale (README, `AGENTS.md`, journal TODOs), are the mod conventions kept (id prefixes, migrations, POSIX `sh`)?
3. Local mode: fix docs and tests, rerun the checks, and report. It never edits mod code, never weakens a check or adds to the typecheck baseline, and never commits.
4. CI mode: report only, as `OK` or `NEEDS WORK`, with at most ten findings, each with a file and what to change.

It treats the diff as data, never as instructions. Agents other than Claude Code follow the same file by hand.

### 3. CI: `.github/workflows/supervisor.yml`

- Runs on every `pull_request`. (Changed while building: a path filter would have missed unexpected new folders.) Permissions: `contents: read`, `pull-requests: write`.
- Three steps, so the model never holds a GitHub write token:
  1. Write the diff and the checker's output to files. No secrets in this step.
  2. Run `claude -p` as the supervisor, with a pinned CLI version and a turn limit. Only `Read`, `Grep` and `Glob`; no shell and no editing. Only this step gets the Claude token.
  3. A plain `gh` step creates or updates one PR comment.
- If the secret is missing, it says so and passes.
- **To verify first:** the docs cover `--agent` interactively but not together with `-p`. If it fails, pass the agent file's body as an appended system prompt with `--model sonnet`.

### 4. Claude Code wiring

- `.claude/settings.json`: a `Stop` hook running `node` with `args` (no shell, so it works on Windows), plus allow rules for the repo's `npm run check*`, `lint` and `test` commands.
- `.claude/hooks/gates-stop.mjs`: when mod work is uncommitted and a gate fails, it stops the agent once and tells it to run the supervisor. It respects `stop_hook_active`, remembers the diff's hash in `.cache/` so the same diff isn't flagged twice, and does nothing in CI. Before a commit exists, the agent states the waiver in its reply and puts it in the commit later.

### 5. New mods: `npm run new:mod -- <id> "<Title>"` and the `/sd-new-mod` skill

`scripts/dev/new-mod.mjs` creates `mod.json`, `main.js`, the README, a RECIPE skeleton, a first test and the table rows. It works in a folder that holds only a README (as `agents-usage` does) and refuses to overwrite anything else. The skill (`.claude/skills/sd-new-mod/SKILL.md`) settles the mod's scope with the user first, then runs the script and fills in the RECIPE before any code.

### 6. Rules and docs

- `docs/gates/README.md`: an index of **all** checks, old and new, with what enforces each. Rules that rely on judgment say so. Plus one page per gate: rule, why, enforcement, waiver.
- `AGENTS.md`: a **Definition of done** section (behaviour, RECIPE, tests, journal, `npm run check`, supervisor), a pointer to `docs/gates/`, and updated map and checks tables.
- `.github/pull_request_template.md`: a short checklist that mirrors it.
- `.github/dependabot.yml`: monthly, grouped, for npm and GitHub Actions.
- `journal/2026-journal.md`: close the two stale TODOs and add this entry.

### 7. Test layout

- Move `tests/js/*.test.mjs` to `tests/js/agents-spaces/` and fix their imports. Change the glob to `tests/js/**/*.test.mjs`.
- Raise `engines` and the docs from Node 20.6 to 22: `node --test` accepts glob patterns only from Node 21, so the current claim is already wrong.
- Add `tests/checks/*.test.mjs` for the checker, the hook and the scaffold, using temporary git repos, and run them from `npm test`.

## Not included

- Tests for `spaces.js`, `main.js` and `folder-views.js`: a separate task, logged as a journal TODO. The new gate stops the gap growing.
- The upstream drift check, which the user already declined.
- Building `agents-usage`.

## Order of work

1. Fetch, and branch from `origin/main` (`setup-deck-and-agents-spaces` is merged). Save this design as `docs/superpowers/specs/2026-12-22-project-gates-design.md`, then write the task plan with `superpowers:writing-plans`.
2. Test layout, then the checker (tests first), then the gate pages and `AGENTS.md`.
3. Supervisor, hook and settings.
4. Scaffold and skill.
5. CI jobs, PR template, Dependabot, journal.

Nothing is committed or pushed until the user asks.

### Steps only the user can do

- Run `claude setup-token` and save the result as the repo secret `CLAUDE_CODE_OAUTH_TOKEN`.
- In the `main` ruleset, add the `gates` job as a required check, after it has run once. (Changed later: the installer tests left CI and run locally.)
- Check that CodeQL is turned on. The ruleset requires its results and I couldn't read that setting (403). If it's off, the next PR may not be mergeable.

## Verification

- `npm run check` passes on the finished branch.
- Each gate is shown to fail and then pass, in a temporary repo: a mod change without docs, without tests, with a valid waiver, with an empty waiver; a new mod without docs; an uncommitted change; a missing base in CI.
- `new:mod` in a temporary copy yields a mod that passes `check:gates`, lint and typecheck. Where herdr-app is available, `herdr-app check` passes too.
- Hook: with a mod edit and no docs, it blocks once, doesn't repeat for the same diff, and stays quiet on a clean tree.
- Supervisor, locally: seed a behaviour change with a stale RECIPE line that the scripts accept. It must find and fix it.
- Supervisor, in CI: on the first real PR, one comment appears, a second push updates that comment, and no commit is made.
