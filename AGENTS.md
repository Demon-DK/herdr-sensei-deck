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
docs/windows-install.md   installing by hand on Windows, and troubleshooting
images/              repo-level images (the deck's preview in README)
scripts/windows/     install.ps1 (the real work), install.cmd (double-click), bootstrap.ps1 (irm | iex)
scripts/macos/       install.sh, bootstrap.sh (written without a Mac to test on; see below)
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
- Keep a mod's docs in `docs/<id>/`. A `README.md` says what it does and how to customise it. A `RECIPE.md` is the precise spec: what you see, how it behaves, what it's built from, what to watch out for, and when it's done. Update the RECIPE whenever behaviour changes.
- Code that came from elsewhere keeps its license and notice. See `mods/agents-spaces/NOTICE` and `docs/agents-spaces/CREDITS.md`.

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
- **The macOS scripts have not been run on a Mac.** Keep them close to the Windows flow and plain POSIX/bash. Fixes from macOS users come in by PR.

## Git

- Remote: `Demon-DK/herdr-sensei-deck`. Branch off `main` and open a PR to `main` on that repo. Never push to anyone else's repo.
- Commit or push only when the user asks.
- Never commit `temp/`, `tmp/`, secrets, or generated mod typings.

## Journaling (AI agents' memory)

- Keep a running log of major decisions, bugs fixed and next steps in `journal/YYYY-journal.md`, using the current year (e.g. `journal/2026-journal.md`).
- At the end of a significant task, append a dated entry: **what changed**, **why**, **by which agent** (tool and model), and any **open TODOs**.
- **Always read the latest entries in the current year's journal when you resume work on a feature.**
- Newest entries go at the bottom. Start each one with `## YYYY-MM-DD - <short title>` and keep it short: link files rather than pasting them.
- **Security:** this journal is committed to a public repo. Never include secrets, API keys, tokens, passwords, internal URLs, IPs, or personal user data (names, emails, local user paths: write `~` or `%USERPROFILE%`).
