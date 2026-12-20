# Get (or update) the Sensei deck and install it into herdr-app, in one line:
#
#   irm https://raw.githubusercontent.com/Demon-DK/herdr-sensei-deck/main/scripts/windows/bootstrap.ps1 | iex
#
# Needs git (https://git-scm.com/download/win). The repo goes to $env:SENSEI_DECK_DIR, or by
# default %USERPROFILE%\herdr-sensei-deck; set it first to choose another folder:
#
#   $env:SENSEI_DECK_DIR = "D:\herdr\sensei-deck"; irm .../bootstrap.ps1 | iex
#
# Options for install.ps1 go in $env:SENSEI_DECK_ARGS, e.g. "-DryRun" or "-Yes -NoKeys".
# Keep this file ASCII-only: Windows PowerShell 5.1 reads it as ANSI.

& {
    $ErrorActionPreference = "Stop"
    $repo = "https://github.com/Demon-DK/herdr-sensei-deck.git"
    $dir = $env:SENSEI_DECK_DIR
    if (-not $dir) { $dir = Join-Path $env:USERPROFILE "herdr-sensei-deck" }

    if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
        Write-Host "git is needed: install it from https://git-scm.com/download/win and run this again." -ForegroundColor Yellow
        return
    }

    $old = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    if (Test-Path -LiteralPath (Join-Path $dir ".git")) {
        Write-Host "Updating $dir" -ForegroundColor Cyan
        git -C $dir pull --ff-only
    } else {
        Write-Host "Cloning into $dir" -ForegroundColor Cyan
        git clone $repo $dir
    }
    $code = $LASTEXITCODE
    $ErrorActionPreference = $old
    if ($code -ne 0) { Write-Host "git failed (exit $code)." -ForegroundColor Yellow; return }

    $installArgs = @()
    if ($env:SENSEI_DECK_ARGS) { $installArgs = $env:SENSEI_DECK_ARGS -split '\s+' | Where-Object { $_ } }
    $script = Join-Path $dir "scripts\windows\install.ps1"
    powershell -NoProfile -ExecutionPolicy Bypass -File $script @installArgs
}
