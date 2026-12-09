import { useState } from 'react';
import type { ContextState } from '../../../types';
import type { ContextController } from '../../controllers/ContextController';
import { CopyButton } from '../common/CopyButton';
import { ModalDialog } from './ModalDialog';

interface ContextJsonDialogProps {
  state: ContextState;
  contexts: ContextController;
}

/** Whole-document JSON editor: paste contexts generated from a ticket, or copy them out. */
export function ContextJsonDialog({ state, contexts }: ContextJsonDialogProps) {
  const [text, setText] = useState(() => contexts.exportJson());

  return (
    <ModalDialog
      title="Contexts as JSON"
      submitLabel={state.saving ? 'Saving…' : 'Replace contexts'}
      submitDisabled={state.saving}
      error={state.error}
      onClose={() => contexts.setJsonEditorOpen(false)}
      onSubmit={() => void contexts.importJson(text)}
    >
      <p className="form-hint">
        <code>{'{ "contexts": [{ "title", "description", "files": [] }] }'}</code> — <code>id</code> is optional. Saving replaces every
        context of this branch.
        {state.storagePath && (
          <>
            {' '}
            Stored in <code>{state.storagePath}</code>.
          </>
        )}
      </p>
      <div className="context-json-editor">
        <textarea
          className="form-control"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={18}
          spellCheck={false}
          aria-label="Contexts JSON"
        />
        <CopyButton text={text} label="Copy JSON" className="btn-octicon context-json-copy" />
      </div>
    </ModalDialog>
  );
}
