import type { ComparisonSummary, CommitDiffResult } from './api';
import type { DiffLine, DiffResult, FileDiff } from './diff';
import type { BranchList, Commit, RepositoryInfo } from './git';

export type PullRequestTab = 'commits' | 'files';

export type DiffViewMode = 'unified' | 'split';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export type Listener = () => void;

export type IconName =
  | 'alert'
  | 'arrow-switch'
  | 'check'
  | 'chevron-down'
  | 'chevron-right'
  | 'copy'
  | 'diff-added'
  | 'diff-modified'
  | 'diff-removed'
  | 'diff-renamed'
  | 'file'
  | 'file-diff'
  | 'file-directory'
  | 'file-directory-open'
  | 'git-branch'
  | 'git-commit'
  | 'git-pull-request'
  | 'kebab-horizontal'
  | 'repo'
  | 'search'
  | 'sidebar';

/** Query-string state so a reload keeps the same view. */
export interface UrlParams {
  repo: string;
  base: string;
  head: string;
  tab: PullRequestTab;
  commit: string | null;
}

export interface PullRequestState {
  repoPath: string;
  repository: RepositoryInfo | null;
  branches: BranchList | null;
  base: string;
  head: string;
  tab: PullRequestTab;
  commitSha: string | null;
  repositoryStatus: LoadStatus;
  summary: ComparisonSummary | null;
  summaryStatus: LoadStatus;
  diff: DiffResult | CommitDiffResult | null;
  diffStatus: LoadStatus;
  error: string | null;
}

export interface DiffViewState {
  mode: DiffViewMode;
  treeVisible: boolean;
  activePath: string | null;
  viewed: ReadonlySet<string>;
  collapsed: ReadonlySet<string>;
  revealed: ReadonlySet<string>;
}

export interface CommitGroup {
  key: string;
  label: string;
  commits: Commit[];
}

export interface FileTreeNode {
  name: string;
  path: string;
  kind: 'directory' | 'file';
  children: FileTreeNode[];
  file: FileDiff | null;
}

/** One row of the side-by-side view; null means an empty filler cell. */
export interface SplitRow {
  left: DiffLine | null;
  right: DiffLine | null;
}

export interface FileStatusAppearance {
  icon: IconName;
  label: string;
  className: string;
}

export interface SegmentOption<TValue extends string> {
  value: TValue;
  label: string;
}

/** Highlighted HTML per diff line, keyed by the line object itself. */
export type HighlightedLines = ReadonlyMap<DiffLine, string>;
