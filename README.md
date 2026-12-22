# Sensei deck for Herdr

[![ci](https://github.com/Demon-DK/herdr-sensei-deck/actions/workflows/ci.yml/badge.svg)](https://github.com/Demon-DK/herdr-sensei-deck/actions/workflows/ci.yml)

A custom deck for the [Herdr](https://herdr.dev) desktop app, built on the herdr-app / herdr-core stack. It's one layout, **Sensei**, and a growing set of mods that turn Herdr's sidebar and panels into a place to run and watch many coding agents at once.

![The Sensei deck](images/sensei-deck-preview.png)

## Mods

| Mod | State | What it does |
| :--- | :--- | :--- |
| [agents-spaces](docs/agents-spaces/README.md) | active | Herdr's sidebar with colored, foldable, rule-based folders. It groups machines and VMs, shows every space's agents (status, time, tabs) under its name, adds rail badges, and greys spaces that have gone quiet |
| agents-usage | planned | not started yet |

More mods will join as the deck grows. Each mod has its own docs in [`docs/<mod>/`](docs/).

## Install

You need [herdr-app](https://herdr.dev) installed, and run at least once. For the one-liners, you also need [git](https://git-scm.com).

The installer looks for mods and layouts that are already linked into herdr-app (for example an older checkout of one of these mods) and asks before replacing any of them. Then it links the mods, copies the layouts, adds the layout's keys to `keys.json` (after making a backup), and switches herdr-app to **Sensei**. Add `-DryRun` (Windows) or `--dry-run` (macOS) to only see what it would do.

### Windows

Pick one of these:

- **One line in PowerShell** (clones to `%USERPROFILE%\herdr-sensei-deck`, or to `$env:SENSEI_DECK_DIR` if you set it):

  ```powershell
  irm https://raw.githubusercontent.com/Demon-DK/herdr-sensei-deck/main/scripts/windows/bootstrap.ps1 | iex
  ```

- **Clone, then double-click** `scripts\windows\install.cmd`.

- **Clone, then run it yourself:**

  ```powershell
  git clone https://github.com/Demon-DK/herdr-sensei-deck.git
  cd herdr-sensei-deck
  powershell -ExecutionPolicy Bypass -File scripts\windows\install.ps1            # add -DryRun to only look
  ```

Mods are linked with NTFS junctions, which need neither Admin rights nor Developer Mode. To do every step by hand, or to fix a broken install, see [docs/windows-install.md](docs/windows-install.md).

### macOS

> The macOS scripts were written without a Mac to test them on. If something doesn't work, please open an issue or, better, a PR.

```sh
curl -fsSL https://raw.githubusercontent.com/Demon-DK/herdr-sensei-deck/main/scripts/macos/bootstrap.sh | bash
```

or

```sh
git clone https://github.com/Demon-DK/herdr-sensei-deck.git ~/herdr-sensei-deck
~/herdr-sensei-deck/scripts/macos/install.sh            # add --dry-run to only look
```

Mods are symlinked into `~/.config/herdr-app/mods/`. Merging the keys needs `jq` (`brew install jq`); without it, the script prints the section for you to paste.

### Update

Run the same command again (or `git pull`, then the install script), then **restart herdr-app**. Herdr doesn't reload a linked mod when its files change.

### Uninstall

Run `install.ps1 -Uninstall` (Windows) or `install.sh --uninstall` (macOS). It removes only this repo's mod links, its copied layouts and its `keys.json` sections, asking first for each. Then pick another layout with `ctrl-shift-l`.

## Repository

```text
layouts/   Sensei.json (the layout) and Sensei.keys.json (its keys)
mods/      one folder per mod
docs/      each mod's docs, images, credits and licenses; gates/ (the repo's rules); windows-install.md
scripts/   windows/ and macos/ installers; dev/ (the new-mod scaffold)
tests/     the checks every PR runs, and the installer tests you run locally (see AGENTS.md, "Checks")
journal/   the development log
```

Working on the deck with an AI agent? [AGENTS.md](AGENTS.md) holds the rules.

## License

[MIT](LICENSE). Mods that started from someone else's work carry that work's license and credits in their own `docs/<mod>/` folder. See [docs/agents-spaces/CREDITS.md](docs/agents-spaces/CREDITS.md).
