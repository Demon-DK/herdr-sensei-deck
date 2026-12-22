# journal

**Rule.** When a mod, `layouts/` or `scripts/` changes, `journal/YYYY-journal.md` changes on the same branch. The entry's form is in [AGENTS.md](../../AGENTS.md#journaling-ai-agents-memory).

While you're there, tick the TODOs in earlier entries that your work finished.

**Why.** The journal is how one agent tells the next what was decided and what's still open.

**Enforced by** `tests/checks/gates.mjs`. The supervisor looks for finished TODOs that are still open.

**Waiver.** `Journal-not-needed: <reason>` in a commit message, for changes with no decision behind them.
