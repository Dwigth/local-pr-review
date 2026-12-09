import { useState } from 'react';
import type { ContextSection, ContextState, DiffViewState } from '../../../types';
import type { ContextController } from '../../controllers/ContextController';
import type { DiffViewController } from '../../controllers/DiffViewController';
import { CodeReferenceLocator } from '../../models/CodeReferenceLocator';
import { FilePresenter } from '../../models/FilePresenter';
import { Counter } from '../common/Counter';
import { ErrorBanner, LoadingState } from '../common/Feedback';
import { Icon } from '../common/Icon';
import { ContextDescription } from './ContextDescription';

interface ContextPanelProps {
  sections: ContextSection[];
  state: ContextState;
  view: DiffViewState;
  contexts: ContextController;
  diffView: DiffViewController;
  diffPaths: ReadonlySet<string>;
}

/** Side pane of the context grouping: each context's title, description (with code references) and files. */
export function ContextPanel({ sections, state, view, contexts, diffView, diffPaths }: ContextPanelProps) {
  const hasContexts = state.contexts.length > 0;

  return (
    <div className="context-panel">
      <div className="context-panel-header">
        <h2 className="context-panel-title">
          <Icon name="tasklist" />
          Contexts
          <Counter value={state.contexts.length} />
        </h2>
        <div className="context-panel-actions">
          <button type="button" className="btn btn-sm" onClick={() => contexts.setJsonEditorOpen(true)} title="Import or export contexts as JSON">
            JSON
          </button>
          <button type="button" className="btn btn-sm" onClick={() => contexts.openNew()}>
            <Icon name="plus" />
            New
          </button>
        </div>
      </div>

      {state.error && !state.draft && !state.jsonEditorOpen && <ErrorBanner message={state.error} />}
      {state.status === 'loading' && <LoadingState label="Loading contexts…" />}
      {state.status === 'ready' && !hasContexts && (
        <div className="context-panel-empty">
          <p>
            Group the changed files by what they accomplish, e.g. one context per acceptance criterion of the ticket, and describe the
            work done in them.
          </p>
          <p className="color-fg-muted">
            In the description, <code>[a sentence](path/to/file.ts#L10-L20)</code> points at the code with a line.
          </p>
        </div>
      )}

      {sections.map((section) => (
        <ContextCard
          key={section.sectionId}
          section={section}
          state={state}
          view={view}
          contexts={contexts}
          diffView={diffView}
          diffPaths={diffPaths}
        />
      ))}
    </div>
  );
}

interface ContextCardProps extends Omit<ContextPanelProps, 'sections'> {
  section: ContextSection;
}

function ContextCard({ section, state, view, contexts, diffView, diffPaths }: ContextCardProps) {
  const [open, setOpen] = useState(section.context !== null);
  const { context, files, missing, sectionId } = section;
  const title = context?.title ?? 'Files without context';

  const jumpToSection = (): void => {
    document.getElementById(sectionId)?.scrollIntoView({ block: 'start' });
  };
  const jumpToFile = (path: string): void => {
    diffView.setActive(path, sectionId);
    CodeReferenceLocator.file(path, sectionId)?.scrollIntoView({ block: 'start' });
  };
  const confirmRemove = (): void => {
    if (context && window.confirm(`Delete the context “${context.title}”? Its files stay in the diff.`)) void contexts.remove(context.id);
  };

  return (
    <article className={`context-card ${context ? '' : 'is-ungrouped'}`}>
      <header className="context-card-header">
        <button
          type="button"
          className="btn-octicon"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={open ? `Collapse ${title}` : `Expand ${title}`}
        >
          <Icon name={open ? 'chevron-down' : 'chevron-right'} />
        </button>
        <button type="button" className="context-card-title" onClick={jumpToSection} title={`Go to ${title}`}>
          {title}
        </button>
        <Counter value={files.length} />
        {context && (
          <>
            <button type="button" className="btn-octicon" onClick={() => contexts.openEdit(context)} aria-label={`Edit ${title}`} title="Edit">
              <Icon name="pencil" />
            </button>
            <button type="button" className="btn-octicon btn-octicon-danger" onClick={confirmRemove} aria-label={`Delete ${title}`} title="Delete">
              <Icon name="trash" />
            </button>
          </>
        )}
      </header>
      {open && (
        <div className="context-card-body">
          {context && (
            <ContextDescription
              blocks={section.blocks}
              contexts={contexts}
              diffView={diffView}
              diffPaths={diffPaths}
              pinnedReference={state.pinnedReference}
              sectionId={sectionId}
            />
          )}
          <ul className="context-card-files" aria-label={`Files of ${title}`}>
            {files.map((file) => {
              const appearance = FilePresenter.appearance(file.status);
              const isActive = view.activePath === file.path && view.activeSection === sectionId;
              return (
                <li key={file.path}>
                  <button type="button" className={`tree-row ${isActive ? 'is-active' : ''}`} onClick={() => jumpToFile(file.path)} title={file.path}>
                    <Icon name={appearance.icon} className={appearance.className} label={appearance.label} />
                    <span className="tree-name context-file-path">{file.path}</span>
                    {view.viewed.has(file.path) && <Icon name="check" className="color-fg-muted" label="Viewed" />}
                  </button>
                </li>
              );
            })}
            {missing.map((path) => (
              <li key={path} className="context-file-missing" title="Not changed in this comparison">
                <Icon name="file" className="color-fg-muted" />
                <span className="tree-name context-file-path">{path}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
