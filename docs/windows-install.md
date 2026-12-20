# Installing the Sensei deck on Windows by hand

`scripts\windows\install.ps1` does all of this for you (see the [README](../README.md#install)). This page shows what it does, so you can do it yourself or fix a broken install.

## 1. Before you start

- **Use a regular (non-Admin) PowerShell window**, so that `$env:USERPROFILE` is your own profile (`C:\Users\<you>`).
- **Link the mod folder, not the repo.** Each mod is in `mods\<id>\`. The folder you link into Herdr must have the mod's `mod.json` and `.js` files directly inside it.
- **Don't use `ln -s` in Git Bash.** On Windows it quietly copies the folder by default instead of linking it, so later edits and `git pull` updates won't show up. Use NTFS **junctions** from PowerShell instead. They need neither Admin rights nor Developer Mode.

## 2. Set the variables

Run this from the repository root:

```powershell
$RepoRoot    = (Get-Location).Path
$HerdrConfig = Join-Path $env:USERPROFILE ".config\herdr-app"
$ModName     = "agents-spaces"
$LayoutName  = "Sensei"
```

## 3. Link the mod (a junction)

```powershell
New-Item -ItemType Directory -Force -Path (Join-Path $HerdrConfig "mods"), (Join-Path $HerdrConfig "layouts") | Out-Null

$ModDest   = Join-Path $HerdrConfig "mods\$ModName"
$ModSource = Join-Path $RepoRoot "mods\$ModName"

# Removes only the link (if one is there), never what it points to.
if (Test-Path $ModDest) { [System.IO.Directory]::Delete($ModDest) }
New-Item -ItemType Junction -Path $ModDest -Target $ModSource

Get-Item $ModDest | Select-Object Name, LinkType, Target   # LinkType should be Junction
herdr-app check $ModDest                                   # loads the mod once and reports errors
```

If `$ModDest` is a real folder rather than a link, `Directory.Delete` refuses to remove it. Rename it first, for example to `agents-spaces.bak`.

To link every mod at once:

```powershell
Get-ChildItem (Join-Path $RepoRoot "mods") -Directory | Where-Object { Test-Path (Join-Path $_.FullName "mod.json") } | ForEach-Object {
    $dest = Join-Path $HerdrConfig "mods\$($_.Name)"
    if (Test-Path $dest) { [System.IO.Directory]::Delete($dest) }
    New-Item -ItemType Junction -Path $dest -Target $_.FullName
}
```

> **Fallback:** if `herdr-app` still says `no mod folder` although the junction is valid, try `Copy-Item -Recurse $ModSource $ModDest` to rule out a junction or path problem.

## 4. Install the layout and switch to it

Layouts are copied, not linked: Herdr's home (on C:) and the repo may be on different drives.

```powershell
Copy-Item (Join-Path $RepoRoot "layouts\$LayoutName.json") (Join-Path $HerdrConfig "layouts\$LayoutName.json") -Force
herdr-app do layout.switch --name $LayoutName     # herdr-app must be running; prints {"ok": true}
```

Afterwards, **Settings → Look** shows `Sensei` as **In use**.

## 5. Keys

Copy the `layout:Sensei` section of `layouts\Sensei.keys.json` into `%USERPROFILE%\.config\herdr-app\keys.json`, next to the `global` and `terminal` sections. That makes `alt-up` and `alt-down` follow the list, folders and all.

## 6. Updating

Run `git pull`, then **restart herdr-app**. Herdr doesn't reload a mod from a junctioned folder when files change. Copy the layout again if `layouts\Sensei.json` changed.

## 7. Troubleshooting

### `os error 10061` ("No connection could be made because the target machine actively refused it")

`herdr-app` is closed, or it left a stale socket file at `%USERPROFILE%\.config\herdr-app\herdr-app.sock`.

```powershell
Stop-Process -Name "herdr-app" -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path $HerdrConfig "herdr-app.sock") -Force -ErrorAction SilentlyContinue
herdr-app
herdr-app status     # once the window is open
```

### `no mod folder ~/.config/herdr-app/mods/<mod-name>`

- Check that `$ModSource` points to the folder that holds `mod.json`, not to the repo root.
- Check that `Test-Path $ModDest` returns `True`.

### Diagnostic commands

| Command | Purpose |
| :--- | :--- |
| `herdr-app status` | Show the active layout, the focused pane, and any mod errors |
| `herdr-app check <mod-folder>` | Load a mod once and report syntax or runtime errors |
| `herdr-app do layout.switch --name <name>` | Switch the running window to a layout |
| `Get-ChildItem $HerdrConfig\mods \| Where-Object LinkType \| Select-Object Name, Target` | List every linked mod and where it points |
