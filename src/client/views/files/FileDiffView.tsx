import type { DiffViewMode, FileDiff } from '../../../types';
import type { DiffViewController } from '../../controllers/DiffViewController';
import { FilePresenter } from '../../models/FilePresenter';
import { CopyButton } from '../common/CopyButton';
import { DiffStatBlocks } from '../common/DiffStatBlocks';
import { Icon } from '../common/Icon';
import { FileDiffBody } from './FileDiffBody';

interface FileDiffViewProps {
  file: FileDiff;
  mode: DiffViewMode;
  isViewed: boolean;
  isCollapsed: boolean;
  isRevealed: boolean;
  diffView: DiffViewController;
}

export function FileDiffView({ file, mode, isViewed, isCollapsed, isRevealed, diffView }: FileDiffViewProps) {
  const changes = file.additions + file.deletions;

  return (
    <section id={FilePresenter.anchor(file.path)} className={`file ${isCollapsed ? 'is-collapsed' : ''}`}>
      <header className="file-header">
        <div className="file-info">
          <button
            type="button"
            className="btn-octicon"
            onClick={() => diffView.toggleCollapsed(file.path)}
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? 'Expand file' : 'Collapse file'}
          >
            <Icon name={isCollapsed ? 'chevron-right' : 'chevron-down'} />
          </button>
          <span className="file-changes">{file.isBinary ? 'BIN' : changes.toLocaleString('en-US')}</span>
          <DiffStatBlocks additions={file.additions} deletions={file.deletions} />
          <span className="file-path" title={file.path}>
            {file.oldPath && <span className="color-fg-muted">{file.oldPath} → </span>}
            {file.path}
          </span>
          <CopyButton text={file.path} label="Copy file name to clipboard" />
        </div>
        <label className={`viewed-toggle ${isViewed ? 'is-viewed' : ''}`}>
          <input type="checkbox" checked={isViewed} onChange={() => diffView.toggleViewed(file.path)} />
          Viewed
        </label>
      </header>
      {!isCollapsed && <FileDiffBody file={file} mode={mode} isRevealed={isRevealed} onReveal={() => diffView.reveal(file.path)} />}
    </section>
  );
}
