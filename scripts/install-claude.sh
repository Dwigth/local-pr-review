#!/usr/bin/env bash
# Installs the local-pr-review MCP server, skill and agent for Claude Code, for every project of this user.
# Re-run it after moving this repository. Pass --uninstall to remove them.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CLAUDE_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
SKILL_LINK="$CLAUDE_DIR/skills/review-contexts"
AGENT_LINK="$CLAUDE_DIR/agents/review-context-writer.md"

if [[ "${1:-}" == "--uninstall" ]]; then
  claude mcp remove --scope user local-pr-review || true
  rm -f "$SKILL_LINK" "$AGENT_LINK"
  echo "Removed the local-pr-review MCP server, skill and agent."
  exit 0
fi

command -v claude >/dev/null || { echo "Claude Code CLI (claude) not found in PATH." >&2; exit 1; }
[[ -x "$ROOT/node_modules/.bin/tsx" ]] || { echo "Run npm install in $ROOT first." >&2; exit 1; }

mkdir -p "$CLAUDE_DIR/skills" "$CLAUDE_DIR/agents"
ln -sfn "$ROOT/claude/skills/review-contexts" "$SKILL_LINK"
ln -sfn "$ROOT/claude/agents/review-context-writer.md" "$AGENT_LINK"

# The server runs in the project Claude Code was opened in, which becomes its default repository.
claude mcp remove --scope user local-pr-review >/dev/null 2>&1 || true
claude mcp add --scope user local-pr-review -- "$ROOT/node_modules/.bin/tsx" "$ROOT/src/mcp/main.ts"

echo "Installed: MCP server local-pr-review, skill review-contexts, agent review-context-writer."
echo "Restart Claude Code, then in a project: \"create review contexts for this branch from <ticket>\"."
