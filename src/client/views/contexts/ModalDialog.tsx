import { useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import { Icon } from '../common/Icon';

interface ModalDialogProps {
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  submitDisabled?: boolean;
  error?: string | null;
  children: ReactNode;
}

/** Native modal <dialog> with a form: focus trapping, Escape and backdrop come from the browser. */
export function ModalDialog({ title, onClose, onSubmit, submitLabel, submitDisabled, error, children }: ModalDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <dialog ref={dialog} className="modal-dialog" aria-label={title} onCancel={(event) => {
      event.preventDefault();
      onClose();
    }}>
      <form className="modal-dialog-form" onSubmit={submit}>
        <header className="modal-dialog-header">
          <h2>{title}</h2>
          <button type="button" className="btn-octicon" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </header>
        <div className="modal-dialog-body">
          {error && (
            <div className="flash flash-error" role="alert">
              <Icon name="alert" />
              <span>{error}</span>
            </div>
          )}
          {children}
        </div>
        <footer className="modal-dialog-footer">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitDisabled}>
            {submitLabel}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
