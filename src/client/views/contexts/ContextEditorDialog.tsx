import { useMemo, useState } from 'react';
import type { ContextDraft, ContextState, FileDiff } from '../../../types';
import type { ContextController } from '../../controllers/ContextController';
import { FilePresenter } from '../../models/FilePresenter';
import { Icon } from '../common/Icon';
import { ModalDialog } from './ModalDialog';

interface ContextEditorDialogProps {
  draft: ContextDraft;
  state: ContextState;
  files: FileDiff[];
  contexts: ContextController;
}

/** Create or edit one context: title, description and the files it groups. */
export function ContextEditorDialog({ draft: initial, state, files, contexts }: ContextEditorDialogProps) {
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState('');
  const selected = useMemo(() => new Set(draft.files), [draft.files]);
  // Files already in the context but outside the current diff stay selectable, so editing never drops them silently.
  const extraPaths = draft.files.filter((path) => !files.some((file) => file.path === path));
  const lowered = query.trim().toLowerCase();
  const visibleFiles = files.filter((file) => file.path.toLowerCase().includes(lowered));

  const toggle = (path: string): void => {
    setDraft({ ...draft, files: selected.has(path) ? draft.files.filter((item) => item !== path) : [...draft.files, path] });
  };
  const selectVisible = (): void => {
    setDraft({ ...draft, files: [...new Set([...draft.files, ...visibleFiles.map((file) => file.path)])] });
  };

  return (
    <ModalDialog
      title={initial.id ? 'Edit context' : 'New context'}
      submitLabel={state.saving ? 'Saving…' : 'Save context'}
      submitDisabled={state.saving || !draft.title.trim()}
      error={state.error}
      onClose={() => contexts.closeEditor()}
      onSubmit={() => void contexts.saveDraft(draft)}
    >
      <label className="form-field">
        <span className="form-label">Title</span>
        <input
          className="form-control"
          value={draft.title}
          onChange={(event) => setDraft({ ...draft, title: event.target.value })}
          placeholder="e.g. AC-2: Invalid refs return 404"
          maxLength={200}
          required
          autoFocus
        />
      </label>

      <label className="form-field">
        <span className="form-label">Description</span>
        <textarea
          className="form-control context-description-input"
          value={draft.description}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          rows={8}
          placeholder={'Describe the work done for this context.\n\n- [Refs are validated before running git](src/server/models/GitRepository.ts#L52-L60)'}
        />
        <span className="form-hint">
          <Icon name="link" size={12} /> <code>[sentence](path#L10-L20)</code> draws a line from the sentence to those lines (
          <code>#old-L5</code> for removed lines, no anchor for the whole file). <code>**bold**</code>, <code>`code`</code> and{' '}
          <code>- lists</code> are supported.
        </span>
      </label>

      <fieldset className="form-field context-file-picker">
        <legend className="form-label">
          Files <span className="color-fg-muted">({draft.files.length} selected)</span>
        </legend>
        <div className="context-file-picker-tools">
          <input className="form-control" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter files…" aria-label="Filter files" />
          <button type="button" className="btn btn-sm" onClick={selectVisible} disabled={visibleFiles.length === 0}>
            Select shown
          </button>
        </div>
        <ul className="context-file-options">
          {visibleFiles.map((file) => {
            const appearance = FilePresenter.appearance(file.status);
            return (
              <li key={file.path}>
                <label>
                  <input type="checkbox" checked={selected.has(file.path)} onChange={() => toggle(file.path)} />
                  <Icon name={appearance.icon} className={appearance.className} label={appearance.label} />
                  <span className="context-file-path">{file.path}</span>
                </label>
              </li>
            );
          })}
          {extraPaths.map((path) => (
            <li key={path} className="context-file-missing">
              <label>
                <input type="checkbox" checked onChange={() => toggle(path)} />
                <Icon name="file" className="color-fg-muted" />
                <span className="context-file-path">{path}</span>
                <span className="color-fg-muted">not in this diff</span>
              </label>
            </li>
          ))}
          {visibleFiles.length === 0 && extraPaths.length === 0 && <li className="color-fg-muted">No files match.</li>}
        </ul>
      </fieldset>
    </ModalDialog>
  );
}
