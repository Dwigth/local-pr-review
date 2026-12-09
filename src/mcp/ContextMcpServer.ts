import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { ReviewContextService, type ContextIssue } from './ReviewContextService';

const comparison = {
  repo: z.string().optional().describe('Path of the git repository. Defaults to the directory the server runs in (the current project).'),
  base: z.string().optional().describe('Branch the work will be merged into. Defaults to main/master/develop.'),
  head: z.string().optional().describe('Branch under review. Defaults to the checked-out branch.'),
};

const contextInput = z.object({
  id: z.string().optional().describe('Stable id; derived from the title when omitted. Reuse it to update a context with mode "upsert".'),
  title: z.string().describe('Short title, usually the acceptance criterion: "AC-2 — Unique aliases".'),
  description: z
    .string()
    .describe(
      'What was done for this criterion, written for a reviewer. Markup: paragraphs, "- " lists, **bold**, `code`, and code references ' +
        '[a sentence](path#L10-L20) (new lines), [a sentence](path#old-L5-L7) (removed lines), [a sentence](path) (whole file). ' +
        'Each reference draws an arrow from the sentence to that code.',
    ),
  files: z.array(z.string()).describe('Changed files that implement this criterion (paths as listed by get_pull_request).'),
});

/** MCP server exposing review contexts to AI assistants: read the PR, write contexts, check them, save them. */
export class ContextMcpServer {
  readonly server = new McpServer({ name: 'local-pr-review', version: '0.1.0' });

  constructor(private readonly service: ReviewContextService) {
    this.registerTools();
    this.registerPrompt();
  }

  private registerTools(): void {
    this.server.registerTool(
      'get_pull_request',
      {
        title: 'Get pull request',
        description:
          'Summary of a branch compared with its base like a GitHub pull request: commits, changed files with +/- counts and the line ' +
          'ranges visible in the diff, and the titles of existing review contexts. Start here.',
        inputSchema: comparison,
        annotations: { readOnlyHint: true },
      },
      async (args) => this.run(() => this.service.describePullRequest(args)),
    );

    this.server.registerTool(
      'get_file_diffs',
      {
        title: 'Get file diffs',
        description:
          'Diff of one or more changed files with old and new line numbers, to read what was done and cite exact lines in context ' +
          'descriptions. Ask for several files at once.',
        inputSchema: { ...comparison, paths: z.array(z.string()).min(1).describe('File paths from get_pull_request.') },
        annotations: { readOnlyHint: true },
      },
      async ({ paths, ...target }) => this.run(() => this.service.describeFiles(target, paths)),
    );

    this.server.registerTool(
      'get_contexts',
      {
        title: 'Get review contexts',
        description: 'Review contexts already saved for the branch, as JSON. Read them before changing contexts a person may have edited.',
        inputSchema: { repo: comparison.repo, head: comparison.head },
        annotations: { readOnlyHint: true },
      },
      async (args) => this.run(async () => JSON.stringify(await this.service.getContexts(args), null, 2)),
    );

    this.server.registerTool(
      'save_contexts',
      {
        title: 'Save review contexts',
        description:
          'Checks review contexts against the diff and saves them for the branch, where the local PR review app shows them. ' +
          'Reports files or lines outside the diff, references the arrow cannot reach, and files no context covers. ' +
          'Use dry_run first and fix the warnings. mode "replace" (default) replaces every context of the branch; "upsert" ' +
          'updates contexts with the same id and appends new ones, keeping the rest.',
        inputSchema: {
          ...comparison,
          contexts: z.array(contextInput).describe('One context per acceptance criterion, in the order a reviewer should read them.'),
          mode: z.enum(['replace', 'upsert']).optional(),
          dry_run: z.boolean().optional().describe('Only check; do not save.'),
        },
      },
      async ({ contexts, mode, dry_run, ...target }) =>
        this.run(async () => {
          const result = await this.service.saveContexts(target, { contexts }, { mode, dryRun: dry_run });
          const resolved = await this.service.resolve(target);
          const status = result.saved
            ? `Saved ${result.contexts.length} contexts to ${result.storagePath}.\nReview them at ${ReviewContextService.reviewUrl(resolved)} (switch "Files" to "Contexts").`
            : dry_run && !result.issues.some((issue) => issue.level === 'error')
              ? `Dry run: checked ${result.contexts.length} contexts; nothing was saved.`
              : 'Not saved: fix the errors below.';
          return [status, ContextMcpServer.formatIssues(result.issues)].join('\n\n');
        }),
    );
  }

  private registerPrompt(): void {
    this.server.registerPrompt(
      'create_review_contexts',
      {
        title: 'Create review contexts from a ticket',
        description: 'Group the changed files of the current branch by acceptance criterion and describe the work, with references to the code.',
        argsSchema: { ticket: z.string().describe('The ticket: its acceptance criteria, or a path or link where they are.') },
      },
      ({ ticket }) => ({
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: [
                'Create review contexts for the current branch with the local-pr-review tools, one per acceptance criterion of this ticket:',
                '',
                ticket,
                '',
                '1. Call get_pull_request, then get_file_diffs for the files that matter.',
                '2. For each criterion, pick the files that implement or test it and describe what was done in 2-5 sentences a reviewer can',
                '   verify. Turn the sentences that make a claim about the code into references: [sentence](path#L10-L20), or',
                '   [sentence](path#old-L5) for removed code. Cite only lines shown in the diff.',
                '3. If a criterion has no matching change, still add it and say so plainly: that is what the reviewer most needs to know.',
                '4. Call save_contexts with dry_run: true, fix every warning, then save. Report the link and any files left without context.',
              ].join('\n'),
            },
          },
        ],
      }),
    );
  }

  /** Errors become tool errors the model can read and act on, instead of protocol failures. */
  private async run(action: () => Promise<string>): Promise<CallToolResult> {
    try {
      return { content: [{ type: 'text', text: await action() }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: error instanceof Error ? error.message : String(error) }] };
    }
  }

  private static formatIssues(issues: ContextIssue[]): string {
    if (issues.length === 0) return 'No issues found.';
    return [
      `Issues (${issues.length}):`,
      ...issues.map((issue) => `- [${issue.level}]${issue.context ? ` ${issue.context}:` : ''} ${issue.message}`),
    ].join('\n');
  }
}
