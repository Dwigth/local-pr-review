import type { IconName, PullRequestTab, PullRequestViewProps } from '../../../types';
import { Counter } from '../common/Counter';
import { DiffStatBlocks } from '../common/DiffStatBlocks';
import { Icon } from '../common/Icon';

interface TabDefinition {
  key: PullRequestTab;
  label: string;
  icon: IconName;
  count: number;
}

export function TabNav({ controller, state }: PullRequestViewProps) {
  const stats = state.summary?.stats ?? { files: 0, additions: 0, deletions: 0 };
  const tabs: TabDefinition[] = [
    { key: 'commits', label: 'Commits', icon: 'git-commit', count: state.summary?.commits.length ?? 0 },
    { key: 'files', label: 'Files changed', icon: 'file-diff', count: stats.files },
  ];

  return (
    <div className="tabnav">
      <nav className="tabnav-tabs" aria-label="Pull request tabs">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`tabnav-tab ${state.tab === tab.key ? 'selected' : ''}`}
            aria-current={state.tab === tab.key ? 'page' : undefined}
            onClick={() => controller.selectTab(tab.key)}
          >
            <Icon name={tab.icon} className="color-fg-muted" />
            {tab.label}
            <Counter value={tab.count} />
          </button>
        ))}
      </nav>
      <div className="tabnav-extra diffstat">
        <span className="color-fg-success">+{stats.additions.toLocaleString('en-US')}</span>
        <span className="color-fg-danger">−{stats.deletions.toLocaleString('en-US')}</span>
        <DiffStatBlocks additions={stats.additions} deletions={stats.deletions} />
      </div>
    </div>
  );
}
