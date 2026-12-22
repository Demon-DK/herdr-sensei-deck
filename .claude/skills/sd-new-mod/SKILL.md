---
name: sd-new-mod
description: Start a new mod for the Sensei deck, or build a planned one such as agents-usage. Settles what the mod is with the user, creates it with its docs and tests, and writes the RECIPE before any code. Use it whenever someone asks to add, create, scaffold, clone or start a mod.
---

# Start a new Sensei deck mod

The rules are in `AGENTS.md` ("Mod conventions", "Definition of done"). This is the order to work in.

## 1. Settle what it is

Read the latest journal entries and `mods/<id>/README.md` if the mod is planned. Then find out from the user, asking only what isn't answered yet:

- what it's for, and what someone sees and does with it
- where it goes: which block of `layouts/Sensei.json`
- whether it starts from one of Herdr's built-in mods

Agree on the id: lowercase words joined by hyphens. It names the folder, commands, shared-state keys and data, so changing it later is a migration.

## 2. Create it

Run `npm run new:mod -- <id> "<Title>"`. It writes the mod, `docs/<id>/`, a first test and the table rows. It refuses to overwrite anything except a planned mod's placeholder README.

If the mod is a clone, copy the built-in mod's files over `main.js`, then:

- add `cloned_from` (name and version) to `mod.json`
- add a `NOTICE` and the original's license, as `mods/agents-spaces/` does
- never copy the generated `gpui-kit.d.ts` and `jsconfig.json`

## 3. Write the RECIPE first

Replace every TODO in `docs/<id>/RECIPE.md` with what was agreed, down to "Done when". Show it to the user and get their agreement before writing the mod's code.

## 4. Build it

- Keep logic in exported functions, apart from drawing, so tests can reach it. Write each test before its logic.
- Add the mod to the layout, run the install script, and restart herdr-app.
- Run `herdr-app check ~/.config/herdr-app/mods/<id>`, then go through "Done when".

## 5. Finish

Work through AGENTS.md's "Definition of done". No TODO may be left in the mod's docs. Change its state from "in development" to "active" in both tables once the user has it running.
