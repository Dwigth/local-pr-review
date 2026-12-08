import { useState } from 'react';
import type { Commit } from '../../../types';
import { Avatar } from '../common/Avatar';
import { CopyButton } from '../common/CopyButton';
import { Icon } from '../common/Icon';
import { RelativeTime } from '../common/RelativeTime';

interface CommitRowProps {
  commit: Commit;
  onOpen: (sha: string) => void;
}

export function CommitRow({ commit, onOpen }: CommitRowProps) {
  const [expanded, setExpanded] = useState(false);
  const sameCommitter = commit.author.email === commit.committer.email;

  return (
    <li className="Box-row commit-row">
      <div className="commit-row-main">
        <p className="commit-title">
          <button type="button" className="Link--primary" onClick={() => onOpen(commit.sha)} title="View changes in this commit">
            {commit.subject}
          </button>
          {commit.body && (
            <button
              type="button"
              className="ellipsis-expander"
              aria-expanded={expanded}
              aria-label="Show commit description"
              onClick={() => setExpanded(!expanded)}
            >
              <Icon name="kebab-horizontal" size={12} />
            </button>
          )}
        </p>
        {expanded && <pre className="commit-desc">{commit.body}</pre>}
        <div className="commit-meta">
          <Avatar author={commit.author} />
          <strong>{commit.author.name}</strong>
          {sameCommitter ? (
            <span>committed <RelativeTime iso={commit.committedAt} /></span>
          ) : (
            <span>
              authored <RelativeTime iso={commit.authoredAt} /> · <strong>{commit.committer.name}</strong> committed{' '}
              <RelativeTime iso={commit.committedAt} />
            </span>
          )}
        </div>
      </div>
      <div className="BtnGroup">
        <button type="button" className="btn btn-sm BtnGroup-item text-mono" onClick={() => onOpen(commit.sha)} title="View changes in this commit">
          {commit.shortSha}
        </button>
        <CopyButton text={commit.sha} label="Copy full SHA" className="btn btn-sm BtnGroup-item" />
      </div>
    </li>
  );
}
