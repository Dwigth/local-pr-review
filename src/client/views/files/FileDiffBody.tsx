import { useMemo } from 'react';
import type { DiffViewMode, FileDiff, HighlightedLines } from '../../../types';
import { FilePresenter } from '../../models/FilePresenter';
import { SyntaxHighlighter } from '../../models/SyntaxHighlighter';
import { SplitDiffTable } from './SplitDiffTable';
import { UnifiedDiffTable } from './UnifiedDiffTable';

interface FileDiffBodyProps {
  file: FileDiff;
  mode: DiffViewMode;
  isRevealed: boolean;
  onReveal: () => void;
}

const NO_HIGHLIGHT: HighlightedLines = new Map();

export function FileDiffBody({ file, mode, isRevealed, onReveal }: FileDiffBodyProps) {
  const isHidden = FilePresenter.isLarge(file) && !isRevealed;
  const canRender = !file.isBinary && file.hunks.length > 0 && !isHidden;
  const highlighted = useMemo(() => (canRender ? SyntaxHighlighter.highlightFile(file) : NO_HIGHLIGHT), [file, canRender]);

  if (file.isBinary) return <div className="file-message">Binary file not shown.</div>;
  if (file.hunks.length === 0) return <div className="file-message">{FilePresenter.emptyMessage(file)}</div>;
  if (isHidden) {
    return (
      <div className="file-message">
        <button type="button" className="btn-link" onClick={onReveal}>Load diff</button>
        <p className="color-fg-muted">Large diffs are not rendered by default.</p>
      </div>
    );
  }
  return mode === 'split' ? <SplitDiffTable file={file} highlighted={highlighted} /> : <UnifiedDiffTable file={file} highlighted={highlighted} />;
}
