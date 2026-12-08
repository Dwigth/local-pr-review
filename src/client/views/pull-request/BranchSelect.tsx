import type { BranchList } from '../../../types';
import { Icon } from '../common/Icon';

interface BranchSelectProps {
  label: string;
  value: string;
  branches: BranchList;
  onChange: (value: string) => void;
}

/** Native select styled as GitHub's blue branch label. */
export function BranchSelect({ label, value, branches, onChange }: BranchSelectProps) {
  const known = branches.local.includes(value) || branches.remote.includes(value);
  return (
    <label className="branch-select" title={`${label}: ${value}`}>
      <span className="sr-only">{label}</span>
      <Icon name="git-branch" size={14} />
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {!known && <option value={value}>{value}</option>}
        <optgroup label="Branches">
          {branches.local.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </optgroup>
        {branches.remote.length > 0 && (
          <optgroup label="Remote branches">
            {branches.remote.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </optgroup>
        )}
      </select>
      <Icon name="chevron-down" size={14} />
    </label>
  );
}
