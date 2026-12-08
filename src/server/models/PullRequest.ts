import type { ComparisonSummary, DiffResult, ResolvedRef } from '../../types';
import type { GitRepository } from './GitRepository';

/** A comparison of head against base, diffed from their merge base like a GitHub PR. */
export class PullRequest {
  private constructor(
    private readonly repository: GitRepository,
    readonly base: ResolvedRef,
    readonly head: ResolvedRef,
    readonly mergeBase: string,
  ) {}

  static async open(repository: GitRepository, baseRef: string, headRef: string): Promise<PullRequest> {
    const [base, head] = await Promise.all([repository.resolveRef(baseRef), repository.resolveRef(headRef)]);
    const mergeBase = await repository.getMergeBase(base.sha, head.sha);
    return new PullRequest(repository, base, head, mergeBase);
  }

  async getSummary(): Promise<ComparisonSummary> {
    const [commits, stats] = await Promise.all([
      this.repository.getCommits(this.base.sha, this.head.sha),
      this.repository.getDiffStats(this.mergeBase, this.head.sha),
    ]);
    return { repository: this.repository.info, base: this.base, head: this.head, mergeBase: this.mergeBase, commits, stats };
  }

  getDiff(): Promise<DiffResult> {
    return this.repository.getDiff(this.mergeBase, this.head.sha);
  }
}
