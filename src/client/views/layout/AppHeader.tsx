import { useEffect, useState, type FormEvent } from 'react';
import type { PullRequestViewProps } from '../../../types';
import { Icon } from '../common/Icon';

export function AppHeader({ controller, state }: PullRequestViewProps) {
  const [path, setPath] = useState(state.repoPath);

  useEffect(() => setPath(state.repoPath), [state.repoPath]);

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    void controller.openRepository(path);
  };

  return (
    <header className="AppHeader">
      <div className="AppHeader-context">
        <Icon name="git-pull-request" size={24} className="AppHeader-logo" />
        <nav className="AppHeader-breadcrumb" aria-label="Repository">
          <span className="color-fg-muted">local</span>
          <span className="AppHeader-separator">/</span>
          <strong>{state.repository?.name ?? '…'}</strong>
        </nav>
      </div>
      <form className="AppHeader-repo" onSubmit={submit}>
        <Icon name="repo" className="AppHeader-repo-icon" />
        <input
          className="form-control"
          value={path}
          onChange={(event) => setPath(event.target.value)}
          placeholder="/path/to/repository"
          aria-label="Repository path (press Enter to open)"
          spellCheck={false}
        />
      </form>
    </header>
  );
}
