import type { CommitDiffResult, ComparisonQuery, ComparisonSummary, DiffResult, RepositoryOverview } from '../../types';
import { ApiClient } from './ApiClient';

/** Typed access to the local review API. */
export class PullRequestApi {
  constructor(private readonly client = new ApiClient()) {}

  getRepository(repo?: string): Promise<RepositoryOverview> {
    return this.client.get('/repository', { repo });
  }

  getSummary(query: ComparisonQuery): Promise<ComparisonSummary> {
    return this.client.get('/pull/summary', this.toParams(query));
  }

  getFiles(query: ComparisonQuery): Promise<DiffResult> {
    return this.client.get('/pull/files', this.toParams(query));
  }

  getCommitDiff(sha: string, repo?: string): Promise<CommitDiffResult> {
    return this.client.get(`/commits/${encodeURIComponent(sha)}`, { repo });
  }

  private toParams({ repo, base, head }: ComparisonQuery): Record<string, string | undefined> {
    return { repo, base, head };
  }
}
