# docs-follow-code

**Rule.** When anything in `mods/<id>/` changes, a Markdown file in `docs/<id>/` changes on the same branch. License files and Markdown inside the mod don't count as a change. Deleting a doc doesn't satisfy the rule.

Update the RECIPE when behaviour or looks change, its "Done when" list when there's something new to verify, and the README when a user would notice.

**Why.** The RECIPE is the mod's spec. Once it's wrong, the next agent restores old behaviour or breaks the new one.

**Enforced by** `tests/checks/gates.mjs`. It proves that docs were touched, not that they're right: the supervisor judges that.

**Waiver.** `Docs-not-needed: <id> - <reason>` in a commit message, for changes nobody can see, such as a refactor.
