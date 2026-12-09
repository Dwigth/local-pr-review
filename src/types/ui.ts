import type { ComparisonSummary, CommitDiffResult } from './api';
import type { DiffLine, DiffResult, FileDiff } from './diff';
import type { CodeReference, ContextBlock, ReviewContext } from './context';
import type { BranchList, Commit, RepositoryInfo } from './git';

export type PullRequestTab = 'commits' | 'files';

export type DiffViewMode = 'unified' | 'split';

/** How the Files changed tab groups diffs: by folder tree or by review context. */
export type FileGrouping = 'tree' | 'context';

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
  | 'link'
  | 'pencil'
  | 'plus'
  | 'repo'
  | 'search'
  | 'sidebar'
  | 'stack'
  | 'tasklist'
  | 'trash'
  | 'x';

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
  grouping: FileGrouping;
  treeVisible: boolean;
  activePath: string | null;
  /** Context section of the active file: the same file can be listed in several contexts. */
  activeSection: string | null;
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

/** Context being edited: an existing one, or a draft for a new one (id null). */
export interface ContextDraft {
  id: string | null;
  title: string;
  description: string;
  files: string[];
}

export interface ContextState {
  /** "repo:head" the contexts belong to; contexts are stored per compare branch. */
  scope: string;
  status: LoadStatus;
  saving: boolean;
  contexts: ReviewContext[];
  storagePath: string | null;
  error: string | null;
  /** Reference under the pointer: previewed with a leader line. */
  hoveredReference: string | null;
  /** Clicked reference: its leader line stays until dismissed. */
  pinnedReference: string | null;
  draft: ContextDraft | null;
  jsonEditorOpen: boolean;
}

/** One block of the context-grouped file list. */
export interface ContextSection {
  /** null for the trailing "files without context" section. */
  context: ReviewContext | null;
  files: FileDiff[];
  /** Paths listed in the context that are not part of the current diff. */
  missing: string[];
  /** DOM id of the section in the file list. */
  sectionId: string;
  /** Parsed description. */
  blocks: ContextBlock[];
}

/** Every code reference of the rendered descriptions, by reference key. */
export type ReferenceIndex = ReadonlyMap<string, { target: CodeReference; sectionId: string }>;
