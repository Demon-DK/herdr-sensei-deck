# mod-structure

**Rule.** Every folder in `mods/` that has a `mod.json` also has:

- `docs/<id>/README.md`: what the mod does and how to customise it
- `docs/<id>/RECIPE.md`: the precise spec, with a "Done when" section
- at least one test file, `tests/js/<id>/*.test.mjs`
- a row in the tables of mods in `README.md` and `AGENTS.md`
- a `NOTICE`, if `mod.json` says it was `cloned_from` another mod

A folder without a `mod.json` is a planned mod and is left alone.

**Why.** A mod is usually worked on by an agent that has never seen it. The RECIPE is how that agent learns what must not break.

**Enforced by** `tests/checks/gates.mjs`, on every PR and on `main`.

**Waiver.** None. `npm run new:mod -- <id> "<Title>"` creates all of it.
