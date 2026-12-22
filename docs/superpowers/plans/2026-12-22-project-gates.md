# Project gates and conventions supervisor: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkboxes for tracking.

**Goal:** A PR that changes a mod without its docs, tests or journal fails unless it carries a written reason, and a Sonnet supervisor judges what scripts can't.

**Architecture:** One library (`tests/checks/gates.mjs`) computes the problems for any repo root. The CLI, the Stop hook and the tests all call it. The supervisor is one agent file, used locally as a subagent and in CI as a read-only headless run.

**Tech stack:** Node 22+ (no new dependencies), git, GitHub Actions, Claude Code.

**Spec:** [2026-12-22-project-gates-design.md](../specs/2026-12-22-project-gates-design.md)

> **Changed since:** `supervisor.yml` was built, then removed: the supervisor runs only locally.

## Global constraints

- Everything is in English; `npm run check` passes at the end of every task.
- No new npm dependencies. Node 22 or newer.
- Scripts work on Windows, macOS and Linux: git output is read with `-z`, and CRLF is accepted.
- No commits or pushes until the user asks, so tasks end with a check, not a commit.

## Review focus

Each has a test in `tests/checks/gates*.test.mjs` (task 2):

- A branch behind `main`: other people's changes on `main` don't count as this branch's.
- File names with spaces or non-ASCII letters are matched, not skipped.
- A waiver in a commit message with CRLF line endings is read.
- Deleting a whole mod asks for a journal entry, not for docs and tests of a mod that's gone.
- Copying the example waiver with `<reason>` still in it is not a reason.

## Task 1: Test layout and Node version

**Files:** move `tests/js/*.test.mjs` to `tests/js/agents-spaces/`; modify `package.json`, `package-lock.json`, `tests/stubs/register.mjs`, `AGENTS.md`.

- [x] Move the tests and point their imports one level further up.
- [x] `npm test` runs `tests/js/**/*.test.mjs` and `tests/checks/*.test.mjs`; `engines.node` is `>=22`.
- [x] `npm test` still runs all 18 tests.

## Task 2: The checker

**Files:** create `tests/checks/gates.mjs`, `tests/checks/check-gates.mjs`, `tests/checks/gates*.test.mjs`, `tests/checks/fixture.mjs`; modify `tests/checks/lib.mjs`, `package.json`.

**Interfaces:**

- `repoFiles(dir = root)`, `readText(path, dir = root)` in `lib.mjs`.
- `GATES: string[]` and `runGates({ dir, base, structureOnly }): string[]` (one line per problem, starting with `[gate-id]`) in `gates.mjs`.
- `findBase(dir, env): { base, structureOnly }`; throws in CI when a PR's base isn't there.
- `makeRepo(): { dir, write, remove, git, commit }` in `fixture.mjs`: a temporary repo with one complete mod, `demo-mod`, on `main`, checked out on branch `work`.

- [x] Write the tests: each gate failing and passing, waivers valid, empty and for an unknown mod, uncommitted and untracked changes, a missing base in CI, and the five review-focus cases. Run them: they fail.
- [x] Implement until they pass.

## Task 3: Gate pages and rules

**Files:** create `docs/gates/README.md` and one page per gate; modify `AGENTS.md`; create `.github/pull_request_template.md`.

- [x] `npm run check:gates` passes on this repo, including `gate-pages`.

## Task 4: Supervisor, hook and settings

**Files:** create `.claude/agents/sd-project-conventions-supervisor.md`, `.claude/settings.json`, `.claude/hooks/gates-stop.mjs`, `tests/checks/gates-stop.test.mjs`; modify `eslint.config.mjs`.

- [x] Hook tests: blocks once, stays quiet for the same diff, on a clean tree, with `stop_hook_active`, and in CI.
- [x] Verify that `claude -p --agent` applies the agent's prompt and model. If not, use `--append-system-prompt-file`.
- [x] Seed a stale RECIPE line in a copy of the repo. The supervisor finds it.

## Task 5: New-mod scaffold

**Files:** create `scripts/dev/new-mod.mjs`, `tests/checks/new-mod.test.mjs`, `.claude/skills/sd-new-mod/SKILL.md`; modify `package.json`, `eslint.config.mjs`.

**Interfaces:** `createMod({ dir, id, title }): string[]` returns the paths it wrote; throws on a bad or taken id.

- [x] Tests: a new mod passes `mod-structure`; a README-only placeholder is taken over and its table rows are replaced; an existing mod, a built-in mod's name and a bad id are refused and nothing is written.
- [x] In a copy of the repo, the result passes lint and typecheck, and `herdr-app check` where available.

## Task 6: CI and journal

**Files:** modify `.github/workflows/ci.yml`, `journal/2026-journal.md`; create `.github/workflows/supervisor.yml`, `.github/dependabot.yml`.

- [x] `gates` job with full history. The supervisor workflow has three steps, and only the middle one gets the Claude token.
- [x] `npm run check` passes.
