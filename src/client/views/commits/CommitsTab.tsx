import { useMemo } from 'react';
import type { Commit } from '../../../types';
import { CommitGrouper } from '../../models/CommitGrouper';
import { Icon } from '../common/Icon';
import { CommitRow } from './CommitRow';

interface CommitsTabProps {
  commits: Commit[];
  onOpenCommit: (sha: string) => void;
}

export function CommitsTab({ commits, onOpenCommit }: CommitsTabProps) {
  const groups = useMemo(() => CommitGrouper.group(commits), [commits]);

  return (
    <div className="timeline">
      {groups.map((group) => (
        <section key={group.key} className="TimelineItem">
          <div className="TimelineItem-badge">
            <Icon name="git-commit" />
          </div>
          <div className="TimelineItem-body">
            <h2 className="TimelineItem-heading">{group.label}</h2>
            <ol className="Box">
              {group.commits.map((commit) => (
                <CommitRow key={commit.sha} commit={commit} onOpen={onOpenCommit} />
              ))}
            </ol>
          </div>
        </section>
      ))}
    </div>
  );
}
