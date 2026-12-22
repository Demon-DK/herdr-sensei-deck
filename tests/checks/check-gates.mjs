// Runs the gates on this repo: see docs/gates/ and gates.mjs.

import { findBase, runGates } from "./gates.mjs";
import { report } from "./lib.mjs";

let problems;
try {
  problems = runGates(findBase());
} catch (e) {
  problems = [`could not check: ${e.message}`];
}
report("check-gates", problems, "Each gate is explained in docs/gates/<gate>.md.");
