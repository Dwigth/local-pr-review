import type { DiffResult, DiffStats } from './diff';
import type { BranchList, Commit, RepositoryInfo, ResolvedRef } from './git';

export interface RepositoryOverview {
  repository: RepositoryInfo;
  branches: BranchList;
}

export interface ComparisonQuery {
  repo?: string;
  base: string;
  head: string;
}

export interface ComparisonSummary {
  repository: RepositoryInfo;
  base: ResolvedRef;
  head: ResolvedRef;
  mergeBase: string;
  commits: Commit[];
  stats: DiffStats;
}

export interface CommitDiffResult extends DiffResult {
  commit: Commit;
}

export interface ApiErrorBody {
  error: string;
}

export type QueryParams = Record<string, string | undefined>;
