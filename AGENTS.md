# AGENTS.md

This is the single source of truth for every AI agent (Claude Code, Codex, Copilot, Cursor, ...) working in this repository. `CLAUDE.md` only imports this file. Put new rules here, not in tool-specific files.

## Purpose

**Sensei deck** is a custom deck built on the herdr-app / herdr-core stack (<https://herdr.dev>). It is one layout (`layouts/Sensei.json`) and the mods it wires into Herdr's UI. We develop, support and maintain them here.

| Mod | State | What it is |
| :--- | :--- | :--- |
| `agents-spaces` | active | Herdr's sidebar with folders, machines, and each space's agents under it |
| `agents-usage` | planned | not started |

More mods will come. A mod is one of several here, not the whole project: keep each one self-contained.

## Repository map

```text
AGENTS.md            rules for agents (this file); CLAUDE.md imports it
README.md            what the deck is, preview, install (Windows / macOS)
LICENSE              MIT for the repo; mods with other origins carry their own notices
layouts/             <Name>.json = a Herdr layout; <Name>.keys.json = its `layout:<Name>` keys section
mods/<id>/           one folder per mod; the folder name is the mod id
docs/<id>/           a mod's own README, RECIPE (how it's built), images, credits and licenses
docs/gates/          the rules this repo holds itself to, and what enforces each
docs/superpowers/    design docs (specs/) and task plans (plans/)
docs/windows-install.md   installing by hand on Windows, and troubleshooting
images/              repo-level images (the deck's preview in README)
scripts/windows/     install.ps1 (the real work), install.cmd (double-click), bootstrap.ps1 (irm | iex)
scripts/macos/       install.sh, bootstrap.sh (CI only shellchecks them; see below)
scripts/dev/         new-mod.mjs: creates a mod with its docs and tests
tests/               checks/ (English, repo hygiene, gates), js/<id>/ (a mod's unit tests), stubs/ (herdr's modules), install/ (installer tests), tools/
.github/workflows/   ci.yml: the checks every PR runs
.claude/agents/      sd-project-conventions-supervisor: judges what the checks can't
.claude/skills/      Claude Code skills for this repo (/sd-docs-translate, /sd-new-mod)
.claude/hooks/       gates-stop.mjs: sends Claude Code back once when a gate fails; no-merge.mjs: refuses to merge a PR
package.json         dev tooling only (eslint, typescript, markdownlint): the mods don't use Node
journal/             YYYY-journal.md: the running log (see Journaling)
temp/, tmp/          ignored scratch space; never commit them
```

## Herdr basics

- Herdr's home is `~/.config/herdr-app/` (on Windows, `%USERPROFILE%\.config\herdr-app\`): `mods/`, `layouts/`, `keys.json`, `data/<mod>/` (a mod's localStorage, `store-*.json`, and its own files).
- A mod is a folder with `mod.json` (`place`, `title`, optionally `cloned_from`) and `main.js`. It's JavaScript on Herdr's runtime: imports from `gpui-kit`, `gpui-base` and `herdr`. Herdr writes the editor typings (`gpui-kit.d.ts`, `jsconfig.json`) into the folder. They are generated and ignored by git.
- A layout is a JSON tree of rows, columns and blocks. A block's `content.mod` names a mod and `content.props` configures it. The layout's name is its file name (`Sensei.json` gives `Sensei`).
- Keys for one layout go in a `layout:<Name>` section of `~/.config/herdr-app/keys.json`.
- Useful commands: `herdr-app check <mod dir>` (loads a mod once and reports errors), `herdr-app status`, `herdr-app do layout.switch --name Sensei`, and `herdr-app do <mod>.<command>`.

## Mod conventions

- **The folder name is the mod id.** Every name the mod puts into the shared world starts with that id: shared-state keys (`agents-spaces.fills`), commands (`agents-spaces.next`), data folders (`data/agents-spaces/...`). Per-machine files are named `~/.config/herdr-<id>.json`.
- **Renaming a mod is a migration.** Read the old file and keys as a fallback, and don't delete them. See how `agents-spaces` takes over `space-folders` in `folders.js` (`OLD_FILE`) and `agents.js` (`OLD_RECORD`, `importAges`).
- **Never edit Herdr's built-in mods** (`sheet-side`, `workspace-chrome`, ...). Herdr rewrites them at every start. Clone one into `mods/<id>/` (`cloned_from` in `mod.json`) and change the clone.
- A mod that runs shell commands uses `exec("sh", ...)`, often `{ on: machine }` for remote machines. Keep those commands POSIX `sh`: they run on Linux and macOS hosts, and on Windows through Git for Windows' `sh`.
- Keep a mod's docs in `docs/<id>/`. A `README.md` says what it does and how to customise it. A `RECIPE.md` is the precise spec: what you see, how it behaves, what it's built from, what to watch out for, and when it's done. Update the RECIPE whenever behaviour changes ([docs-follow-code](docs/gates/docs-follow-code.md) checks that you did).
- Code that came from elsewhere keeps its license and notice. See `mods/agents-spaces/NOTICE` and `docs/agents-spaces/CREDITS.md`.

## Definition of done

A change is done when all of this is true. The gates in [docs/gates/](docs/gates/README.md) check most of it and block the PR.

1. **It works**, checked against the "Done when" list in the mod's `RECIPE.md`. Say so if you couldn't run it in herdr-app.
2. **Docs match.** The mod's RECIPE describes the new behaviour, and its README does too if a user would notice.
3. **Tests match.** `tests/js/<id>/` covers the logic you changed.
4. **The journal** has an entry, and TODOs your work finished are ticked.
5. **`npm run check` passes**, and so does `npm run test:install` if you changed an installer, its tests or a layout.
6. **The supervisor has looked.** Claude Code: run the `sd-project-conventions-supervisor` subagent after changing a mod, layout, script or check, and before pushing or opening a PR. Other agents: follow `.claude/agents/sd-project-conventions-supervisor.md` yourself.

If docs, tests or the journal really don't need a change, write a waiver with the reason in the commit message, for example `Docs-not-needed: <id> - <reason>`. If you aren't committing, tell the user the waiver line instead. Never edit a doc or test only to satisfy a gate, and never weaken a check to make it pass.

**A new mod** starts with `npm run new:mod -- <id> "<Title>"` (Claude Code: `/sd-new-mod`), which creates its docs and first test with it.

## Development loop

1. Install once with `scripts\windows\install.ps1` (or `scripts/macos/install.sh`). It junctions (symlinks on macOS) every `mods/<id>` that has a `mod.json` into Herdr's `mods/`, and copies the layouts.
2. Edit the mod in this repo. **Herdr doesn't reload a junctioned or symlinked mod when its files change.** Restart herdr-app, or run the install again, to load the new version.
3. Run `herdr-app check ~/.config/herdr-app/mods/<id>` before calling anything done.
4. Layout files are **copied**, not linked: after editing `layouts/*.json`, run the install script again (or copy the file), then `layout.switch`.
5. Check behaviour against the "Done when" list in the mod's `RECIPE.md`.

## Platform notes

- **Windows PowerShell 5.1 reads a `.ps1` file without a BOM as ANSI.** Keep every `.ps1` and `.cmd` ASCII-only: no typographic quotes, dashes or emoji. Scripts must run on both 5.1 and PowerShell 7.
- Line endings follow `.gitattributes`: LF everywhere, CRLF for `.ps1` and `.cmd`. A CR in a `sh` script (`fetch-icon`, `*.sh`) breaks it.
- On Windows, link folders with **NTFS junctions** (`New-Item -ItemType Junction`). They need neither admin rights nor Developer Mode. Git Bash's `ln -s` silently copies. Herdr's home (C:) and the repo may be on different drives, so layouts are copied, not hard-linked.
- Removing a junction must remove only the link: `[System.IO.Directory]::Delete($path)` on the reparse point. Never use a recursive delete, which can follow the link into its target.
- **No person has run the macOS scripts on a Mac yet.** Their test (`tests/install/macos.test.sh`) passed on GitHub's macOS runners on 2026-12-20, but CI no longer runs it, so later changes are untested until someone with a Mac runs `npm run test:install`. If you change them without a Mac, say so in the PR. Keep them close to the Windows flow, in bash 3.2-compatible bash. Fixes from macOS users come in by PR.

## Language

- **Everything committed is written in English:** docs, `AGENTS.md`, READMEs, the journal, code comments, commit messages, PR titles and descriptions.
- When you get text in another language (a note, a doc, a pasted spec), translate it into English before it goes into the repo. Keep code, identifiers, commands, paths, URLs, quoted UI strings and names as they are, and keep the meaning and detail.
- Claude Code: run `/sd-docs-translate` (`.claude/skills/sd-docs-translate/`). It finds what isn't English and translates it with one subagent per file. Other agents: do the same by hand.
- Before you finish a task, run `npm run check:english`. CI's `docs-gate` runs it on every PR. **It catches only non-Latin scripts** (Cyrillic, Greek, CJK, ...). Text in other Latin-script languages passes it, so checking for those is your job.

## Checks

Every PR runs `.github/workflows/ci.yml`. Run the same checks locally before you push (Node 22 or newer):

```sh
npm ci            # once, and after package.json changes
npm run check     # everything below except test:install
```

| CI job | Local command | What it checks |
| :--- | :--- | :--- |
| `docs-gate` | `npm run check:english` | No non-Latin text in any tracked file |
| `repo` | `npm run check:repo` (+ `shellcheck` in CI) | JSON parses; layouts use only mods we or herdr-app have; keys files fit their layout; `.ps1` files are ASCII; no emails, IPs or home paths in `journal/` and `docs/`; nothing generated or scratch committed; workflows pin actions to a commit |
| `gates` | `npm run check:gates` | Mods are complete, and their docs, tests and journal move with their code; nothing unexpected at the top of the repo: see [docs/gates/](docs/gates/README.md) |
| `secrets` | `npm run check:secrets` | gitleaks finds no secrets in any commit, or in files not yet committed. Run it **before you push**: the repo is public, so CI is too late |
| `lint` | `npm run lint` | ESLint (correctness, not style); `typecheck` against herdr-app's published API; markdownlint |
| `test-js` | `npm test` | Unit tests of the mods' logic (`tests/js/<id>/`), with herdr's runtime modules stubbed (`tests/stubs/`), and of the gates (`tests/checks/`) |
| none, local only | `npm run test:install` | The installer for the computer you're on, in a throwaway home. On Windows: PowerShell 5.1, plus PowerShell 7 and PSScriptAnalyzer if they're installed. **Run it before a PR that changes `scripts/windows/`, `scripts/macos/`, `tests/install/` or `layouts/`** |

- **Typecheck:** `tests/herdr-api.version` pins the herdr-app tag whose typings (`api/released/*.d.ts`) the mods are checked against. When herdr-app updates, bump that tag and update `tests/herdr-builtin-mods.txt` (herdr-app's `defaults/mods` at the tag) in the same PR, then fix what breaks. `tests/typecheck-baseline.txt` lists known, harmless errors in inherited code. A new error fails the check. After you fix one, run `node tests/tools/typecheck.mjs --update`. Never add an error to the baseline to make it pass.
- **New files at the top of the repo** fail `repo-layout` until someone decides. A tool's cache or output goes in `.gitignore`; something the project needs goes in `tests/checks/layout-allow.txt` and the map above.
- **Secrets:** if one is found and it was ever pushed, tell the user to revoke it first: deleting it from the code doesn't take it back. If it was never pushed, take it out of the files, and out of any local commit, before pushing. Never add to `.gitleaksignore` without the user's agreement.
- **Actions** are pinned by commit, with the version in a comment. Dependabot updates both. Dependabot doesn't cover gitleaks: update `tests/gitleaks.json` by hand, version and checksums.
- **The supervisor runs locally only**, in your own Claude Code session, so it needs no token. No script in CI replaces it.
- **Unit tests:** add tests for logic you change in a mod. If a mod imports a new name from `herdr`, `gpui-kit` or `gpui-base`, add it to the stubs.
- The installer tests never touch the real `~/.config/herdr-app` and never talk to a running herdr-app.

## Git

- Remote: `Demon-DK/herdr-sensei-deck`. Branch off `main` and open a PR to `main` on that repo. Never push to anyone else's repo.
- **Agents never merge a pull request, even when asked.** The user merges, by hand, in GitHub's UI. That includes auto-merge, the API and asking a bot to do it. Finish with the PR's link and the state of its checks, and don't offer to merge. In Claude Code a hook refuses the commands; don't work around it.
- Commit or push only when the user asks.
- Never commit `temp/`, `tmp/`, secrets, or generated mod typings.

## Journaling (AI agents' memory)

- Keep a running log of major decisions, bugs fixed and next steps in `journal/YYYY-journal.md`, using the current year (e.g. `journal/2026-journal.md`).
- At the end of a significant task, append a dated entry: **what changed**, **why**, **by which agent** (tool and model), and any **open TODOs**.
- **Always read the latest entries in the current year's journal when you resume work on a feature.**
- Newest entries go at the bottom. Start each one with `## YYYY-MM-DD - <short title>` and an `**Agent:**` line, then `### What changed`, `### Why` and `### Open TODOs`. Keep it short: link files rather than pasting them.
- **Security:** this journal is committed to a public repo. Never include secrets, API keys, tokens, passwords, internal URLs, IPs, or personal user data (names, emails, local user paths: write `~` or `%USERPROFILE%`).
