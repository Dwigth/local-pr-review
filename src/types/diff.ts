export type FileStatus = 'added' | 'modified' | 'deleted' | 'renamed' | 'copied';

export type DiffLineKind = 'context' | 'addition' | 'deletion';

export interface DiffLine {
  kind: DiffLineKind;
  content: string;
  oldNumber: number | null;
  newNumber: number | null;
  noNewlineAtEnd: boolean;
}

export interface DiffHunk {
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

export interface FileDiff {
  path: string;
  /** Previous path, only set for renamed or copied files. */
  oldPath: string | null;
  status: FileStatus;
  additions: number;
  deletions: number;
  isBinary: boolean;
  oldMode: string | null;
  newMode: string | null;
  hunks: DiffHunk[];
}

export interface DiffStats {
  files: number;
  additions: number;
  deletions: number;
}

export interface DiffResult {
  files: FileDiff[];
  stats: DiffStats;
}
