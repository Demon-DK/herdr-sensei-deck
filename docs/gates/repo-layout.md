# repo-layout

**Rule.**

- Everything at the top of the repo is listed in `tests/checks/layout-allow.txt`.
- No folder below the top has a name that starts with a dot. Those are nearly always a tool's cache.
- No file is larger than 1 MB.

It looks at files git tracks **or would add**, so a new tool's cache is caught before anyone commits it.

**Why.** `.gitignore` only knows the tools we use today. Someone installs another one, and its cache or output lands in a commit. Failing on anything unknown makes it a decision.

**What to do when it fails.**

- A cache, build output, log or personal setting: add it to `.gitignore`. If it's already committed, also run `git rm -r --cached <path>`, which keeps the files on disk.
- Something the project needs: add it to `tests/checks/layout-allow.txt`, and to the map in `AGENTS.md`.
- A large file: shrink it, or link to it.

**Enforced by** `tests/checks/gates.mjs`, on every PR and on `main`, and by the Stop hook in Claude Code. The supervisor adds clear cases to `.gitignore` itself and proposes the rest.

**Waiver.** None: the list is the decision.
