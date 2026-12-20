// docs-gate: everything committed is written in English (AGENTS.md, "Language").
//
// Flags every letter that isn't Latin script (Cyrillic, Greek, CJK, Arabic, ...) in every tracked
// text file. Emoji, arrows, box drawing and typographic punctuation aren't letters and pass.
// It can't tell English from other Latin-script languages: agents check those (the
// /sd-docs-translate skill does both).
//
// Exceptions: tests/checks/english-allow.txt, one per line: <path glob> <regex>. A match of the
// regex on a line of a matching file is allowed.

import { repoFiles, isText, readText, report } from "./lib.mjs";

const FOREIGN = /(?!\p{Script=Latin})\p{L}/gu;
const SELF = "tests/checks/english-allow.txt";

const globToRegex = (g) => new RegExp("^" + g.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$");
const allow = (readText(SELF) ?? "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
  .map((l) => { const i = l.indexOf(" "); return { path: globToRegex(l.slice(0, i)), re: new RegExp(l.slice(i + 1).trim(), "u") }; });

const problems = [];
for (const path of repoFiles()) {
  if (!isText(path) || path === SELF) continue;
  const text = readText(path);
  if (text === null) continue;
  text.split(/\r?\n/).forEach((line, i) => {
    if (!FOREIGN.test(line)) return;
    FOREIGN.lastIndex = 0;
    const rules = allow.filter((a) => a.path.test(path));
    const rest = rules.reduce((l, a) => l.replace(new RegExp(a.re.source, "gu"), ""), line);
    const hit = FOREIGN.exec(rest);
    FOREIGN.lastIndex = 0;
    if (!hit) return;
    const col = line.indexOf(hit[0]) + 1;
    const snippet = line.trim().length > 100 ? line.trim().slice(0, 100) + "..." : line.trim();
    problems.push(`${path}:${i + 1}:${col}: non-English text: ${snippet}`);
  });
}

report("check-english", problems,
  "Everything committed must be in English. Translate it (Claude Code: /sd-docs-translate), or, for a real exception such as a name, add it to " + SELF + ".");
