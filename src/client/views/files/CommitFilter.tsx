import type { Commit } from '../../../types';
import { Icon } from '../common/Icon';

interface CommitFilterProps {
  commits: Commit[];
  value: string | null;
  onChange: (sha: string | null) => void;
}

const ALL_COMMITS = '';

export function CommitFilter({ commits, value, onChange }: CommitFilterProps) {
  return (
    <label className="btn btn-sm select-button">
      <span className="sr-only">Filter changes by commit</span>
      <select value={value ?? ALL_COMMITS} onChange={(event) => onChange(event.target.value || null)}>
        <option value={ALL_COMMITS}>Changes from all commits</option>
        {commits.map((commit) => (
          <option key={commit.sha} value={commit.sha}>
            {commit.shortSha} — {commit.subject}
          </option>
        ))}
      </select>
      <Icon name="chevron-down" size={14} />
    </label>
  );
}
