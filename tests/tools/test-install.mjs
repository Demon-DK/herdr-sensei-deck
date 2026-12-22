// Runs the installer's integration test for this computer: `npm run test:install`. CI doesn't run
// it, so run it before a PR that changes scripts/windows/, scripts/macos/, tests/install/ or
// layouts/. The tests use a throwaway home: the real ~/.config/herdr-app isn't touched.

import { spawnSync } from "node:child_process";
import { root } from "../checks/lib.mjs";

const run = (command, args) => {
  const res = spawnSync(command, args, { cwd: root, stdio: "inherit" });
  if (res.error?.code === "ENOENT") return null; // not installed
  if (res.error) console.error(`test-install: ${command}: ${res.error.message}`);
  return res.status === 0;
};

const ANALYZE = `
if (-not (Get-Module -ListAvailable PSScriptAnalyzer)) { Write-Host 'skipped: PSScriptAnalyzer is not installed (Install-Module PSScriptAnalyzer -Scope CurrentUser)'; exit 0 }
$found = 'scripts/windows', 'tests/install' | ForEach-Object { Invoke-ScriptAnalyzer -Path $_ -Recurse -Severity Error, Warning }
$found | Format-Table -AutoSize | Out-String -Width 200 | Write-Host
if ($found | Where-Object Severity -eq 'Error') { exit 1 }`;

const results = [];
const step = (name, result) => {
  if (result === null) console.log(`skipped: ${name} is not installed`);
  else results.push(result);
};

if (process.platform === "win32") {
  const test = ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "tests\\install\\windows.test.ps1"];
  console.log("== PSScriptAnalyzer");
  step("Windows PowerShell", run("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", ANALYZE]));
  console.log("== Windows PowerShell 5.1");
  step("Windows PowerShell", run("powershell", test));
  console.log("== PowerShell 7");
  step("PowerShell 7 (pwsh)", run("pwsh", test));
} else if (process.platform === "darwin") {
  step("bash", run("bash", ["tests/install/macos.test.sh"]));
} else {
  console.log("test-install: there is no installer for this system, so nothing was tested.");
  process.exit(0);
}

const ok = results.length > 0 && results.every(Boolean);
console.log(`test-install: ${ok ? "ok" : "failed"}`);
process.exitCode = ok ? 0 : 1;
