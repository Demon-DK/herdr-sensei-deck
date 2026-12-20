<#
.SYNOPSIS
    Install or update the Sensei deck (its layouts and mods) into herdr-app on Windows.

.DESCRIPTION
    1. Scans %USERPROFILE%\.config\herdr-app for linked mods and layouts (junctions, symlinks)
       and for layouts that use a mod that is not there.
    2. Asks before removing each link that points somewhere else than this repo (only the link
       is removed, never what it points to), and before putting away layouts that would break.
    3. Junctions every mods\<id> of this repo that has a mod.json into herdr-app's mods folder.
    4. Copies layouts\*.json into herdr-app's layouts folder.
    5. Merges layouts\<Name>.keys.json sections into herdr-app's keys.json (after a backup).
    6. Runs `herdr-app check` on each mod and switches the running herdr-app to the layout.

    Run it again at any time to update: it only changes what differs.
    Keep this file ASCII-only: Windows PowerShell 5.1 reads it as ANSI.

.PARAMETER Layout
    The layout to switch to at the end. Default: Sensei.

.PARAMETER DryRun
    Only report what is installed and what would change. Changes nothing.

.PARAMETER Yes
    Answer yes to every question.

.PARAMETER NoSwitch
    Don't switch the running herdr-app to the layout.

.PARAMETER NoKeys
    Don't touch keys.json.

.PARAMETER Uninstall
    Remove this repo's mod links and copied layouts, and its sections from keys.json.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File scripts\windows\install.ps1 -DryRun
#>
[CmdletBinding()]
param(
    [string]$Layout = "Sensei",
    [switch]$DryRun,
    [switch]$Yes,
    [switch]$NoSwitch,
    [switch]$NoKeys,
    [switch]$Uninstall
)

$ErrorActionPreference = "Stop"

$RepoRoot   = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path.TrimEnd('\')
$HerdrHome  = Join-Path $env:USERPROFILE ".config\herdr-app"
$ModsDir    = Join-Path $HerdrHome "mods"
$LayoutsDir = Join-Path $HerdrHome "layouts"
$KeysFile   = Join-Path $HerdrHome "keys.json"
$Stamp      = Get-Date -Format "yyyyMMdd-HHmmss"
$Utf8NoBom  = New-Object System.Text.UTF8Encoding $false

# ---------------------------------------------------------------- helpers

function Write-Step([string]$text) { Write-Host ""; Write-Host "== $text" -ForegroundColor Cyan }
function Write-Info([string]$text) { Write-Host "   $text" }
function Write-Good([string]$text) { Write-Host "   $text" -ForegroundColor Green }
function Write-Warn([string]$text) { Write-Host "   $text" -ForegroundColor Yellow }

function Confirm-Action([string]$question) {
    if ($DryRun) { Write-Info "[dry run] would ask: $question"; return $false }
    if ($Yes) { Write-Info "$question -> yes (-Yes)"; return $true }
    $answer = Read-Host "   $question [y/N]"
    return ($answer -match '^(y|yes)$')
}

# One of several answers, by first letter; Enter gives $default. -Yes answers $default too.
function Read-Choice([string]$question, [string[]]$choices, [string]$default) {
    $hint = ($choices | ForEach-Object { if ($_ -eq $default) { "[$($_.Substring(0,1).ToUpper())]$($_.Substring(1))" } else { "[$($_.Substring(0,1))]$($_.Substring(1))" } }) -join " / "
    if ($DryRun) { Write-Info "[dry run] would ask: $question $hint"; return $null }
    if ($Yes) { Write-Info "$question -> $default (-Yes)"; return $default }
    while ($true) {
        $answer = (Read-Host "   $question $hint").Trim().ToLower()
        if (-not $answer) { return $default }
        $pick = @($choices | Where-Object { $_.StartsWith($answer.Substring(0,1)) })
        if ($pick.Count -eq 1) { return $pick[0] }
    }
}

function Get-FullPath([string]$path) {
    if (-not $path) { return "" }
    $p = $path -replace '^\\\\\?\\', ''
    try { return [System.IO.Path]::GetFullPath($p).TrimEnd('\') } catch { return $p.TrimEnd('\') }
}

function Test-InRepo([string]$path) {
    $full = Get-FullPath $path
    return ($full -ieq $RepoRoot) -or $full.StartsWith($RepoRoot + '\', [System.StringComparison]::OrdinalIgnoreCase)
}

# A junction or symlink at $path: @{ Kind; Target; State = ours | other | broken }, or $null.
function Get-LinkInfo([string]$path) {
    $item = Get-Item -LiteralPath $path -Force -ErrorAction SilentlyContinue
    if (-not $item -or -not $item.LinkType) { return $null }
    $target = @($item.Target)[0]
    $state = "other"
    if (-not $target -or -not (Test-Path -LiteralPath $target)) { $state = "broken" }
    elseif (Test-InRepo $target) { $state = "ours" }
    return @{ Kind = $item.LinkType; Target = $target; State = $state; IsDir = $item.PSIsContainer }
}

# Removes only the link itself: a junction's or symlink's target is never touched.
function Remove-Link([string]$path, [bool]$isDir) {
    if ($isDir) { [System.IO.Directory]::Delete($path) } else { [System.IO.File]::Delete($path) }
}

# The mod ids a layout file uses ("mod": "<id>").
function Get-LayoutMods([string]$file) {
    $text = [System.IO.File]::ReadAllText($file)
    return @([regex]::Matches($text, '"mod"\s*:\s*"([^"]+)"') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)
}

function Invoke-Herdr([string[]]$arguments) {
    $exe = Get-Command herdr-app -ErrorAction SilentlyContinue
    if (-not $exe) { return @{ Code = -1; Output = "herdr-app is not on PATH" } }
    $old = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try { $out = & $exe.Source @arguments 2>&1 | Out-String; $code = $LASTEXITCODE }
    finally { $ErrorActionPreference = $old }
    return @{ Code = $code; Output = $out.Trim() }
}

function Read-JsonFile([string]$file) {
    return ([System.IO.File]::ReadAllText($file) | ConvertFrom-Json)
}

function Write-JsonFile([string]$file, $object) {
    $json = $object | ConvertTo-Json -Depth 20
    [System.IO.File]::WriteAllText($file, $json + "`n", $Utf8NoBom)
}

# ---------------------------------------------------------------- what this repo has

$OurMods = @(Get-ChildItem -LiteralPath (Join-Path $RepoRoot "mods") -Directory |
    Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName "mod.json") })
$OurLayouts = @(Get-ChildItem -LiteralPath (Join-Path $RepoRoot "layouts") -Filter "*.json" -File |
    Where-Object { $_.Name -notlike "*.keys.json" })
$OurKeys = @(Get-ChildItem -LiteralPath (Join-Path $RepoRoot "layouts") -Filter "*.keys.json" -File)
$OurModIds = @($OurMods | ForEach-Object { $_.Name })
$OurLayoutNames = @($OurLayouts | ForEach-Object { $_.Name })

Write-Host "Sensei deck installer" -ForegroundColor Cyan
Write-Info "repo:  $RepoRoot"
Write-Info "herdr: $HerdrHome"
Write-Info ("mods:    " + ($(if ($OurModIds.Count) { $OurModIds -join ", " } else { "(none)" })))
Write-Info ("layouts: " + ($OurLayoutNames -join ", "))
if ($DryRun) { Write-Warn "DRY RUN: nothing will be changed." }

if (-not $DryRun) {
    New-Item -ItemType Directory -Force -Path $ModsDir, $LayoutsDir | Out-Null
}

# ---------------------------------------------------------------- uninstall

if ($Uninstall) {
    Write-Step "Uninstall"
    foreach ($entry in @(Get-ChildItem -LiteralPath $ModsDir -Force -ErrorAction SilentlyContinue)) {
        $link = Get-LinkInfo $entry.FullName
        if ($link -and $link.State -eq "ours" -and (Confirm-Action "Remove mod link $($entry.Name) -> $($link.Target)?")) {
            Remove-Link $entry.FullName $link.IsDir; Write-Good "removed link $($entry.Name)"
        }
    }
    foreach ($l in $OurLayouts) {
        $dest = Join-Path $LayoutsDir $l.Name
        if ((Test-Path -LiteralPath $dest) -and (Confirm-Action "Remove layout $($l.Name)?")) {
            Remove-Item -LiteralPath $dest -Force; Write-Good "removed $($l.Name)"
        }
    }
    if (-not $NoKeys -and (Test-Path -LiteralPath $KeysFile)) {
        $keys = Read-JsonFile $KeysFile
        $names = @($OurKeys | ForEach-Object { (Read-JsonFile $_.FullName).PSObject.Properties.Name })
        $present = @($names | Where-Object { $keys.PSObject.Properties.Name -contains $_ })
        if ($present.Count -and (Confirm-Action "Remove $($present -join ', ') from keys.json?")) {
            Copy-Item -LiteralPath $KeysFile "$KeysFile.bak-$Stamp"
            foreach ($n in $present) { $keys.PSObject.Properties.Remove($n) }
            Write-JsonFile $KeysFile $keys
            Write-Good "removed from keys.json (backup: keys.json.bak-$Stamp)"
        }
    }
    Write-Host ""
    Write-Good "Done. Switch herdr-app to another layout with ctrl-shift-l."
    return
}

# ---------------------------------------------------------------- 1. scan

Write-Step "1. Linked mods and layouts in herdr-app"
$toRemove = @()
$found = $false
foreach ($dir in @($ModsDir, $LayoutsDir)) {
    foreach ($entry in @(Get-ChildItem -LiteralPath $dir -Force -ErrorAction SilentlyContinue)) {
        $link = Get-LinkInfo $entry.FullName
        if (-not $link) { continue }
        $found = $true
        $where = Split-Path $dir -Leaf
        $line = "{0,-8} {1,-24} {2} -> {3}" -f $link.State, "$where\$($entry.Name)", $link.Kind, $link.Target
        switch ($link.State) {
            "ours"   { Write-Good $line }
            default  { Write-Warn $line; $toRemove += ,@{ Path = $entry.FullName; Name = "$where\$($entry.Name)"; Link = $link } }
        }
    }
}
if (-not $found) { Write-Info "no linked mods or layouts" }

# Mods that will be there afterwards: what's in mods\ now, minus links we may remove, plus ours.
$removable = @($toRemove | ForEach-Object { Split-Path $_.Path -Leaf })
$modsAfter = @(Get-ChildItem -LiteralPath $ModsDir -Directory -Force -ErrorAction SilentlyContinue |
    Where-Object { $removable -notcontains $_.Name } | ForEach-Object { $_.Name }) + $OurModIds

$broken = @()
foreach ($file in @(Get-ChildItem -LiteralPath $LayoutsDir -Filter "*.json" -File -ErrorAction SilentlyContinue)) {
    if ($OurLayoutNames -contains $file.Name) { continue }
    $missing = @(Get-LayoutMods $file.FullName | Where-Object { $modsAfter -notcontains $_ })
    if ($missing.Count) {
        Write-Warn ("layout {0} uses mod(s) that will not be installed: {1}" -f $file.Name, ($missing -join ", "))
        $broken += ,@{ File = $file; Missing = $missing }
    }
}

# ---------------------------------------------------------------- 2. clean up

Write-Step "2. Clean up old links and layouts"
if (-not $toRemove.Count -and -not $broken.Count) { Write-Info "nothing to clean up" }
foreach ($r in $toRemove) {
    if (Confirm-Action "Remove link $($r.Name) ($($r.Link.State), -> $($r.Link.Target))? Only the link goes.") {
        Remove-Link $r.Path $r.Link.IsDir
        Write-Good "removed link $($r.Name)"
    } elseif (-not $DryRun) { Write-Info "kept $($r.Name)" }
}
foreach ($b in $broken) {
    $name = $b.File.Name
    $choice = Read-Choice "Layout $name needs $($b.Missing -join ', '): backup (rename to $name.bak-$Stamp), delete, or keep?" @("backup", "delete", "keep") "backup"
    switch ($choice) {
        "backup" { Rename-Item -LiteralPath $b.File.FullName "$name.bak-$Stamp"; Write-Good "renamed $name -> $name.bak-$Stamp" }
        "delete" { Remove-Item -LiteralPath $b.File.FullName -Force; Write-Good "deleted $name" }
        "keep"   { Write-Info "kept $name (it won't load until it has its mods)" }
    }
}

if ($DryRun) {
    Write-Step "Would then"
    foreach ($m in $OurMods) { Write-Info "junction mods\$($m.Name) -> $($m.FullName)" }
    foreach ($l in $OurLayouts) { Write-Info "copy layouts\$($l.Name)" }
    if (-not $NoKeys) { foreach ($k in $OurKeys) { Write-Info "merge $($k.Name) into keys.json" } }
    if (-not $NoSwitch) { Write-Info "switch herdr-app to $Layout" }
    Write-Host ""
    Write-Good "Dry run done. Run again without -DryRun to install."
    return
}

# ---------------------------------------------------------------- 3. link mods

Write-Step "3. Link mods"
$linked = @()
foreach ($m in $OurMods) {
    $dest = Join-Path $ModsDir $m.Name
    $link = Get-LinkInfo $dest
    if ($link) {
        if ((Get-FullPath $link.Target) -ieq (Get-FullPath $m.FullName)) {
            Write-Good "mods\$($m.Name) already linked"; $linked += $dest; continue
        }
        Write-Warn "mods\$($m.Name) is a link to $($link.Target), which you kept; not linking it."
        continue
    }
    if (Test-Path -LiteralPath $dest) {
        Rename-Item -LiteralPath $dest "$($m.Name).bak-$Stamp"
        Write-Warn "mods\$($m.Name) was a real folder: renamed to $($m.Name).bak-$Stamp"
    }
    New-Item -ItemType Junction -Path $dest -Target $m.FullName | Out-Null
    Write-Good "mods\$($m.Name) -> $($m.FullName)"
    $linked += $dest
}

# ---------------------------------------------------------------- 4. copy layouts

Write-Step "4. Copy layouts"
foreach ($l in $OurLayouts) {
    $dest = Join-Path $LayoutsDir $l.Name
    if (Test-Path -LiteralPath $dest) {
        if ((Get-FileHash -LiteralPath $dest).Hash -eq (Get-FileHash -LiteralPath $l.FullName).Hash) {
            Write-Good "layouts\$($l.Name) up to date"; continue
        }
        Copy-Item -LiteralPath $dest "$dest.bak-$Stamp"
        Write-Info "backed up the old one to $($l.Name).bak-$Stamp"
    }
    Copy-Item -LiteralPath $l.FullName $dest -Force
    Write-Good "layouts\$($l.Name) copied"
}

# ---------------------------------------------------------------- 5. keys

Write-Step "5. Keys"
if ($NoKeys) { Write-Info "skipped (-NoKeys)" }
elseif (-not $OurKeys.Count) { Write-Info "no *.keys.json in layouts" }
else {
    if (Test-Path -LiteralPath $KeysFile) { $keys = Read-JsonFile $KeysFile } else { $keys = New-Object PSObject }
    $changes = @()
    foreach ($k in $OurKeys) {
        $section = Read-JsonFile $k.FullName
        foreach ($p in $section.PSObject.Properties) {
            $current = $keys.PSObject.Properties[$p.Name]
            $want = $p.Value | ConvertTo-Json -Depth 10 -Compress
            if ($current -and (($current.Value | ConvertTo-Json -Depth 10 -Compress) -eq $want)) {
                Write-Good "$($p.Name) up to date"; continue
            }
            Write-Info ("{0}: {1}" -f $p.Name, $want)
            $changes += ,$p
        }
    }
    if ($changes.Count -and (Confirm-Action "Write $(@($changes | ForEach-Object { $_.Name }) -join ', ') into keys.json?")) {
        if (Test-Path -LiteralPath $KeysFile) {
            Copy-Item -LiteralPath $KeysFile "$KeysFile.bak-$Stamp"
            Write-Info "backed up keys.json to keys.json.bak-$Stamp"
        }
        foreach ($p in $changes) { $keys | Add-Member -NotePropertyName $p.Name -NotePropertyValue $p.Value -Force }
        Write-JsonFile $KeysFile $keys
        Write-Good "keys.json updated"
    }
}

# ---------------------------------------------------------------- 6. check and switch

Write-Step "6. Check and switch"
if (-not (Get-Command herdr-app -ErrorAction SilentlyContinue)) {
    Write-Warn "herdr-app is not on PATH: skipping checks. Open herdr-app and pick $Layout under Settings > Look."
} else {
    foreach ($dest in $linked) {
        $r = Invoke-Herdr @("check", $dest)
        if ($r.Code -eq 0) { Write-Good "check $(Split-Path $dest -Leaf): ok" }
        else { Write-Warn "check $(Split-Path $dest -Leaf) failed:"; Write-Host $r.Output }
    }
    if ($NoSwitch) { Write-Info "not switching (-NoSwitch)" }
    else {
        $status = Invoke-Herdr @("status")
        if ($status.Code -ne 0) {
            Write-Warn "herdr-app isn't running (or its socket is stale). Start it, then run:"
            Write-Info "herdr-app do layout.switch --name $Layout"
        } else {
            $r = Invoke-Herdr @("do", "layout.switch", "--name", $Layout)
            if ($r.Code -eq 0) { Write-Good "switched to $Layout  $($r.Output)" }
            else { Write-Warn "layout.switch failed:"; Write-Host $r.Output }
        }
    }
}

Write-Host ""
Write-Good "Done."
Write-Info "Herdr doesn't reload a linked mod when its files change: restart herdr-app after a git pull."
