# Local PR Review

![Local PR Review: Files changed tab grouped by acceptance-criteria contexts, with a sentence pointing at its code](docs/screenshot.png)

Review a local branch as if it were a GitHub Pull Request: **Commits** and **Files changed** tabs,
unified/split view, file tree, per-file "Viewed" and a commit filter. Everything runs on your machine.

## Usage

```bash
npm install

# Development (API on :4317 + Vite on :5173)
REPO_PATH=/path/to/repo npm run dev        # open http://127.0.0.1:5173

# Local production (a single server on :4317)
npm run build
npm start -- --repo /path/to/repo --port 4317
```

The repo path can also be changed from the field in the header. Pick the base and the branch to compare
in the selectors; the state lives in the URL (`?repo=&base=&head=&tab=&commit=`).
As on GitHub, the diff is computed from the merge-base of `base` and `head`.

## Tests

```bash
npm test            # Vitest: models, API against a temporary git repo, and views (happy-dom)
npm run test:watch
```

## Group by context

In **Files changed**, the **Files / Contexts** switch groups the diff by *contexts*. A context has a
**title**, a **description** and a **list of files**; it is meant to let each evaluation (or acceptance)
criterion of a ticket group the files that implement it and explain the work done in them.
Files that no context mentions are listed at the end under *Files without context*.

The description supports paragraphs, `- ` lists, `**bold**`, `` `code` `` and code references. A sentence
written as a link points at the diff lines with an arrow ([LeaderLine](https://anseki.github.io/leader-line/)):
hovering previews it and clicking pins it (the file is expanded and scrolled into view; `Esc` unpins).
If the code is off screen, the sentence shows `↓ code` or `↑ code` to tell which way it is.

```markdown
[add() now throws TypeError if an argument is not a number](src/math.js#L2-L4).
[sub() was removed](src/math.js#old-L5-L7) and [main uses mul()](src/main.js#L3).
- Covered by `src/math.test.js`
```

`#L10` / `#L10-L20` are lines of the new version; `#old-L5` of the old one (deleted lines); no anchor
points at the whole file. A `` `path` `` in code that matches a file in the diff is also a reference.

Contexts are stored per compared branch in `.git/local-pr-review/contexts/<branch>.json` (outside the
working tree). Edit them in the UI (**New**, pencil, trash) or as JSON (**JSON**), and an external tool
can generate them from the ticket:

```bash
curl -X PUT -H 'Content-Type: application/json' \
  'http://127.0.0.1:4317/api/pull/contexts?head=feature/ticket-42&repo=/path/to/repo' \
  -d '{"contexts":[{"title":"AC-1: …","description":"…","files":["src/math.js"]}]}'
```

`id` is optional (it is generated from the title). PUT replaces all the contexts of the branch.

## Contexts from Claude (MCP, skill and agent)

Whoever implemented the ticket, person or AI, already knows the acceptance criteria and the code. An MCP
server lets Claude (or any other MCP client) read the PR and save the contexts directly, without the app
running; the app shows them as soon as it is opened.

```bash
npm install
./scripts/install-claude.sh        # local-pr-review MCP + review-contexts skill + review-context-writer agent
```

The script registers the server for all your projects (`claude mcp add --scope user`) and links the skill
and the agent into `~/.claude`. Restart Claude Code and, in the repo of the branch to review, ask for example
*"create the review contexts for this branch from SHORT-17.md"*, or use the
`/mcp__local-pr-review__create_review_contexts` command. `./scripts/install-claude.sh --uninstall` undoes it.

| Tool | What it does |
|---|---|
| `get_pull_request` | Commits, changed files with the line ranges visible in the diff, and existing contexts |
| `get_file_diffs` | Diff of several files with old and new line numbers, to cite `#L…` and `#old-L…` |
| `get_contexts` | Saved contexts of the branch (JSON) |
| `save_contexts` | Checks against the diff (files and lines outside the diff, files without a context) and saves; `dry_run` only checks, `mode: "upsert"` keeps the other contexts |

`repo` is optional (defaults to the directory the server runs in), as are `head` (the current branch) and
`base` (main/master/develop). For another MCP client: `npx tsx src/mcp/main.ts --repo /path/to/repo`.

## Architecture (MVC)

```
src/
  types/                 Shared types and interfaces (server and client)
  mcp/                   MCP server (stdio) and ReviewContextService: read the PR and check/save contexts
  server/
    models/              GitRepository, PullRequest, DiffParser, CommitLogParser, GitCommandRunner, ContextStore
    controllers/         PullRequestController and ContextController (validate input, delegate, reply JSON)
    routes/              ApiRouter (endpoints -> controller actions)
  client/
    models/              Pure logic: API, file tree, split diff, highlighting, dates
    controllers/         Observable store + PullRequestController and DiffViewController
    views/               React components (presentation only)
    styles/              Primer-like styles (light/dark following the system)
```

API: `GET /api/repository`, `/api/pull/summary`, `/api/pull/files` (`base`, `head`, optional `repo`),
`/api/commits/:sha` and `GET`/`PUT /api/pull/contexts` (`head`, optional `repo`). The server listens only on `127.0.0.1` and runs git without a shell.
