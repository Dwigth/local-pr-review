---
name: review-contexts
description: Create or update review contexts for the current branch in local-pr-review, one per acceptance criterion of a ticket, with descriptions whose sentences point at the code that proves them. Use when asked to group a pull request's files by acceptance criteria or evaluation criteria, explain a branch to its reviewer per criterion, or prepare a branch for review from a ticket. Needs the local-pr-review MCP server.
---

# Review contexts from a ticket

A review context groups the changed files of a branch under one acceptance criterion (AC) and explains, for
the reviewer, what was done for it. Sentences can point at code: the local-pr-review app draws an arrow from
the sentence to those lines. You usually already know the ticket and the work, so you are well placed to
write them; the reviewer reads them before the diff.

Tools (MCP server `local-pr-review`): `get_pull_request`, `get_file_diffs`, `get_contexts`, `save_contexts`.
Pass `repo` as the absolute path of the repository you are working in; `head` defaults to the checked-out
branch and `base` to main/master/develop. Ask the user only if the base is ambiguous.

## Workflow

1. **Get the criteria.** From the user's message, a ticket file, or a ticket link through whatever tool can
   read it. List them as AC-1…AC-n with their original wording. If there are no explicit criteria, derive a
   short list from the ticket and say that you did.
2. **Read the change.** `get_pull_request`, then `get_contexts` (keep contexts a person wrote: use
   `mode: "upsert"` and their ids when updating), then `get_file_diffs` for the files that matter, several
   per call. Read surrounding code in the repository when the diff alone is not enough to judge.
3. **Map files to criteria.** A file can belong to several criteria (often the main module and its tests).
   Order contexts as the ticket orders its criteria. Leave unrelated changes (formatting, version bumps)
   out: they appear under "Files without context", which tells the reviewer they are not part of the ticket.
4. **Write each context.**
   - Title: `AC-n — <short name>` in the ticket's language.
   - Description: 2–5 sentences a reviewer can verify, in the ticket's language. Say what the code does, not
     that it "handles" or "improves" something. Mention the tests that prove the criterion.
   - Make every claim about code a reference: `[sentence](path#L10-L20)` for new lines,
     `[sentence](path#old-L5-L7)` for removed lines, `[sentence](path)` for a whole file. Cite only line
     numbers shown by `get_file_diffs`; keep ranges tight (the lines that prove the sentence).
   - Be honest: if a criterion is not implemented, partially implemented, or untested, add its context anyway
     and say so in the first sentence. That is the most useful thing a reviewer can learn.
5. **Check, fix, save.** `save_contexts` with `dry_run: true`; fix every warning (wrong lines, files outside
   the diff); review the info notes; then save without `dry_run`.
6. **Report** in a few lines: the contexts saved, criteria that are missing or partial, files left without
   context and why, and the review link `save_contexts` returned.

## Example description

```
[Aliases must be 3–30 lowercase letters, digits or "-"](src/alias.js#L1) and
[reserved words are rejected](src/alias.js#L2); [POST /links answers 400 with the rule](src/app.js#L12-L13).
- [Tests cover malformed and reserved aliases](test/alias.test.js#L11-L15)
```
