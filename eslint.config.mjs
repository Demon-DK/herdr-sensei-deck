// Correctness only: style is not gated. Mods run on herdr-app's runtime (gpui-shell), not Node or
// a browser, so they get only the globals that runtime has; tests and tools run on Node.
import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["node_modules/", ".cache/", "temp/", "tmp/"] },
  js.configs.recommended,
  {
    files: ["mods/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: { localStorage: "readonly", console: "readonly" },
    },
  },
  {
    files: ["tests/**/*.mjs", "scripts/**/*.mjs", ".claude/hooks/*.mjs", "*.mjs"],
    languageOptions: { ecmaVersion: 2022, sourceType: "module", globals: { ...globals.node } },
  },
  {
    rules: {
      "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
];
