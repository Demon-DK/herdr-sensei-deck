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
- [x] Replace `images/sensei-deck-preview.png` (for now a copy of the old space-folders preview) with a real screenshot of Sensei.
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

- [x] Push and open the first PR, so the jobs run on GitHub. The macOS test, shellcheck, PSScriptAnalyzer and pwsh 7 have only run there.
- [x] After that, make the six jobs required checks in branch protection for `main` (repo settings). Done for the four that matter; the two installer jobs were later removed from CI.
- [ ] Upstream drift check against herdr-app/herdr-core: skipped for now, by the user's choice. When herdr-app updates, bump `tests/herdr-api.version` and the built-in mods list by hand.
- [ ] Work down `tests/typecheck-baseline.txt` with JSDoc where it helps.

## 2026-12-22 - Gates and a conventions supervisor

**Agent:** Claude Code (Claude Opus 5.6)

### What changed

- `npm run check:gates` (`tests/checks/gates.mjs`, CI job `gates`): every mod has docs, a RECIPE, tests and table rows, and a mod's docs, tests and the journal change with its code. A waiver with a reason in a commit message is the way out. Every rule, and what enforces it, is in [docs/gates/](../docs/gates/README.md).
- `sd-project-conventions-supervisor` (`.claude/agents/`, on Sonnet) judges what scripts can't: whether docs, tests and waivers are right, and fixes docs and tests. It runs locally, in the agent's own session.
- Claude Code: a Stop hook sends the agent back once when uncommitted mod work fails a gate or an unexpected file appears, and shared settings allow the check commands.
- `npm run new:mod` and `/sd-new-mod` create a mod with its docs and first test.
- `repo-layout` gate: anything new at the top of the repo fails until it's ignored or listed in `tests/checks/layout-allow.txt`. Also catches nested dot folders and files over 1 MB.
- `npm run check:secrets` (CI job `secrets`) runs a pinned gitleaks over the whole history and the files not yet committed. The supervisor runs it before a push, because on a public repo CI is too late. Actions are pinned to commits, and `check:repo` keeps them so.
- `AGENTS.md` has a **Definition of done**. Added a PR template and monthly Dependabot updates.
- `images/sensei-deck-preview.png` now shows the current Sensei layout, with demo names. The user supplied it; its metadata says Claude may have created or edited it.
- A mod's tests now live in `tests/js/<id>/`. The tooling needs Node 22: `node --test` doesn't take glob patterns on Node 20, which the docs had promised.

### Why

- The user asked for a project that keeps itself in order as more mods arrive. Until now the rules were prose, and a mod without docs or tests passed every check.

### Decisions

- Scripts block; the supervisor only advises, because a model's verdict can vary.
- The supervisor doesn't run in CI. A workflow that commented on PRs was built and removed, by the user's choice: it needed a long-lived Claude token as a repo secret, and the local run does the same review and can fix what it finds.
- The installer tests left CI, by the user's choice: GitHub had no free macOS runner for 15 minutes on the first PR, and installer problems are best fixed by whoever hits them. `npm run test:install` runs them locally. Nobody working on the deck has a Mac, so changes to the macOS installer are now only shellchecked.
- No releases for now, by the user's choice: the installers keep following `main`.
- The design and its alternatives are in [docs/superpowers/specs/](../docs/superpowers/specs/2026-12-22-project-gates-design.md).
- In a trial, a change of the quiet-space limit with three false "refactor" waivers passed the gates, and the supervisor caught all three and the stale text.

### Open TODOs

- [x] In the ruleset for `main`, require the `gates` and `secrets` jobs. Done on 2026-12-22, after PR #2 was merged.
- [x] Check that CodeQL is on: the ruleset requires its results. It was off; its default setup is on since 2026-12-22, and the first scan of `main` had no alerts.
- [ ] Unit tests for `spaces.js`, `main.js` and `folder-views.js` in `agents-spaces`: they have none of their own.

## 2026-12-22 - Agents never merge pull requests

**Agent:** Claude Code (Claude Opus 5.6)

### What changed

- `AGENTS.md` ("Git"): only the user merges PRs, by hand in GitHub's UI, even if they ask an agent to do it.
- `.claude/hooks/no-merge.mjs` refuses merge commands in Claude Code: `gh`, the REST and GraphQL APIs, auto-merge, Dependabot comments and MCP tools.

### Why

- The user asked for it. A merge to `main` reaches everyone who installs the deck, so it stays a person's decision.

### Open TODOs

- [ ] The hook covers Claude Code only. A lock that holds for every agent needs a separate GitHub account for agents, and a required approval from the owner.

## 2026-12-28 - Highlight the session in front, not its space

**Agent:** Claude Code (Claude Opus 5.6)

### What changed

- `agents-spaces`: when the tab in front is listed under its space, its row has the highlight instead of the space's (`frontTab` in `spaces.js`), and the list scrolls to it. The space keeps the highlight with one tab, with its tabs folded away, and in the rail.
- First tests for `spaces.js` (`tests/js/agents-spaces/spaces.test.mjs`); they cover `frontTab` and which row the list scrolls to.

### Why

- The user asked for it: the highlight should show where you are.

### Open TODOs

- [x] Look at it in herdr-app after a restart: click between tabs, fold and unfold them. The user confirmed it on 2026-12-28.

## 2026-12-28 - New spaces are called `shell`

**Agent:** Claude Code (Claude Opus 5.6)

### What changed

- `agents-spaces`: every + in the sidebar makes its space with the name `shell` (`NEW_SPACE` in `folders.js`), which stays until someone renames it. Herdr's own ways to make a space keep the automatic name.
- First tests for `newSpaceIn`.

### Why

- The user asked for it: Herdr names a new space after its repo or folder, which under a sidebar folder often repeats the folder's name.

### Open TODOs

- [x] Look at it in herdr-app after a restart: a folder's, a machine's and the header's +, then a `cd` and a rename. The user tested it and confirmed it on 2026-12-28.

## 2026-12-28 - No worktree items in a space's right-click menu

**Agent:** Claude Code (Claude Opus 5.6)

### What changed

- `agents-spaces`: right-clicking a space shows Rename, Color and Close. New, Open and Remove worktree are gone, and so are the two `git` calls that decided whether to show them.
- The right-click opened Herdr's own `sheet-side` menu, although the mod had a copy of it. It now opens the copy (`SidebarMenu` in `menus.js`).
- Tests for both. The sidebar still reads git for branches, ahead/behind and worktrees under their checkout.

### Why

- The user asked for it: they don't want git items in that menu.

### Open TODOs

- [x] Look at it in herdr-app after a restart: right-click a space in a git repo, in a linked worktree and outside git; try Rename, a color and Close. The user tested it and confirmed it on 2026-12-28.
