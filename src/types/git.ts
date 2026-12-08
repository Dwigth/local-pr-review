/** Identity of a commit author or committer. */
export interface GitAuthor {
  name: string;
  email: string;
}

/** A ref name (branch, tag, SHA) resolved to its full commit SHA. */
export interface ResolvedRef {
  name: string;
  sha: string;
}

export interface Commit {
  sha: string;
  shortSha: string;
  parents: string[];
  author: GitAuthor;
  authoredAt: string;
  committer: GitAuthor;
  committedAt: string;
  subject: string;
  body: string;
}

export interface BranchList {
  current: string | null;
  defaultBase: string | null;
  local: string[];
  remote: string[];
}

export interface RepositoryInfo {
  path: string;
  name: string;
}
