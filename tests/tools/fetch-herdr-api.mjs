// Downloads herdr-app's published mod API typings (gpui-kit.d.ts, herdr.d.ts) for the tag in
// tests/herdr-api.version into .cache/herdr-api/, so `tsc` can check the mods against the API they
// run on. Files already there for the same tag are kept.

import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const tag = (await readFile(join(root, "tests", "herdr-api.version"), "utf8")).trim();
const dir = join(root, ".cache", "herdr-api");
const stamp = join(dir, "version");

await mkdir(dir, { recursive: true });
const cached = await readFile(stamp, "utf8").catch(() => "");

for (const name of ["gpui-kit.d.ts", "herdr.d.ts"]) {
  const file = join(dir, name);
  if (cached.trim() === tag && (await access(file).then(() => true, () => false))) continue;
  const url = `https://raw.githubusercontent.com/herdrdev/herdr-app/${tag}/api/released/${name}`;
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`fetch-herdr-api: ${url} answered ${res.status}`);
    process.exit(1);
  }
  await writeFile(file, await res.text());
  console.log(`fetch-herdr-api: ${name} (${tag})`);
}
await writeFile(stamp, tag + "\n");
