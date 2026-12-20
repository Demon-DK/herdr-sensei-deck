---
name: sd-docs-translate
description: Find text in the Sensei deck that isn't in English (docs, AGENTS.md, README, journal, comments, any tracked file) and translate it into English, one subagent per file. Use it before committing anything that came in another language, when the docs-gate CI check fails, or when asked to check or translate docs. Takes optional file paths; with none, checks the whole repo.
---

# Translate the Sensei deck's docs into English

Everything committed to this repo is written in English (AGENTS.md, "Language"). This skill finds what isn't, and translates it with subagents, one per file. It never commits.

Arguments: optional paths, files or folders. Without any, the whole repo.

## 1. Find what isn't English

1. Run `node tests/checks/check-english.mjs`. It lists every line with letters that aren't Latin script (Cyrillic, Greek, CJK, ...) as `path:line:col`. That is what CI's docs-gate fails on.
2. The script can't see other Latin-script languages (Ukrainian in Latin letters, German, Polish, Spanish, ...). For the given paths, or the files changed on this branch (`git diff --name-only main...HEAD` plus uncommitted changes) when no paths are given, read the prose yourself and add any file with non-English sentences.
3. Leave alone what should stay as it is: code, identifiers, commands, paths, URLs, quoted UI strings, names of people and products, and the license texts (`LICENSE*`, `NOTICE`).

List the files and why each is listed. If there are none, say so and stop.

## 2. Translate, one subagent per file

Start one general-purpose subagent per file, all in the same message, so they run in parallel. Give each one this brief, with its path filled in:

> Translate the non-English prose in `<path>` (repo: the Sensei deck, a custom deck for the Herdr desktop app) into English, editing the file in place.
>
> - Change only prose: sentences, headings, list items, table cells, and comments in code. Keep Markdown structure, code blocks, inline code, links and their targets, identifiers, commands, paths, URLs, and quoted UI strings exactly as they are.
> - Keep the meaning, detail and order. Don't summarise, add or drop anything. Technical terms that are already English stay as they are.
> - Write plain, direct English in the tone of the repo's other docs (`AGENTS.md`, `docs/agents-spaces/README.md`).
> - If the file is in `journal/`, keep the entry's date and structure. The journal is public: if the text holds secrets, tokens, internal URLs, IP addresses, emails or personal data, leave them out and say so in your report.
> - When done, run `node tests/checks/check-english.mjs` and make sure `<path>` is no longer listed.
> - Report in at most five lines: what you translated, anything you left as it was on purpose, and anything you were unsure about.

## 3. Check and report

1. Run `node tests/checks/check-english.mjs` again. It must pass, or list only lines that are real exceptions (a name). Add those to `tests/checks/english-allow.txt` only if the user agrees.
2. Run `npx markdownlint-cli2` if `node_modules` exists, so the translated Markdown still lints.
3. Report per file: what was translated, and anything a subagent flagged. Show `git diff --stat`. Don't commit: the user reviews first.
