# 2026 journal

The running log of decisions, fixes and next steps. Rules are in [AGENTS.md](../AGENTS.md#journaling-ai-agents-memory). Newest entries go at the bottom.

## 2026-12-20 - Repo set up; space-folders moved in as the agents-spaces mod

**Agent:** Claude Code (Claude Opus 5.5)

### What changed

- Set up the repo. `AGENTS.md` is the single source of truth (`CLAUDE.md` imports it). Added `.gitattributes` (LF; CRLF for `.ps1`/`.cmd`; `fetch-icon` must stay LF), `.editorconfig`, and an MIT `LICENSE`.
- `.gitignore`: removed the line that ignored `.gitignore` itself (it was never committed) and the comments copied from another project. It now ignores herdr's generated `mods/**/jsconfig.json` and `*.d.ts`.
- Moved the mod from the `herdr-space-folders` fork into `mods/agents-spaces/`. Every id went from `space-folders` to `agents-spaces`: shared-state keys, commands (`agents-spaces.next/prev/machines`), the icon folder `data/agents-spaces/icons`, and the per-machine file `~/.config/herdr-agents-spaces.json`. The generated `gpui-kit.d.ts` and `jsconfig.json` were not copied.
- Migration, in the mod itself, so it works on every machine and OS:
  - `folders.js` reads `~/.config/herdr-space-folders.json` while the new file doesn't exist. The first save writes the new file; the old one is kept.
  - `agents.js` `importAges()` takes the agents' ages from `data/space-folders/` (then `data/sheet-side/`) once.
  - Shared `space-folders.states/.changed` are read as a fallback.
  - Folder icons are fetched again. Small UI preferences (folded tabs, idle open) start fresh.
- `layouts/Sensei.json` is the latest live `Demon.json` (card sidebar, Agents hidden, five-day quiet spaces), with its blocks pointed at `agents-spaces`. Its keys are in `layouts/Sensei.keys.json` (`layout:Sensei`).
- Docs:
  - `docs/agents-spaces/`: the old README (cleaned up) and RECIPE (renamed, plus the layout and migration), `CREDITS.md`, `LICENSE-jankeesvw`, and images.
  - `mods/agents-spaces/NOTICE` and `LICENSE-APACHE` cover the code from Herdr's `sheet-side`.
  - `docs/windows-install.md` is the manual Windows install, from earlier notes.
- Scripts:
  - `scripts/windows/install.ps1` scans links, asks before removing foreign ones, puts away layouts that would break, junctions the mods, copies the layouts, merges the keys, runs checks and switches the layout. It has `-DryRun`, `-Yes`, `-Uninstall`, `-NoKeys` and `-NoSwitch`.
  - `install.cmd` (double-click) and `bootstrap.ps1` (`irm | iex`).
  - `scripts/macos/install.sh` and `bootstrap.sh` follow the same flow. **They are untested.**

### Why

- The layout work outgrew one mod per repo. The Sensei deck is the home for the layout and several mods (agents-spaces now, agents-usage next).
- Licensing: the repo is MIT under our own name. jankeesvw's MIT license and credits sit with the mod they apply to. The Apache 2.0 notice stays with the code cloned from Herdr's `sheet-side`.

### Open TODOs

- [x] The user runs `install.ps1 -DryRun`, then the real install, to verify the switch from the old `space-folders` junction to `agents-spaces`, and that folders and agents' ages carry over.
- [ ] Replace `images/sensei-deck-preview.png` (for now a copy of the old space-folders preview) with a real screenshot of Sensei.
- [ ] A macOS user tests `scripts/macos/*.sh`.
- [ ] Decide on the old `herdr-space-folders` fork: archive it, or point its README here.
- [ ] Start `agents-usage`: define its scope, add `mod.json`, and add its place in `Sensei.json`.

## 2026-12-20 - Install verified; choice for layouts that would break

**Agent:** Claude Code (Claude Opus 5.5)

### What changed

- The user ran the Windows installer for real. The old `space-folders` junction was swapped for `agents-spaces`, Sensei is in use, and the user reports that everything works after a reload. That closes the first TODO above.
- `install.ps1` and `install.sh`: a layout that needs mods that won't be there now gets a choice, **[B]ackup** (rename to `.bak-<stamp>`, the default and what `-Yes` does), **[d]elete** or **[k]eep**, instead of a yes/no rename.

### Why

- The user asked for it. Deleting is simpler when the new layout replaces the old one outright.

### Open TODOs

- Still open from the entry above: the preview screenshot, the macOS test, the old fork's fate, and agents-usage.

## 2026-12-20 - CI checks on every PR; English-only rule

**Agent:** Claude Code (Claude Opus 5.5)

### What changed

- `.github/workflows/ci.yml` runs six jobs on every PR and on `main`:
  - `docs-gate`: `tests/checks/check-english.mjs` flags non-Latin text in any tracked file.
  - `repo`: `tests/checks/check-repo.mjs` and shellcheck.
  - `lint`: ESLint, a typecheck against herdr-app's published API, and markdownlint.
  - `test-js`: 18 unit tests of the mod's logic, with `herdr` and `gpui-kit` stubbed in `tests/stubs/`.
  - `install-windows`: PSScriptAnalyzer, then `tests/install/windows.test.ps1` in PowerShell 5.1 and 7.
  - `install-macos`: `tests/install/macos.test.sh`.
- `AGENTS.md` has new **Language** and **Checks** sections. The `/sd-docs-translate` skill (`.claude/skills/`) translates with one subagent per file.
- Tooling: `package.json` holds dev dependencies only. `tests/herdr-api.version` pins herdr-app `v0.1.21` for the typings. `tests/herdr-builtin-mods.txt` lists the mods herdr-app ships.
- Journal entries now use `###` headings. markdownlint flagged the bold labels.

### Why

- The user asked for PR checks, and GitHub Actions is free for public repos. The macOS installer now gets a real run on every PR, on GitHub's macOS runner.

### Decisions

- **Typecheck:** 617 errors at first. 591 were "implicitly any" in untyped JS, so `noImplicitAny` is off. The other 26 are cases TypeScript can't infer (spreading `shared()`, which herdr types as `unknown`; `reduce` seeded with `null`), mostly in code inherited from Herdr's `sheet-side`. They went into `tests/typecheck-baseline.txt`, not into per-line suppressions. A new error fails the check.
- **English gate:** it catches only non-Latin scripts. Agents and the skill handle Latin-script languages.
- Each gate was shown to fail on a deliberate breakage. That showed the `rule()` tests missed partial-name matches, so a test for that was added.

### Open TODOs

- [ ] Push and open the first PR, so the jobs run on GitHub. The macOS test, shellcheck, PSScriptAnalyzer and pwsh 7 have only run there.
- [ ] After that, make the six jobs required checks in branch protection for `main` (repo settings).
- [ ] Upstream drift check against herdr-app/herdr-core: skipped for now, by the user's choice. When herdr-app updates, bump `tests/herdr-api.version` and the built-in mods list by hand.
- [ ] Work down `tests/typecheck-baseline.txt` with JSDoc where it helps.
