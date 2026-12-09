import { ContextMarkup } from '../client/models/ContextMarkup';
import { ContextStore } from '../server/models/ContextStore';
import { PullRequest } from '../server/models/PullRequest';
import type { RepositoryRegistry } from '../server/models/RepositoryRegistry';
import type { ContextsResponse, ContextsUpdate, DiffResult, FileDiff, ReviewContext } from '../types';

/** Which comparison a call is about; every field falls back to a sensible default. */
export interface ComparisonTarget {
  repo?: string;
  base?: string;
  head?: string;
}

export interface ResolvedComparison {
  repo: string;
  base: string;
  head: string;
}

export type SaveMode = 'replace' | 'upsert';

export interface ContextIssue {
  level: 'error' | 'warning' | 'info';
  context: string | null;
  message: string;
}

export interface SaveResult {
  saved: boolean;
  contexts: ReviewContext[];
  issues: ContextIssue[];
  storagePath: string | null;
}

const DIFF_LINE_LIMIT = 1500;

/**
 * Everything an AI assistant needs to write review contexts: what the pull request changes (with line
 * numbers it can cite), the current contexts, and a checked save that reports references that would not
 * point at visible code. Shared storage with the web app, so saved contexts show up there immediately.
 */
export class ReviewContextService {
  constructor(
    private readonly repositories: RepositoryRegistry,
    private readonly defaultRepo: string,
  ) {}

  /** head defaults to the checked-out branch, base to main/master/develop like the web app. */
  async resolve(target: ComparisonTarget): Promise<ResolvedComparison> {
    const repository = await this.repositories.get(target.repo?.trim() || this.defaultRepo);
    const branches = await repository.getBranches();
    const head = target.head?.trim() || branches.current;
    if (!head) throw new Error('HEAD is detached: pass "head" with the branch to review.');
    const base = target.base?.trim() || branches.defaultBase;
    if (!base) throw new Error('No base branch found: pass "base".');
    if (base === head) throw new Error(`base and head are both "${head}": pass the branch the work will be merged into as "base".`);
    return { repo: repository.info.path, base, head };
  }

  async describePullRequest(target: ComparisonTarget): Promise<string> {
    const comparison = await this.resolve(target);
    const { pullRequest, diff } = await this.open(comparison);
    const summary = await pullRequest.getSummary();
    const stored = await this.readContexts(comparison);
    const lines = [
      `# Pull request: ${comparison.head} → ${comparison.base}`,
      `Repository: ${comparison.repo}`,
      `Diff: ${summary.stats.files} files, +${summary.stats.additions} −${summary.stats.deletions} (from merge base ${summary.mergeBase.slice(0, 7)})`,
      `Existing review contexts: ${stored.contexts.length}${stored.contexts.length ? ` (${stored.contexts.map((context) => context.title).join('; ')})` : ''}`,
      '',
      `## Commits (${summary.commits.length})`,
      ...summary.commits.map((commit) => `- ${commit.shortSha} ${commit.subject}`),
      '',
      '## Changed files',
      'Line ranges are the lines visible in the diff; references must point inside them to draw an arrow to code.',
      ...diff.files.map((file) => `- ${ReviewContextService.describeFile(file)}`),
    ];
    return lines.join('\n');
  }

  /** Diff of the given files with old/new line numbers, ready to cite as path#L<new> or path#old-L<old>. */
  async describeFiles(target: ComparisonTarget, paths: string[]): Promise<string> {
    const { diff } = await this.open(await this.resolve(target));
    const byPath = new Map(diff.files.map((file) => [file.path, file]));
    const sections = paths.map((path) => {
      const file = byPath.get(path);
      if (!file) return `## ${path}\nNot changed in this pull request.`;
      return ReviewContextService.renderFile(file);
    });
    const legend = 'Columns: old line, new line, change (+ added, - removed), code. Cite new lines as `path#L12-L20`, removed lines as `path#old-L5-L7`.';
    return [legend, ...sections].join('\n\n');
  }

  async getContexts(target: ComparisonTarget): Promise<ContextsResponse> {
    return this.readContexts(await this.resolve(target));
  }

  /** Validates contexts against the diff; saves them unless dryRun or there are errors. */
  async saveContexts(target: ComparisonTarget, update: ContextsUpdate, options: { mode?: SaveMode; dryRun?: boolean } = {}): Promise<SaveResult> {
    const comparison = await this.resolve(target);
    let incoming: ReviewContext[];
    try {
      incoming = ContextStore.validate(update).contexts;
    } catch (error) {
      return { saved: false, contexts: [], issues: [{ level: 'error', context: null, message: (error as Error).message }], storagePath: null };
    }
    const store = await this.store(comparison);
    const existing = (await store.read(comparison.head)).contexts;
    const contexts = options.mode === 'upsert' ? ReviewContextService.upsert(existing, incoming) : incoming;
    const { diff } = await this.open(comparison);
    const issues = ReviewContextService.check(contexts, diff);
    if (options.dryRun || issues.some((issue) => issue.level === 'error')) {
      return { saved: false, contexts, issues, storagePath: null };
    }
    const saved = await store.write(comparison.head, { contexts });
    return { saved: true, contexts: saved.contexts, issues, storagePath: saved.storagePath };
  }

  /** Link to the Files changed tab of the web app, grouped by context once the user switches to it. */
  static reviewUrl({ repo, base, head }: ResolvedComparison, port = Number(process.env.PORT ?? 4317)): string {
    const params = new URLSearchParams({ repo, base, head, tab: 'files' });
    return `http://127.0.0.1:${port}/?${params.toString()}`;
  }

  /** Problems a reviewer would notice: files or lines outside the diff, contexts without evidence, uncovered files. */
  static check(contexts: readonly ReviewContext[], diff: DiffResult): ContextIssue[] {
    const issues: ContextIssue[] = [];
    const byPath = new Map(diff.files.map((file) => [file.path, file]));
    const paths = new Set(byPath.keys());
    const covered = new Set<string>();

    for (const context of contexts) {
      const add = (level: ContextIssue['level'], message: string) => issues.push({ level, context: context.title, message });
      for (const path of context.files) {
        if (byPath.has(path)) covered.add(path);
        else add('warning', `File "${path}" is not changed in this pull request.`);
      }
      if (context.files.length === 0) add('warning', 'The context lists no files.');

      const references = ContextMarkup.parse(context.description, paths, context.id).flatMap((block) =>
        (block.kind === 'paragraph' ? [block.inlines] : block.items).flat().filter((inline) => inline.kind === 'reference'),
      );
      if (references.length === 0) add('info', 'The description has no code references: add [sentence](path#L10-L20) so reviewers can jump to the evidence.');
      for (const { text, target } of references) {
        const file = byPath.get(target.path);
        const label = `Reference "${text}" → ${ContextMarkup.describe(target)}`;
        if (!file) {
          add('warning', `${label}: the file is not changed in this pull request.`);
          continue;
        }
        if (!context.files.includes(target.path)) add('info', `${label}: the file is not in this context's file list.`);
        if (target.startLine === null || target.endLine === null) continue;
        const visible = ReviewContextService.visibleLines(file, target.side);
        const inRange = [];
        for (let line = target.startLine; line <= target.endLine; line++) if (visible.has(line)) inRange.push(line);
        if (inRange.length === 0) {
          add('warning', `${label}: those lines are not in the diff, so the arrow will point at the file header. Visible ${target.side} lines: ${ReviewContextService.ranges([...visible]) || 'none'}.`);
        } else if (inRange.length < target.endLine - target.startLine + 1) {
          add('info', `${label}: only lines ${ReviewContextService.ranges(inRange)} are in the diff.`);
        }
      }
    }

    const uncovered = diff.files.map((file) => file.path).filter((path) => !covered.has(path));
    if (contexts.length && uncovered.length) {
      issues.push({ level: 'info', context: null, message: `Files in no context (shown under "Files without context"): ${uncovered.join(', ')}.` });
    }
    return issues;
  }

  private static upsert(existing: ReviewContext[], incoming: ReviewContext[]): ReviewContext[] {
    const byId = new Map(incoming.map((context) => [context.id, context]));
    const merged = existing.map((context) => byId.get(context.id) ?? context);
    const known = new Set(existing.map((context) => context.id));
    return [...merged, ...incoming.filter((context) => !known.has(context.id))];
  }

  private static visibleLines(file: FileDiff, side: 'new' | 'old'): Set<number> {
    const lines = new Set<number>();
    for (const hunk of file.hunks) {
      for (const line of hunk.lines) {
        const number = side === 'new' ? line.newNumber : line.oldNumber;
        if (number !== null) lines.add(number);
      }
    }
    return lines;
  }

  /** [1,2,3,7,9,10] → "1-3, 7, 9-10" */
  private static ranges(numbers: number[]): string {
    const sorted = [...numbers].sort((a, b) => a - b);
    const parts: string[] = [];
    for (let index = 0; index < sorted.length; index++) {
      const start = sorted[index]!;
      while (sorted[index + 1] === sorted[index]! + 1) index++;
      parts.push(start === sorted[index] ? `${start}` : `${start}-${sorted[index]}`);
    }
    return parts.join(', ');
  }

  private static describeFile(file: FileDiff): string {
    const rename = file.oldPath ? ` (from ${file.oldPath})` : '';
    if (file.isBinary) return `${file.path}${rename} — ${file.status}, binary`;
    const newLines = ReviewContextService.ranges([...ReviewContextService.visibleLines(file, 'new')]);
    const oldLines = ReviewContextService.ranges([...ReviewContextService.visibleLines(file, 'old')]);
    const visible = [newLines && `new L${newLines}`, oldLines && `old L${oldLines}`].filter(Boolean).join('; ');
    return `${file.path}${rename} — ${file.status}, +${file.additions} −${file.deletions}${visible ? ` [${visible}]` : ''}`;
  }

  private static renderFile(file: FileDiff): string {
    const header = `## ${file.path}${file.oldPath ? ` (renamed from ${file.oldPath})` : ''} — ${file.status}, +${file.additions} −${file.deletions}`;
    if (file.isBinary) return `${header}\nBinary file.`;
    if (file.hunks.length === 0) return `${header}\nNo content changes.`;
    const rows: string[] = [];
    let count = 0;
    for (const hunk of file.hunks) {
      rows.push(hunk.header);
      for (const line of hunk.lines) {
        if (++count > DIFF_LINE_LIMIT) {
          rows.push(`… diff truncated after ${DIFF_LINE_LIMIT} lines; read the file in the repository for the rest.`);
          return [header, '```diff', ...rows, '```'].join('\n');
        }
        const marker = line.kind === 'addition' ? '+' : line.kind === 'deletion' ? '-' : ' ';
        rows.push(`${String(line.oldNumber ?? '').padStart(5)} ${String(line.newNumber ?? '').padStart(5)} ${marker} ${line.content}`);
      }
    }
    return [header, '```diff', ...rows, '```'].join('\n');
  }

  private async open(comparison: ResolvedComparison): Promise<{ pullRequest: PullRequest; diff: DiffResult }> {
    const repository = await this.repositories.get(comparison.repo);
    const pullRequest = await PullRequest.open(repository, comparison.base, comparison.head);
    return { pullRequest, diff: await pullRequest.getDiff() };
  }

  private async store(comparison: ResolvedComparison): Promise<ContextStore> {
    return (await this.repositories.get(comparison.repo)).getContextStore();
  }

  private async readContexts(comparison: ResolvedComparison): Promise<ContextsResponse> {
    return (await this.store(comparison)).read(comparison.head);
  }
}
