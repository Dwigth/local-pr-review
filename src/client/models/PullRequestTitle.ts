import type { Commit } from '../../types';

/** Default PR title like GitHub: the single commit subject, otherwise the humanized branch name. */
export class PullRequestTitle {
  static from(head: string, commits: Commit[]): string {
    if (commits.length === 1 && commits[0]) return commits[0].subject;
    const words = (head.split('/').pop() ?? head).replace(/[-_]+/g, ' ').trim();
    return words ? words[0]?.toUpperCase() + words.slice(1) : head;
  }
}
