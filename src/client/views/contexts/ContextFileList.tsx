import { memo } from 'react';
import type { ContextSection, DiffViewState } from '../../../types';
import type { DiffViewController } from '../../controllers/DiffViewController';
import { FileDiffView } from '../files/FileDiffView';
import { Icon } from '../common/Icon';

interface ContextFileListProps {
  sections: ContextSection[];
  view: DiffViewState;
  diffView: DiffViewController;
}

/**
 * Diffs grouped by context. Memoized so hovering code references (context state) does not re-render
 * every diff. A file in several contexts is rendered in each of them.
 */
export const ContextFileList = memo(function ContextFileList({ sections, view, diffView }: ContextFileListProps) {
  return (
    <div className="files-list">
      {sections.map(({ context, files, missing, sectionId }) => (
        <section key={sectionId} id={sectionId} className="context-section" aria-label={context?.title ?? 'Files without context'}>
          <header className="context-section-header">
            <Icon name={context ? 'tasklist' : 'stack'} className="color-fg-muted" />
            <h2>{context?.title ?? 'Files without context'}</h2>
            <span className="color-fg-muted">
              {files.length} {files.length === 1 ? 'file' : 'files'}
            </span>
          </header>
          {missing.length > 0 && (
            <p className="context-section-note">
              Also lists {missing.length} {missing.length === 1 ? 'file' : 'files'} not changed in this comparison.
            </p>
          )}
          {files.length === 0 && <div className="context-section-empty">No file of this context changed in this comparison.</div>}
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
        </section>
      ))}
    </div>
  );
});
