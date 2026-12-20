@echo off
rem Double-click to install or update the Sensei deck into herdr-app.
rem Arguments are passed on, e.g.:  install.cmd -DryRun
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install.ps1" %*
echo.
pause
