import type { Commit, CommitGroup } from '../../types';
import { DateFormatter } from './DateFormatter';

/** Groups commits by commit day, keeping their original (oldest first) order. */
export class CommitGrouper {
  static group(commits: Commit[]): CommitGroup[] {
    const groups = new Map<string, CommitGroup>();
    for (const commit of commits) {
      const key = DateFormatter.dayKey(commit.committedAt);
      const group = groups.get(key) ?? { key, label: `Commits on ${DateFormatter.day(commit.committedAt)}`, commits: [] };
      group.commits.push(commit);
      groups.set(key, group);
    }
    return [...groups.values()];
  }
}
