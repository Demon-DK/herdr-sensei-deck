#!/usr/bin/env bash
# Integration test for scripts/macos/install.sh, in a throwaway HOME (the twin of
# tests/install/windows.test.ps1). It seeds a fake herdr-app home (a foreign symlink, a layout that
# needs it, a keys.json) and runs the installer the way a user would. herdr-app is kept off PATH,
# and the real ~/.config/herdr-app is never touched. Needs jq (on GitHub's macOS runners).
#
#   bash tests/install/macos.test.sh

set -uo pipefail
# The checks are strings that ok() runs with eval, so their $vars expand there, not here
# (SC2016), and the variables they read look unused to shellcheck (SC2034).
# shellcheck disable=SC2016,SC2034

REPO="$(cd "$(dirname "$0")/../.." && pwd -P)"
INSTALL="$REPO/scripts/macos/install.sh"
TMP="$(mktemp -d)"; TMP="$(cd "$TMP" && pwd -P)"
FAKE="$TMP/home"; OUTSIDE="$TMP/outside-mod"; HERDR="$FAKE/.config/herdr-app"
FAILURES=0

ok() { if eval "$2"; then printf '  ok    %s\n' "$1"; else printf '  FAIL  %s\n' "$1"; FAILURES=$((FAILURES + 1)); fi; }

seed() {
  rm -rf "$FAKE" "$OUTSIDE"
  mkdir -p "$HERDR/mods/sheet-side" "$HERDR/layouts" "$OUTSIDE"
  echo "// an old mod somewhere else" > "$OUTSIDE/main.js"
  ln -s "$OUTSIDE" "$HERDR/mods/old-mod"
  echo '{ "id": "root", "content": { "mod": "old-mod" } }' > "$HERDR/layouts/Old.json"
  echo '{ "id": "root", "content": { "mod": "sheet-side" } }' > "$HERDR/layouts/main.json"
  echo '{ "global": { "alt-1": "space.select:1" } }' > "$HERDR/keys.json"
}

# Names, link targets and file checksums of the fake home.
snapshot() { (cd "$HERDR" && find . -print | sort | while read -r p; do
  if [ -L "$p" ]; then echo "$p -> $(readlink "$p")"; elif [ -f "$p" ]; then echo "$p $(cksum < "$p")"; else echo "$p/"; fi
done); }

OUT=""
run_install() {
  OUT="$(HOME="$FAKE" PATH="$CLEAN_PATH" bash "$INSTALL" "$@" 2>&1)"; CODE=$?
  printf '%s\n' "$OUT" | sed 's/^/      | /'
}

# PATH without herdr-app.
CLEAN_PATH=""
IFS=: read -r -a parts <<< "$PATH"
for d in "${parts[@]}"; do [ -x "$d/herdr-app" ] || CLEAN_PATH="${CLEAN_PATH:+$CLEAN_PATH:}$d"; done
trap 'rm -rf "$TMP"' EXIT

echo "== dry run changes nothing"
seed; before="$(snapshot)"
run_install --dry-run
ok "dry run exits 0" '[ "$CODE" = 0 ]'
ok "dry run reports the foreign symlink" 'grep -q "other *mods/old-mod" <<< "$OUT"'
ok "dry run reports the layout that would break" 'grep -q "Old.json uses mod(s) that will not be installed: *old-mod" <<< "$OUT"'
ok "a layout using a built-in mod is not reported" '! grep -q "main.json uses" <<< "$OUT"'
ok "the fake home is unchanged" '[ "$before" = "$(snapshot)" ]'

echo; echo "== install"
run_install --yes --no-switch
ok "install exits 0" '[ "$CODE" = 0 ]'
ok "the foreign symlink is removed" '[ ! -e "$HERDR/mods/old-mod" ] && [ ! -L "$HERDR/mods/old-mod" ]'
ok "the foreign symlink's target is untouched" '[ -f "$OUTSIDE/main.js" ]'
ok "the broken layout is put away as a backup" '[ ! -e "$HERDR/layouts/Old.json" ] && ls "$HERDR"/layouts/Old.json.bak-* >/dev/null 2>&1'
ok "a layout using a built-in mod is kept" '[ -f "$HERDR/layouts/main.json" ]'
ok "mods/agents-spaces links to the repo" '[ -L "$HERDR/mods/agents-spaces" ] && [ "$(cd "$HERDR/mods/agents-spaces" && pwd -P)" = "$REPO/mods/agents-spaces" ]'
ok "a mod folder without mod.json is not linked" '[ ! -e "$HERDR/mods/agents-usage" ]'
ok "Sensei.json is copied" 'cmp -s "$HERDR/layouts/Sensei.json" "$REPO/layouts/Sensei.json"'
ok "keys.json has layout:Sensei" '[ "$(jq -r ".\"layout:Sensei\".\"alt-down\"" "$HERDR/keys.json")" = "agents-spaces.next" ]'
ok "keys.json keeps its other sections" '[ "$(jq -r ".global.\"alt-1\"" "$HERDR/keys.json")" = "space.select:1" ]'
ok "keys.json was backed up" 'ls "$HERDR"/keys.json.bak-* >/dev/null 2>&1'

echo; echo "== install again changes nothing"
sleep 1; before="$(snapshot)"
run_install --yes --no-switch
ok "second install exits 0" '[ "$CODE" = 0 ]'
ok "the mod is already linked" 'grep -q "already linked" <<< "$OUT"'
ok "the layout is up to date" 'grep -q "Sensei.json up to date" <<< "$OUT"'
ok "the keys are up to date" 'grep -q "Sensei.keys.json up to date" <<< "$OUT"'
ok "nothing changed, no new backups" '[ "$before" = "$(snapshot)" ]'

echo; echo "== uninstall"
run_install --uninstall --yes
ok "uninstall exits 0" '[ "$CODE" = 0 ]'
ok "the mod link is gone" '[ ! -L "$HERDR/mods/agents-spaces" ]'
ok "the repo's mod is untouched" '[ -f "$REPO/mods/agents-spaces/mod.json" ]'
ok "Sensei.json is gone" '[ ! -e "$HERDR/layouts/Sensei.json" ]'
ok "layout:Sensei is gone from keys.json" '[ "$(jq "has(\"layout:Sensei\")" "$HERDR/keys.json")" = false ]'
ok "the other keys are kept" '[ "$(jq -r ".global.\"alt-1\"" "$HERDR/keys.json")" = "space.select:1" ]'

echo
if [ "$FAILURES" -gt 0 ]; then echo "$FAILURES check(s) failed."; exit 1; fi
echo "All checks passed."
