#!/usr/bin/env bash
# Install or update the Sensei deck (layouts and mods) into herdr-app on macOS (and Linux).
#
# UNTESTED: written without a Mac to run it on, following scripts/windows/install.ps1.
# If something is off, please fix it and send a PR.
#
#   scripts/macos/install.sh [--dry-run] [--yes] [--no-switch] [--no-keys] [--uninstall] [--layout NAME]
#
# 1. Lists linked (symlinked) mods and layouts in ~/.config/herdr-app, and layouts that use a mod
#    that will not be there.
# 2. Asks before removing each link that points outside this repo (only the link goes) and before
#    putting away layouts that would break.
# 3. Symlinks every mods/<id> of this repo that has a mod.json into herdr-app's mods folder.
# 4. Copies layouts/*.json into herdr-app's layouts folder.
# 5. Merges layouts/<Name>.keys.json into ~/.config/herdr-app/keys.json with jq (after a backup);
#    without jq it prints the section to paste.
# 6. Runs `herdr-app check` on each mod and switches the running herdr-app to the layout.

set -euo pipefail

LAYOUT="Sensei"; DRY=0; YES=0; SWITCH=1; KEYS=1; UNINSTALL=0
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY=1 ;;
    --yes|-y) YES=1 ;;
    --no-switch) SWITCH=0 ;;
    --no-keys) KEYS=0 ;;
    --uninstall) UNINSTALL=1 ;;
    --layout) shift; LAYOUT="$1" ;;
    -h|--help) sed -n '2,18p' "$0"; exit 0 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done

REPO="$(cd "$(dirname "$0")/../.." && pwd -P)"
HERDR="$HOME/.config/herdr-app"
MODS="$HERDR/mods"; LAYOUTS="$HERDR/layouts"; KEYSFILE="$HERDR/keys.json"
STAMP="$(date +%Y%m%d-%H%M%S)"

c_step=$'\033[36m'; c_good=$'\033[32m'; c_warn=$'\033[33m'; c_off=$'\033[0m'
step() { printf '\n%s== %s%s\n' "$c_step" "$1" "$c_off"; }
info() { printf '   %s\n' "$1"; }
good() { printf '   %s%s%s\n' "$c_good" "$1" "$c_off"; }
warn() { printf '   %s%s%s\n' "$c_warn" "$1" "$c_off"; }

confirm() {
  if [ "$DRY" = 1 ]; then info "[dry run] would ask: $1"; return 1; fi
  if [ "$YES" = 1 ]; then info "$1 -> yes (--yes)"; return 0; fi
  local a; read -r -p "   $1 [y/N] " a </dev/tty || a=""
  case "$a" in y|Y|yes|YES) return 0 ;; *) return 1 ;; esac
}

# Where a symlink points, resolved; empty when it's broken.
resolve() { (cd "$1" 2>/dev/null && pwd -P) || true; }
in_repo() { case "$1" in "$REPO"|"$REPO"/*) return 0 ;; *) return 1 ;; esac; }
layout_mods() { grep -o '"mod"[[:space:]]*:[[:space:]]*"[^"]*"' "$1" | sed 's/.*"\([^"]*\)"$/\1/' | sort -u; }

our_mods=(); for d in "$REPO"/mods/*/; do [ -f "$d/mod.json" ] && our_mods+=("$(basename "$d")"); done
our_layouts=(); for f in "$REPO"/layouts/*.json; do case "$f" in *.keys.json) ;; *) our_layouts+=("$(basename "$f")") ;; esac; done
our_keys=(); for f in "$REPO"/layouts/*.keys.json; do [ -f "$f" ] && our_keys+=("$f"); done

printf '%sSensei deck installer%s\n' "$c_step" "$c_off"
info "repo:  $REPO"; info "herdr: $HERDR"
info "mods:    ${our_mods[*]:-(none)}"; info "layouts: ${our_layouts[*]}"
[ "$DRY" = 1 ] && warn "DRY RUN: nothing will be changed."
[ "$DRY" = 1 ] || mkdir -p "$MODS" "$LAYOUTS"

contains() { local x="$1"; shift; for y in "$@"; do [ "$x" = "$y" ] && return 0; done; return 1; }

if [ "$UNINSTALL" = 1 ]; then
  step "Uninstall"
  for p in "$MODS"/*; do
    [ -L "$p" ] || continue
    t="$(resolve "$p")"
    if [ -n "$t" ] && in_repo "$t" && confirm "Remove mod link $(basename "$p") -> $t?"; then rm "$p"; good "removed $(basename "$p")"; fi
  done
  for l in "${our_layouts[@]}"; do
    [ -e "$LAYOUTS/$l" ] && confirm "Remove layout $l?" && rm "$LAYOUTS/$l" && good "removed $l"
  done
  if [ "$KEYS" = 1 ] && [ -f "$KEYSFILE" ] && command -v jq >/dev/null; then
    for k in "${our_keys[@]}"; do
      for name in $(jq -r 'keys[]' "$k"); do
        if jq -e --arg n "$name" 'has($n)' "$KEYSFILE" >/dev/null && confirm "Remove $name from keys.json?"; then
          cp "$KEYSFILE" "$KEYSFILE.bak-$STAMP"
          jq --arg n "$name" 'del(.[$n])' "$KEYSFILE" > "$KEYSFILE.tmp" && mv "$KEYSFILE.tmp" "$KEYSFILE"
          good "removed $name from keys.json"
        fi
      done
    done
  fi
  good "Done. Switch herdr-app to another layout with its layout switcher."
  exit 0
fi

step "1. Linked mods and layouts in herdr-app"
remove=(); found=0
for p in "$MODS"/* "$LAYOUTS"/*; do
  [ -L "$p" ] || continue
  found=1; t="$(resolve "$p")"; raw="$(readlink "$p")"
  name="$(basename "$(dirname "$p")")/$(basename "$p")"
  if [ -z "$t" ] && [ ! -e "$p" ]; then warn "broken   $name -> $raw"; remove+=("$p")
  elif [ -n "$t" ] && in_repo "$t"; then good "ours     $name -> $raw"
  else warn "other    $name -> $raw"; remove+=("$p"); fi
done
[ "$found" = 1 ] || info "no linked mods or layouts"

mods_after=("${our_mods[@]}")
for d in "$MODS"/*; do
  [ -d "$d" ] || [ -L "$d" ] || continue
  contains "$d" "${remove[@]:-}" && continue
  mods_after+=("$(basename "$d")")
done

broken=()
for f in "$LAYOUTS"/*.json; do
  [ -f "$f" ] || continue
  contains "$(basename "$f")" "${our_layouts[@]}" && continue
  missing=""
  for m in $(layout_mods "$f"); do contains "$m" "${mods_after[@]}" || missing="$missing $m"; done
  if [ -n "$missing" ]; then warn "layout $(basename "$f") uses mod(s) that will not be installed:$missing"; broken+=("$f"); fi
done

step "2. Clean up old links and layouts"
[ ${#remove[@]} -eq 0 ] && [ ${#broken[@]} -eq 0 ] && info "nothing to clean up"
for p in "${remove[@]:-}"; do
  [ -n "$p" ] || continue
  if confirm "Remove link $(basename "$p") -> $(readlink "$p")? Only the link goes."; then rm "$p"; good "removed link $(basename "$p")"; fi
done
for f in "${broken[@]:-}"; do
  [ -n "$f" ] || continue
  n="$(basename "$f")"
  if [ "$DRY" = 1 ]; then info "[dry run] would ask: layout $n: [B]ackup / [d]elete / [k]eep"; continue; fi
  if [ "$YES" = 1 ]; then a=b; else read -r -p "   Layout $n needs mods that won't be there: [B]ackup (rename to $n.bak-$STAMP) / [d]elete / [k]eep? " a </dev/tty || a=""; fi
  case "$a" in
    d|D|delete) rm "$f"; good "deleted $n" ;;
    k|K|keep) info "kept $n (it won't load until it has its mods)" ;;
    *) mv "$f" "$f.bak-$STAMP"; good "renamed $n -> $n.bak-$STAMP" ;;
  esac
done

if [ "$DRY" = 1 ]; then
  step "Would then"
  for m in "${our_mods[@]}"; do info "symlink mods/$m -> $REPO/mods/$m"; done
  for l in "${our_layouts[@]}"; do info "copy layouts/$l"; done
  [ "$KEYS" = 1 ] && for k in "${our_keys[@]}"; do info "merge $(basename "$k") into keys.json"; done
  [ "$SWITCH" = 1 ] && info "switch herdr-app to $LAYOUT"
  good "Dry run done. Run again without --dry-run to install."
  exit 0
fi

step "3. Link mods"
linked=()
for m in "${our_mods[@]}"; do
  dest="$MODS/$m"; src="$REPO/mods/$m"
  if [ -L "$dest" ]; then
    if [ "$(resolve "$dest")" = "$src" ]; then good "mods/$m already linked"; linked+=("$dest"); continue; fi
    warn "mods/$m is a link to $(readlink "$dest"), which you kept; not linking it."; continue
  fi
  if [ -e "$dest" ]; then mv "$dest" "$dest.bak-$STAMP"; warn "mods/$m was a real folder: renamed to $m.bak-$STAMP"; fi
  ln -s "$src" "$dest"; good "mods/$m -> $src"; linked+=("$dest")
done

step "4. Copy layouts"
for l in "${our_layouts[@]}"; do
  dest="$LAYOUTS/$l"
  if [ -f "$dest" ]; then
    if cmp -s "$dest" "$REPO/layouts/$l"; then good "layouts/$l up to date"; continue; fi
    cp "$dest" "$dest.bak-$STAMP"; info "backed up the old one to $l.bak-$STAMP"
  fi
  cp "$REPO/layouts/$l" "$dest"; good "layouts/$l copied"
done

step "5. Keys"
if [ "$KEYS" = 0 ]; then info "skipped (--no-keys)"
elif [ ${#our_keys[@]} -eq 0 ]; then info "no *.keys.json in layouts"
elif ! command -v jq >/dev/null; then
  warn "jq isn't installed (brew install jq). Add these sections to $KEYSFILE by hand:"
  for k in "${our_keys[@]}"; do cat "$k"; done
else
  [ -f "$KEYSFILE" ] || echo '{}' > "$KEYSFILE"
  for k in "${our_keys[@]}"; do
    merged="$(jq -s '.[0] * .[1]' "$KEYSFILE" "$k")"
    if [ "$merged" = "$(jq . "$KEYSFILE")" ]; then good "$(basename "$k") up to date"; continue; fi
    jq -c . "$k" | while read -r line; do info "$line"; done
    if confirm "Write $(basename "$k") into keys.json?"; then
      cp "$KEYSFILE" "$KEYSFILE.bak-$STAMP"
      printf '%s\n' "$merged" > "$KEYSFILE"
      good "keys.json updated (backup: keys.json.bak-$STAMP)"
    fi
  done
fi

step "6. Check and switch"
if ! command -v herdr-app >/dev/null; then
  warn "herdr-app is not on PATH: skipping checks. Open herdr-app and pick $LAYOUT under Settings > Look."
else
  for d in "${linked[@]:-}"; do
    [ -n "$d" ] || continue
    if out="$(herdr-app check "$d" 2>&1)"; then good "check $(basename "$d"): ok"; else warn "check $(basename "$d") failed:"; echo "$out"; fi
  done
  if [ "$SWITCH" = 0 ]; then info "not switching (--no-switch)"
  elif herdr-app status >/dev/null 2>&1; then
    if out="$(herdr-app "do" layout.switch --name "$LAYOUT" 2>&1)"; then good "switched to $LAYOUT  $out"; else warn "layout.switch failed:"; echo "$out"; fi
  else
    warn "herdr-app isn't running. Start it, then run: herdr-app do layout.switch --name $LAYOUT"
  fi
fi

echo
good "Done."
info "Herdr doesn't reload a symlinked mod when its files change: restart herdr-app after a git pull."
