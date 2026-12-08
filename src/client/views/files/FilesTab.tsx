import { useEffect, useMemo } from 'react';
import type { DiffViewMode, FilesViewProps, SegmentOption } from '../../../types';
import { useStore } from '../../controllers/useStore';
import { FilePresenter } from '../../models/FilePresenter';
import { FileTreeBuilder } from '../../models/FileTreeBuilder';
import { BlankSlate, LoadingState } from '../common/Feedback';
import { Icon } from '../common/Icon';
import { SegmentedControl } from '../common/SegmentedControl';
import { CommitFilter } from './CommitFilter';
import { FileDiffView } from './FileDiffView';
import { FileTree } from './FileTree';

const MODE_OPTIONS: SegmentOption<DiffViewMode>[] = [
  { value: 'unified', label: 'Unified' },
  { value: 'split', label: 'Split' },
];

export function FilesTab({ controller, state, diffView }: FilesViewProps) {
  const view = useStore(diffView);
  const tree = useMemo(() => FileTreeBuilder.build(state.diff?.files ?? []), [state.diff]);
  const files = useMemo(() => FileTreeBuilder.flatten(tree), [tree]);
  const viewedCount = files.filter((file) => view.viewed.has(file.path)).length;
  const selectedCommit = controller.selectedCommit();

  useEffect(() => {
    diffView.setScope(`${state.repoPath}:${state.base}...${state.head}`);
  }, [diffView, state.repoPath, state.base, state.head]);

  const jumpTo = (path: string): void => {
    diffView.setActive(path);
    document.getElementById(FilePresenter.anchor(path))?.scrollIntoView({ block: 'start' });
  };

  return (
    <div className="files-tab">
      <div className="pr-toolbar">
        <div className="pr-toolbar-group">
          <button
            type="button"
            className={`btn btn-sm btn-icon ${view.treeVisible ? 'is-active' : ''}`}
            onClick={() => diffView.toggleTree()}
            aria-label={view.treeVisible ? 'Hide file tree' : 'Show file tree'}
            aria-pressed={view.treeVisible}
          >
            <Icon name="sidebar" />
          </button>
          <CommitFilter commits={state.summary?.commits ?? []} value={state.commitSha} onChange={(sha) => controller.selectCommit(sha)} />
        </div>
        <div className="pr-toolbar-group">
          <span className="viewed-progress">
            {viewedCount} / {files.length} files viewed
          </span>
          <SegmentedControl label="Diff view" options={MODE_OPTIONS} value={view.mode} onChange={(mode) => diffView.setMode(mode)} />
        </div>
      </div>

      {selectedCommit && (
        <div className="commit-banner">
          <Icon name="git-commit" />
          <span>
            Showing changes from <code>{selectedCommit.shortSha}</code> <strong>{selectedCommit.subject}</strong>
          </span>
          <button type="button" className="btn-link" onClick={() => controller.selectCommit(null)}>
            Show all changes
          </button>
        </div>
      )}

      {state.diffStatus === 'loading' && <LoadingState label="Loading diff…" />}
      {state.diffStatus === 'ready' && files.length === 0 && <BlankSlate icon="file-diff" title="No files changed" />}
      {state.diffStatus === 'ready' && files.length > 0 && (
        <div className={`files-layout ${view.treeVisible ? 'has-tree' : ''}`}>
          {view.treeVisible && (
            <aside className="files-tree-pane">
              <FileTree nodes={tree} activePath={view.activePath} viewed={view.viewed} onSelect={jumpTo} />
            </aside>
          )}
          <div className="files-list">
            {files.map((file) => (
              <FileDiffView
                key={file.path}
                file={file}
                mode={view.mode}
                isViewed={view.viewed.has(file.path)}
                isCollapsed={view.collapsed.has(file.path)}
                isRevealed={view.revealed.has(file.path)}
                diffView={diffView}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
