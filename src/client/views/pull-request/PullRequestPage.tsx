import type { FilesViewProps } from '../../../types';
import { CommitsTab } from '../commits/CommitsTab';
import { BlankSlate, LoadingState } from '../common/Feedback';
import { FilesTab } from '../files/FilesTab';
import { PullRequestHeader } from './PullRequestHeader';
import { TabNav } from './TabNav';

export function PullRequestPage({ controller, state, diffView, contexts }: FilesViewProps) {
  const { summary } = state;
  const isEmpty = summary && summary.commits.length === 0 && summary.stats.files === 0;

  return (
    <>
      <div className="container-xl px-3">
        <PullRequestHeader controller={controller} state={state} />
        <TabNav controller={controller} state={state} />
      </div>
      {state.summaryStatus === 'loading' && <LoadingState label="Comparing branches…" />}
      {summary && state.summaryStatus === 'ready' && isEmpty && (
        <div className="container-xl px-3">
          <BlankSlate icon="git-pull-request" title="There isn’t anything to compare.">
            <strong>{state.base}</strong> is up to date with all commits from <strong>{state.head}</strong>.
          </BlankSlate>
        </div>
      )}
      {summary && state.summaryStatus === 'ready' && !isEmpty && state.tab === 'commits' && (
        <div className="container-xl px-3">
          <CommitsTab commits={summary.commits} onOpenCommit={(sha) => controller.selectCommit(sha)} />
        </div>
      )}
      {summary && state.summaryStatus === 'ready' && !isEmpty && state.tab === 'files' && (
        <FilesTab controller={controller} state={state} diffView={diffView} contexts={contexts} />
      )}
    </>
  );
}
