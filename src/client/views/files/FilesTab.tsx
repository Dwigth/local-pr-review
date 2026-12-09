import { useEffect, useMemo } from 'react';
import type { DiffViewMode, FileGrouping, FilesViewProps, SegmentOption } from '../../../types';
import { useStore } from '../../controllers/useStore';
import { ContextGrouper } from '../../models/ContextGrouper';
import { FilePresenter } from '../../models/FilePresenter';
import { FileTreeBuilder } from '../../models/FileTreeBuilder';
import { BlankSlate, LoadingState } from '../common/Feedback';
import { Icon } from '../common/Icon';
import { SegmentedControl } from '../common/SegmentedControl';
import { ContextEditorDialog } from '../contexts/ContextEditorDialog';
import { ContextFileList } from '../contexts/ContextFileList';
import { ContextJsonDialog } from '../contexts/ContextJsonDialog';
import { ContextPanel } from '../contexts/ContextPanel';
import { ReferenceConnector } from '../contexts/ReferenceConnector';
import { CommitFilter } from './CommitFilter';
import { FileDiffView } from './FileDiffView';
import { FileTree } from './FileTree';

const MODE_OPTIONS: SegmentOption<DiffViewMode>[] = [
  { value: 'unified', label: 'Unified' },
  { value: 'split', label: 'Split' },
];

const GROUPING_OPTIONS: SegmentOption<FileGrouping>[] = [
  { value: 'tree', label: 'Files' },
  { value: 'context', label: 'Contexts' },
];

export function FilesTab({ controller, state, diffView, contexts }: FilesViewProps) {
  const view = useStore(diffView);
  const contextState = useStore(contexts);
  const tree = useMemo(() => FileTreeBuilder.build(state.diff?.files ?? []), [state.diff]);
  const files = useMemo(() => FileTreeBuilder.flatten(tree), [tree]);
  const diffPaths = useMemo(() => new Set(files.map((file) => file.path)), [files]);
  const sections = useMemo(() => ContextGrouper.group(contextState.contexts, files), [contextState.contexts, files]);
  const references = useMemo(() => ContextGrouper.references(sections), [sections]);
  const byContext = view.grouping === 'context';
  const viewedCount = files.filter((file) => view.viewed.has(file.path)).length;
  const selectedCommit = controller.selectedCommit();

  useEffect(() => {
    diffView.setScope(`${state.repoPath}:${state.base}...${state.head}`);
  }, [diffView, state.repoPath, state.base, state.head]);

  useEffect(() => {
    contexts.load(state.repoPath, state.head);
  }, [contexts, state.repoPath, state.head]);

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
            aria-label={`${view.treeVisible ? 'Hide' : 'Show'} ${byContext ? 'context panel' : 'file tree'}`}
            aria-pressed={view.treeVisible}
          >
            <Icon name="sidebar" />
          </button>
          <SegmentedControl label="Group files by" options={GROUPING_OPTIONS} value={view.grouping} onChange={(grouping) => diffView.setGrouping(grouping)} />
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
        <div className={`files-layout ${view.treeVisible ? (byContext ? 'has-context-pane' : 'has-tree') : ''}`}>
          {view.treeVisible && (
            <aside className="files-tree-pane">
              {byContext ? (
                <ContextPanel sections={sections} state={contextState} view={view} contexts={contexts} diffView={diffView} diffPaths={diffPaths} />
              ) : (
                <FileTree nodes={tree} activePath={view.activePath} viewed={view.viewed} onSelect={jumpTo} />
              )}
            </aside>
          )}
          {byContext ? (
            <ContextFileList sections={sections} view={view} diffView={diffView} />
          ) : (
            <div className="files-list">
              {files.map((file) => (
                <FileDiffView
                  key={file.path}
                  domId={FilePresenter.anchor(file.path)}
                  file={file}
                  mode={view.mode}
                  isViewed={view.viewed.has(file.path)}
                  isCollapsed={view.collapsed.has(file.path)}
                  isRevealed={view.revealed.has(file.path)}
                  diffView={diffView}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {byContext && <ReferenceConnector contexts={contexts} state={contextState} view={view} references={references} />}
      {contextState.draft && (
        <ContextEditorDialog key={contextState.draft.id ?? 'new'} draft={contextState.draft} state={contextState} files={files} contexts={contexts} />
      )}
      {contextState.jsonEditorOpen && <ContextJsonDialog state={contextState} contexts={contexts} />}
    </div>
  );
}
