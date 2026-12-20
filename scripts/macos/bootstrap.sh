#!/usr/bin/env bash
# Get (or update) the Sensei deck and install it into herdr-app, in one line:
#
#   curl -fsSL https://raw.githubusercontent.com/Demon-DK/herdr-sensei-deck/main/scripts/macos/bootstrap.sh | bash
#
# UNTESTED: written without a Mac to run it on. Fixes welcome by PR.
# The repo goes to $SENSEI_DECK_DIR, by default ~/herdr-sensei-deck. Options for install.sh can
# follow:  ... | bash -s -- --dry-run

set -euo pipefail
REPO_URL="https://github.com/Demon-DK/herdr-sensei-deck.git"
DIR="${SENSEI_DECK_DIR:-$HOME/herdr-sensei-deck}"

command -v git >/dev/null || { echo "git is needed (xcode-select --install) - run this again after." >&2; exit 1; }

if [ -d "$DIR/.git" ]; then
  echo "Updating $DIR"; git -C "$DIR" pull --ff-only
else
  echo "Cloning into $DIR"; git clone "$REPO_URL" "$DIR"
fi

exec bash "$DIR/scripts/macos/install.sh" "$@"
