import type { ContextController } from '../client/controllers/ContextController';
import type { DiffViewController } from '../client/controllers/DiffViewController';
import type { PullRequestController } from '../client/controllers/PullRequestController';
import type { FileDiff } from './diff';
import type { HighlightedLines, PullRequestState } from './ui';

/** Props shared by views that read pull request state and dispatch to its controller. */
export interface PullRequestViewProps {
  controller: PullRequestController;
  state: PullRequestState;
}

export interface FilesViewProps extends PullRequestViewProps {
  diffView: DiffViewController;
  contexts: ContextController;
}

export interface DiffTableProps {
  file: FileDiff;
  highlighted: HighlightedLines;
}

export interface FileTreeSelection {
  activePath: string | null;
  viewed: ReadonlySet<string>;
  onSelect: (path: string) => void;
}
