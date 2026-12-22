// Creates a mod with everything the gates ask for: code, docs, a first test and its table rows.
//
//   npm run new:mod -- <id> "<Title>"

import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readText, root } from "../../tests/checks/lib.mjs";

// Folders in docs/ that aren't a mod's.
const RESERVED = new Set(["gates", "superpowers"]);

const mainJs = (id, title) => `// ${id}: see docs/${id}/RECIPE.md.

import { View, div } from "gpui-kit";

export const TITLE = ${JSON.stringify(title)};

export default class extends View {
  render() {
    return div().size_full().p(12).child(TITLE);
  }
}
`;

const readme = (id, title) => `# ${id}

${title}. TODO: what it does, for someone deciding whether to use it.

How it's built, and exactly how it behaves: [RECIPE.md](RECIPE.md).

## Customise

TODO: its props in the layout, its keys and its files.
`;

const recipe = (id, title) => `# ${id}: recipe

${title}. TODO: one paragraph on what it is.

## What you see

- TODO

## How it behaves

- TODO

## Built from

- **Mod** \`mods/${id}/\`: TODO

## Watch out

- TODO

## Done when

- \`herdr-app check ~/.config/herdr-app/mods/${id}\` passes.
- TODO: what to try, and what should happen
`;

const firstTest = (id, title) => `import { test } from "node:test";
import assert from "node:assert/strict";
import { TITLE } from "../../../mods/${id}/main.js";

test("the mod loads", () => {
  assert.equal(TITLE, ${JSON.stringify(title)});
});
`;

// The table of mods with this row in it: in place of the mod's own row, else under the last one.
function withRow(text, id, row, name) {
  const lines = text.split("\n");
  const head = lines.findIndex((l) => /^\|\s*Mod\s*\|/.test(l));
  if (head < 0) throw new Error(`${name} has no table of mods`);
  let end = head + 2;
  while (lines[end]?.startsWith("|")) end++;
  const own = new RegExp(`^\\|\\s*[\`\\[]*${id}(?![\\w-])`);
  const at = lines.findIndex((l, i) => i > head + 1 && i < end && own.test(l));
  if (at >= 0) lines[at] = row; else lines.splice(end, 0, row);
  return lines.join("\n");
}

// Writes the mod and returns the paths written. Throws, before writing anything, when it can't.
export function createMod({ dir = root, id, title }) {
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id ?? "")) throw new Error(`"${id ?? ""}" isn't a mod id: use lowercase words joined by hyphens, like agents-usage`);
  if (!title?.trim() || /[|\r\n]/.test(title)) throw new Error("give it a title, on one line and without |");
  if (RESERVED.has(id)) throw new Error(`"${id}" is reserved: docs/${id}/ holds something else`);
  const builtin = (readText("tests/herdr-builtin-mods.txt", dir) ?? "").split(/\r?\n/).map((l) => l.trim());
  if (builtin.includes(id)) throw new Error(`"${id}" is built into herdr-app, which would overwrite it`);

  const mod = join(dir, "mods", id);
  const placeholder = existsSync(mod) ? readdirSync(mod) : [];
  if (placeholder.some((name) => name !== "README.md")) throw new Error(`mods/${id} exists`);

  const files = {
    [`mods/${id}/mod.json`]: `${JSON.stringify({ place: "none", title }, null, 2)}\n`,
    [`mods/${id}/main.js`]: mainJs(id, title),
    [`docs/${id}/README.md`]: readme(id, title),
    [`docs/${id}/RECIPE.md`]: recipe(id, title),
    [`tests/js/${id}/main.test.mjs`]: firstTest(id, title),
  };
  for (const path of Object.keys(files)) if (existsSync(join(dir, path))) throw new Error(`${path} exists`);
  files["README.md"] = withRow(readText("README.md", dir), id, `| [${id}](docs/${id}/README.md) | in development | ${title} |`, "README.md");
  files["AGENTS.md"] = withRow(readText("AGENTS.md", dir), id, `| \`${id}\` | in development | ${title} |`, "AGENTS.md");

  if (placeholder.length) rmSync(join(mod, "README.md"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return Object.keys(files);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [id, title, ...rest] = process.argv.slice(2);
  try {
    if (rest.length) throw new Error("too many arguments: put the title in quotes");
    for (const path of createMod({ id, title })) console.log(`wrote ${path}`);
    console.log(`\nNext: fill in docs/${id}/RECIPE.md, write the mod, add it to a layout, log it in the journal, then run the install script.`);
  } catch (e) {
    console.error(`new-mod: ${e.message}\nUsage: npm run new:mod -- <id> "<Title>"`);
    process.exitCode = 1;
  }
}
