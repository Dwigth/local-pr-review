import { stat } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import type { BranchList, Commit, CommitDiffResult, DiffResult, DiffStats, RepositoryInfo, ResolvedRef } from '../../types';
import { HttpError } from '../errors/HttpError';
import { CommitLogParser } from './CommitLogParser';
import { ContextStore } from './ContextStore';
import { DiffParser } from './DiffParser';
import { GitCommandRunner } from './GitCommandRunner';

/** Fixed prefixes override user config (diff.noprefix, mnemonicPrefix) that would break parsing. */
const DIFF_FLAGS = ['--no-color', '--no-ext-diff', '--find-renames', '--src-prefix=a/', '--dst-prefix=b/'];
const BASE_CANDIDATES = ['main', 'master', 'develop', 'origin/main', 'origin/master', 'origin/develop'];
const LOCAL_PREFIX = 'refs/heads/';
const REMOTE_PREFIX = 'refs/remotes/';

/** Model for a local git repository: branches, commits and diffs. */
export class GitRepository {
  private readonly git: GitCommandRunner;
  private readonly logParser = new CommitLogParser();
  private readonly diffParser = new DiffParser();
  private contextStore: Promise<ContextStore> | null = null;

  private constructor(readonly info: RepositoryInfo) {
    this.git = new GitCommandRunner(info.path);
  }

  static async open(path: string): Promise<GitRepository> {
    const directory = resolve(path);
    const stats = await stat(directory).catch(() => null);
    if (!stats?.isDirectory()) throw HttpError.notFound(`Directory not found: ${directory}`);
    const root = (await new GitCommandRunner(directory).run(['rev-parse', '--show-toplevel'])).trim();
    return new GitRepository({ path: root, name: basename(root) });
  }

  async getBranches(): Promise<BranchList> {
    const [refsOutput, currentOutput] = await Promise.all([
      this.git.run(['for-each-ref', '--sort=-committerdate', '--format=%(refname)', LOCAL_PREFIX, REMOTE_PREFIX]),
      this.git.run(['branch', '--show-current']),
    ]);
    const refs = refsOutput.split('\n').filter(Boolean);
    const local = refs.filter((ref) => ref.startsWith(LOCAL_PREFIX)).map((ref) => ref.slice(LOCAL_PREFIX.length));
    const remote = refs
      .filter((ref) => ref.startsWith(REMOTE_PREFIX) && !ref.endsWith('/HEAD'))
      .map((ref) => ref.slice(REMOTE_PREFIX.length));
    const all = [...local, ...remote];
    const defaultBase = BASE_CANDIDATES.find((name) => all.includes(name)) ?? local[0] ?? null;
    return { current: currentOutput.trim() || null, defaultBase, local, remote };
  }

  async resolveRef(ref: string): Promise<ResolvedRef> {
    if (!ref || ref.startsWith('-')) throw HttpError.badRequest(`Invalid ref: ${ref}`);
    try {
      const sha = (await this.git.run(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])).trim();
      return { name: ref, sha };
    } catch {
      throw HttpError.notFound(`Ref not found: ${ref}`);
    }
  }

  /** Falls back to the base itself when histories are unrelated and no merge base exists. */
  async getMergeBase(baseSha: string, headSha: string): Promise<string> {
    try {
      return (await this.git.run(['merge-base', baseSha, headSha])).trim();
    } catch {
      return baseSha;
    }
  }

  async getCommits(fromSha: string, toSha: string): Promise<Commit[]> {
    const output = await this.git.run(['log', '--reverse', `--format=${CommitLogParser.FORMAT}`, `${fromSha}..${toSha}`]);
    return this.logParser.parse(output);
  }

  async getCommit(ref: string): Promise<Commit> {
    const { sha } = await this.resolveRef(ref);
    const [commit] = this.logParser.parse(await this.git.run(['log', '-1', `--format=${CommitLogParser.FORMAT}`, sha]));
    if (!commit) throw HttpError.notFound(`Commit not found: ${ref}`);
    return commit;
  }

  async getDiff(fromSha: string, toSha: string): Promise<DiffResult> {
    return this.diffParser.parse(await this.git.run(['diff', ...DIFF_FLAGS, fromSha, toSha]));
  }

  async getDiffStats(fromSha: string, toSha: string): Promise<DiffStats> {
    return this.diffParser.parseNumstat(await this.git.run(['diff', '--numstat', '--find-renames', fromSha, toSha]));
  }

  /** Merge commits are diffed against their first parent, like GitHub does. */
  async getCommitDiff(ref: string): Promise<CommitDiffResult> {
    const commit = await this.getCommit(ref);
    const patch = await this.git.run(['show', ...DIFF_FLAGS, '--format=', '--diff-merges=first-parent', commit.sha]);
    return { commit, ...this.diffParser.parse(patch) };
  }

  /** Shared by all worktrees of the repository, and never part of the working tree. */
  getContextStore(): Promise<ContextStore> {
    this.contextStore ??= this.git
      .run(['rev-parse', '--path-format=absolute', '--git-common-dir'])
      .then((output) => new ContextStore(output.trim()));
    this.contextStore.catch(() => (this.contextStore = null));
    return this.contextStore;
  }
}
