# Integration test for scripts\windows\install.ps1, in a throwaway profile.
#
# It points USERPROFILE at a temp folder, seeds a fake herdr-app home (a foreign junction, a
# layout that needs it, a keys.json), and runs the installer the way a user would. herdr-app is
# hidden from PATH, so a real herdr-app on this machine is never asked anything, and the real
# ~/.config/herdr-app is never touched.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File tests\install\windows.test.ps1
#   pwsh -NoProfile -File tests\install\windows.test.ps1
#
# Keep this file ASCII-only: Windows PowerShell 5.1 reads it as ANSI.

$ErrorActionPreference = "Stop"
$Repo     = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$Install  = Join-Path $Repo "scripts\windows\install.ps1"
$Shell    = (Get-Process -Id $PID).Path
$Tmp      = Join-Path ([System.IO.Path]::GetTempPath()) ("sensei-test-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
$Profile_ = Join-Path $Tmp "profile"
$Outside  = Join-Path $Tmp "outside-mod"
$Herdr    = Join-Path $Profile_ ".config\herdr-app"
$Script:Failures = 0

function Assert([bool]$condition, [string]$what) {
    if ($condition) { Write-Host "  ok    $what" -ForegroundColor Green }
    else { Write-Host "  FAIL  $what" -ForegroundColor Red; $Script:Failures++ }
}

function New-FakeHome {
    if (Test-Path $Tmp) { Remove-Fake }
    New-Item -ItemType Directory -Force -Path (Join-Path $Herdr "mods"), (Join-Path $Herdr "layouts"), $Outside | Out-Null
    Set-Content -LiteralPath (Join-Path $Outside "main.js") -Value "// an old mod somewhere else" -Encoding ascii
    New-Item -ItemType Junction -Path (Join-Path $Herdr "mods\old-mod") -Target $Outside | Out-Null
    New-Item -ItemType Directory -Path (Join-Path $Herdr "mods\sheet-side") | Out-Null
    Set-Content -LiteralPath (Join-Path $Herdr "layouts\Old.json") -Value '{ "id": "root", "content": { "mod": "old-mod" } }' -Encoding ascii
    Set-Content -LiteralPath (Join-Path $Herdr "layouts\main.json") -Value '{ "id": "root", "content": { "mod": "sheet-side" } }' -Encoding ascii
    Set-Content -LiteralPath (Join-Path $Herdr "keys.json") -Value '{ "global": { "alt-1": "space.select:1" } }' -Encoding ascii
}

# Junctions first, one by one, so nothing recursive ever walks into a link's target.
function Remove-Fake {
    Get-ChildItem -LiteralPath (Join-Path $Herdr "mods") -Force -ErrorAction SilentlyContinue |
        Where-Object { $_.LinkType } | ForEach-Object { [System.IO.Directory]::Delete($_.FullName) }
    Remove-Item -LiteralPath $Tmp -Recurse -Force -ErrorAction SilentlyContinue
}

function Invoke-Install([string[]]$arguments) {
    $out = & $Shell -NoProfile -ExecutionPolicy Bypass -File $Install @arguments 2>&1 | Out-String
    Write-Host ($out.TrimEnd() -replace '(?m)^', '      | ')
    return @{ Code = $LASTEXITCODE; Output = $out }
}

# Names, link targets and file hashes: a picture of the fake home, to see that nothing changed.
function Get-Snapshot {
    Get-ChildItem -LiteralPath $Herdr -Recurse -Force -Attributes !ReparsePoint |
        ForEach-Object { $_.FullName.Substring($Herdr.Length) + "|" + $(if ($_.PSIsContainer) { "dir" } else { (Get-FileHash -LiteralPath $_.FullName).Hash }) }
    Get-ChildItem -LiteralPath (Join-Path $Herdr "mods") -Force | Where-Object { $_.LinkType } |
        ForEach-Object { $_.Name + "->" + @($_.Target)[0] }
}

function Get-Keys { [System.IO.File]::ReadAllText((Join-Path $Herdr "keys.json")) | ConvertFrom-Json }

$savedProfile = $env:USERPROFILE
$savedPath = $env:PATH
try {
    $env:USERPROFILE = $Profile_
    $env:PATH = ($env:PATH -split ';' | Where-Object { $_ -and -not (Test-Path (Join-Path $_ "herdr-app.exe")) -and -not (Test-Path (Join-Path $_ "herdr-app.cmd")) }) -join ';'
    Write-Host "Shell: $Shell ($($PSVersionTable.PSVersion))"

    Write-Host "`n== dry run changes nothing"
    New-FakeHome
    $before = Get-Snapshot
    $r = Invoke-Install @("-DryRun")
    Assert ($r.Code -eq 0) "dry run exits 0"
    Assert ($r.Output -match "other\s+mods\\old-mod") "dry run reports the foreign junction"
    Assert ($r.Output -match "Old\.json uses mod\(s\) that will not be installed: old-mod") "dry run reports the layout that would break"
    Assert ($r.Output -notmatch "main\.json uses") "a layout using a built-in mod is not reported"
    Assert ((Compare-Object @($before) @(Get-Snapshot)) -eq $null) "the fake home is unchanged"

    Write-Host "`n== install"
    $r = Invoke-Install @("-Yes", "-NoSwitch")
    Assert ($r.Code -eq 0) "install exits 0"
    Assert (-not (Test-Path (Join-Path $Herdr "mods\old-mod"))) "the foreign junction is removed"
    Assert (Test-Path (Join-Path $Outside "main.js")) "the foreign junction's target is untouched"
    Assert (-not (Test-Path (Join-Path $Herdr "layouts\Old.json"))) "the broken layout is put away"
    Assert (@(Get-ChildItem (Join-Path $Herdr "layouts") -Filter "Old.json.bak-*").Count -eq 1) "...as a backup"
    Assert (Test-Path (Join-Path $Herdr "layouts\main.json")) "a layout using a built-in mod is kept"
    $link = Get-Item -LiteralPath (Join-Path $Herdr "mods\agents-spaces") -Force
    Assert ($link.LinkType -eq "Junction") "mods\agents-spaces is a junction"
    Assert ((@($link.Target)[0] -replace '^\\\\\?\\', '').TrimEnd('\') -ieq (Join-Path $Repo "mods\agents-spaces")) "...to the repo"
    Assert (-not (Test-Path (Join-Path $Herdr "mods\agents-usage"))) "a mod folder without mod.json is not linked"
    $copied = Join-Path $Herdr "layouts\Sensei.json"
    Assert ((Test-Path $copied) -and (Get-FileHash $copied).Hash -eq (Get-FileHash (Join-Path $Repo "layouts\Sensei.json")).Hash) "Sensei.json is copied"
    $keys = Get-Keys
    Assert ($keys.'layout:Sensei'.'alt-down' -eq "agents-spaces.next") "keys.json has layout:Sensei"
    Assert ($keys.global.'alt-1' -eq "space.select:1") "keys.json keeps its other sections"
    Assert (@(Get-ChildItem $Herdr -Filter "keys.json.bak-*").Count -eq 1) "keys.json was backed up"
    $raw = [System.IO.File]::ReadAllBytes((Join-Path $Herdr "keys.json"))
    Assert (-not ($raw[0] -eq 0xEF -and $raw[1] -eq 0xBB)) "keys.json is written without a BOM"

    Write-Host "`n== install again changes nothing"
    Start-Sleep -Seconds 1   # a new run gets a new backup stamp, so a stray backup would show
    $before = Get-Snapshot
    $r = Invoke-Install @("-Yes", "-NoSwitch")
    Assert ($r.Code -eq 0) "second install exits 0"
    Assert ($r.Output -match "already linked") "the mod is already linked"
    Assert ($r.Output -match "Sensei\.json up to date") "the layout is up to date"
    Assert ($r.Output -match "layout:Sensei up to date") "the keys are up to date"
    Assert ((Compare-Object @($before) @(Get-Snapshot)) -eq $null) "nothing changed, no new backups"

    Write-Host "`n== uninstall"
    $r = Invoke-Install @("-Uninstall", "-Yes")
    Assert ($r.Code -eq 0) "uninstall exits 0"
    Assert (-not (Test-Path (Join-Path $Herdr "mods\agents-spaces"))) "the mod link is gone"
    Assert (Test-Path (Join-Path $Repo "mods\agents-spaces\mod.json")) "the repo's mod is untouched"
    Assert (-not (Test-Path $copied)) "Sensei.json is gone"
    $keys = Get-Keys
    Assert ($null -eq $keys.'layout:Sensei') "layout:Sensei is gone from keys.json"
    Assert ($keys.global.'alt-1' -eq "space.select:1") "the other keys are kept"
}
finally {
    $env:USERPROFILE = $savedProfile
    $env:PATH = $savedPath
    Remove-Fake
}

Write-Host ""
if ($Script:Failures) { Write-Host "$($Script:Failures) check(s) failed." -ForegroundColor Red; exit 1 }
Write-Host "All checks passed." -ForegroundColor Green
