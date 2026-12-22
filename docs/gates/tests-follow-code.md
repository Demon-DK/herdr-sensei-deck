# tests-follow-code

**Rule.** When a mod's code changes (`.js`, `.mjs`, `.sh`, or a script with no extension), a test in `tests/js/<id>/` is added or changed on the same branch. Deleting a test doesn't satisfy the rule.

**Why.** The mods run inside herdr-app, where a mistake shows up only when someone clicks the right thing. Logic that's tested in Node is checked on every PR.

**How.** Test logic, not pixels: `gpui-kit` is stubbed and draws nothing. If the logic is buried in drawing code, move it into an exported function first. If a mod imports a new name from herdr's modules, add it to `tests/stubs/`.

**Enforced by** `tests/checks/gates.mjs`. The supervisor judges whether the tests exercise the change.

**Waiver.** `Tests-not-needed: <id> - <reason>` in a commit message, for example when only colors or spacing changed.
