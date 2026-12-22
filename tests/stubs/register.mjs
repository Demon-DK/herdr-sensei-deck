// Lets Node import the mods: herdr-app's runtime modules ("herdr", "gpui-kit", "gpui-base") are
// mapped to the stubs in this folder, and the runtime's globals get stand-ins.
// Used as: node --import ./tests/stubs/register.mjs --test "tests/js/**/*.test.mjs" (npm test)

import * as nodeModule from "node:module";

const map = {
  herdr: new URL("./herdr.mjs", import.meta.url).href,
  "gpui-kit": new URL("./gpui-kit.mjs", import.meta.url).href,
  "gpui-base": new URL("./gpui-kit.mjs", import.meta.url).href,
};

if (nodeModule.registerHooks) {
  // Node 22.15+ / 23.5+: synchronous, in-thread hooks.
  nodeModule.registerHooks({
    resolve: (specifier, context, next) =>
      specifier in map ? { url: map[specifier], shortCircuit: true } : next(specifier, context),
  });
} else {
  nodeModule.register("data:text/javascript," + encodeURIComponent(`
    const map = ${JSON.stringify(map)};
    export async function resolve(specifier, context, next) {
      return specifier in map ? { url: map[specifier], shortCircuit: true } : next(specifier, context);
    }
  `));
}

// localStorage: herdr-app gives each mod its own; here one Map serves every test file.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
