import type { PullRequestViewProps } from '../../../types';
import { PullRequestTitle } from '../../models/PullRequestTitle';
import { Icon } from '../common/Icon';
import { BranchSelect } from './BranchSelect';

export function PullRequestHeader({ controller, state }: PullRequestViewProps) {
  const { summary, branches, base, head } = state;
  const commits = summary?.commits ?? [];
  const author = commits.at(-1)?.author.name ?? 'Someone';
  const plural = commits.length === 1 ? 'commit' : 'commits';

  return (
    <div className="gh-header">
      <h1 className="gh-header-title">
        <bdi>{PullRequestTitle.from(head, commits)}</bdi>
        {summary && <span className="gh-header-number">{summary.head.sha.slice(0, 7)}</span>}
      </h1>
      <div className="gh-header-meta">
        <span className="State State--open">
          <Icon name="git-pull-request" />
          Open
        </span>
        <div className="gh-header-meta-text">
          <strong>{author}</strong> wants to merge {commits.length} {plural} into
          {branches && (
            <BranchSelect label="Base branch" value={base} branches={branches} onChange={(value) => controller.selectBranches(value, head)} />
          )}
          from
          {branches && (
            <BranchSelect label="Compare branch" value={head} branches={branches} onChange={(value) => controller.selectBranches(base, value)} />
          )}
          <button type="button" className="btn-octicon" onClick={() => controller.swapBranches()} aria-label="Swap base and compare" title="Swap base and compare">
            <Icon name="arrow-switch" />
          </button>
        </div>
      </div>
    </div>
  );
}
