import type { BranchList, Commit, ComparisonQuery, PullRequestState, PullRequestTab, UrlParams } from '../../types';
import type { PullRequestApi } from '../models/PullRequestApi';
import type { UrlState } from '../models/UrlState';
import { Store } from './Store';

/** Coordinates repository, branch selection, tabs and data loading for the PR page. */
export class PullRequestController extends Store<PullRequestState> {
  private summaryRequest = 0;
  private diffRequest = 0;

  constructor(
    private readonly api: PullRequestApi,
    private readonly url: UrlState,
  ) {
    super(PullRequestController.initialState(url.read()));
  }

  initialize(): Promise<void> {
    return this.openRepository(this.state.repoPath);
  }

  async openRepository(repoPath: string): Promise<void> {
    const request = ++this.summaryRequest;
    this.diffRequest++;
    this.setState({ repositoryStatus: 'loading', summary: null, summaryStatus: 'idle', diff: null, diffStatus: 'idle', error: null });
    try {
      const overview = await this.api.getRepository(repoPath.trim() || undefined);
      if (request !== this.summaryRequest) return;
      const { base, head } = this.pickBranches(overview.branches);
      this.setState({
        repoPath: overview.repository.path,
        repository: overview.repository,
        branches: overview.branches,
        base,
        head,
        repositoryStatus: 'ready',
      });
      await this.loadComparison();
    } catch (error) {
      if (request === this.summaryRequest) this.setState({ repositoryStatus: 'error', error: this.message(error) });
    }
  }

  selectBranches(base: string, head: string): void {
    if (base === this.state.base && head === this.state.head) return;
    this.setState({ base, head, commitSha: null });
    void this.loadComparison();
  }

  swapBranches(): void {
    this.selectBranches(this.state.head, this.state.base);
  }

  selectTab(tab: PullRequestTab): void {
    this.setState({ tab });
    this.syncUrl();
    if (tab === 'files' && this.state.diffStatus === 'idle') void this.loadDiff();
  }

  /** Opens Files changed filtered to one commit, or to the whole range when sha is null. */
  selectCommit(sha: string | null): void {
    this.setState({ commitSha: sha, tab: 'files', diff: null, diffStatus: 'idle' });
    this.syncUrl();
    void this.loadDiff();
  }

  selectedCommit(): Commit | null {
    const { summary, diff, commitSha } = this.state;
    if (!commitSha) return null;
    const fromSummary = summary?.commits.find((commit) => commit.sha.startsWith(commitSha));
    return fromSummary ?? (diff && 'commit' in diff ? diff.commit : null);
  }

  private async loadComparison(): Promise<void> {
    if (!this.state.base || !this.state.head) return;
    const request = ++this.summaryRequest;
    this.diffRequest++;
    this.syncUrl();
    this.setState({ summaryStatus: 'loading', diff: null, diffStatus: 'idle', error: null });
    try {
      const summary = await this.api.getSummary(this.query());
      if (request !== this.summaryRequest) return;
      this.setState({ summary, summaryStatus: 'ready' });
      if (this.state.tab === 'files') await this.loadDiff();
    } catch (error) {
      if (request === this.summaryRequest) this.setState({ summary: null, summaryStatus: 'error', error: this.message(error) });
    }
  }

  private async loadDiff(): Promise<void> {
    if (!this.state.summary) return;
    const request = ++this.diffRequest;
    const { commitSha, repoPath } = this.state;
    this.setState({ diffStatus: 'loading', error: null });
    try {
      const diff = commitSha ? await this.api.getCommitDiff(commitSha, repoPath) : await this.api.getFiles(this.query());
      if (request === this.diffRequest) this.setState({ diff, diffStatus: 'ready' });
    } catch (error) {
      if (request === this.diffRequest) this.setState({ diffStatus: 'error', error: this.message(error) });
    }
  }

  /** Keeps URL branches when they exist; otherwise base = default branch and head = current branch. */
  private pickBranches(branches: BranchList): Pick<PullRequestState, 'base' | 'head'> {
    const all = [...branches.local, ...branches.remote];
    const base = all.includes(this.state.base) ? this.state.base : (branches.defaultBase ?? '');
    const fallbackHead = branches.current && branches.current !== base ? branches.current : branches.local.find((name) => name !== base);
    const head = all.includes(this.state.head) ? this.state.head : (fallbackHead ?? base);
    return { base, head };
  }

  private query(): ComparisonQuery {
    const { repoPath, base, head } = this.state;
    return { repo: repoPath, base, head };
  }

  private syncUrl(): void {
    const { repoPath, base, head, tab, commitSha } = this.state;
    this.url.write({ repo: repoPath, base, head, tab, commit: commitSha });
  }

  private message(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  private static initialState(params: UrlParams): PullRequestState {
    return {
      repoPath: params.repo,
      repository: null,
      branches: null,
      base: params.base,
      head: params.head,
      tab: params.tab,
      commitSha: params.commit,
      repositoryStatus: 'idle',
      summary: null,
      summaryStatus: 'idle',
      diff: null,
      diffStatus: 'idle',
      error: null,
    };
  }
}
