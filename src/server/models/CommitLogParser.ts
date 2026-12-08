import type { Commit } from '../../types';

const FIELD = '\x1f';
const RECORD = '\x1e';

/** Parses `git log` output produced with {@link CommitLogParser.FORMAT}. */
export class CommitLogParser {
  static readonly FORMAT = ['%H', '%P', '%an', '%ae', '%aI', '%cn', '%ce', '%cI', '%s', '%b'].join('%x1f') + '%x1e';

  parse(output: string): Commit[] {
    return output
      .split(RECORD)
      .map((record) => record.replace(/^\n+/, ''))
      .filter(Boolean)
      .map((record) => this.toCommit(record.split(FIELD)));
  }

  private toCommit(fields: string[]): Commit {
    const [sha = '', parents = '', authorName = '', authorEmail = '', authoredAt = '', committerName = '',
      committerEmail = '', committedAt = '', subject = '', body = ''] = fields;
    return {
      sha,
      shortSha: sha.slice(0, 7),
      parents: parents.split(' ').filter(Boolean),
      author: { name: authorName, email: authorEmail },
      authoredAt,
      committer: { name: committerName, email: committerEmail },
      committedAt,
      subject,
      body: body.trim(),
    };
  }
}
