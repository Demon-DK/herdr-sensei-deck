// Scans this repo for secrets with gitleaks. Run it before pushing: see secrets.mjs.

import { fetchGitleaks, scan } from "./secrets.mjs";

try {
  if (scan(await fetchGitleaks())) console.log("check-secrets: ok");
  else {
    console.error("\ncheck-secrets: found something. If it's real, don't push. If it was already pushed, revoke it first. See AGENTS.md, \"Checks\".");
    process.exitCode = 1;
  }
} catch (e) {
  console.error(`check-secrets: could not check: ${e.message}`);
  process.exitCode = 1;
}
