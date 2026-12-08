import type { FileDiff, FileStatus, FileStatusAppearance } from '../../types';

const LARGE_DIFF_LINES = 1000;

const APPEARANCES: Record<FileStatus, FileStatusAppearance> = {
  added: { icon: 'diff-added', label: 'Added', className: 'color-fg-success' },
  modified: { icon: 'diff-modified', label: 'Modified', className: 'color-fg-attention' },
  deleted: { icon: 'diff-removed', label: 'Deleted', className: 'color-fg-danger' },
  renamed: { icon: 'diff-renamed', label: 'Renamed', className: 'color-fg-muted' },
  copied: { icon: 'diff-renamed', label: 'Copied', className: 'color-fg-muted' },
};

/** Presentation rules for a changed file: status icon, anchors and placeholder messages. */
export class FilePresenter {
  static appearance(status: FileStatus): FileStatusAppearance {
    return APPEARANCES[status];
  }

  /** DOM id for a file's diff; encoded so any path yields a valid, unique id. */
  static anchor(path: string): string {
    return `diff-${encodeURIComponent(path)}`;
  }

  static isLarge(file: FileDiff): boolean {
    return file.hunks.reduce((sum, hunk) => sum + hunk.lines.length, 0) > LARGE_DIFF_LINES;
  }

  static emptyMessage(file: FileDiff): string {
    if (file.oldMode && file.newMode && file.oldMode !== file.newMode) {
      return `File mode changed from ${file.oldMode} to ${file.newMode}.`;
    }
    if (file.status === 'renamed') return 'File renamed without changes.';
    if (file.status === 'copied') return 'File copied without changes.';
    if (file.status === 'deleted') return 'Empty file deleted.';
    return file.status === 'added' ? 'Empty file added.' : 'No changes.';
  }
}
