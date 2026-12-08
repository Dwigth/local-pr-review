import type { DiffHunk, DiffLine, DiffLineKind, DiffResult, DiffStats, FileDiff } from '../../types';

const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;
const DIFF_HEADER = 'diff --git ';
const C_ESCAPES: Record<string, number> = { n: 10, t: 9, a: 7, b: 8, f: 12, r: 13, v: 11, '"': 34, '\\': 92 };

/** Tracks line numbers and remaining counts while reading the body of a hunk. */
interface HunkCursor {
  hunk: DiffHunk;
  oldNumber: number;
  newNumber: number;
  oldLeft: number;
  newLeft: number;
}

/** Converts unified `git diff` output into structured file diffs. */
export class DiffParser {
  parse(patch: string): DiffResult {
    const files: FileDiff[] = [];
    let file: FileDiff | null = null;
    let cursor: HunkCursor | null = null;

    for (const line of patch.split('\n')) {
      if (file && cursor && (cursor.oldLeft > 0 || cursor.newLeft > 0) && this.readHunkLine(file, cursor, line)) continue;
      if (line.startsWith('\\') && cursor) {
        this.markNoNewline(cursor.hunk);
      } else if (line.startsWith(DIFF_HEADER)) {
        file = this.createFile(line.slice(DIFF_HEADER.length));
        files.push(file);
        cursor = null;
      } else if (file && HUNK_HEADER.test(line)) {
        cursor = this.createCursor(line);
        file.hunks.push(cursor.hunk);
      } else if (file && !cursor) {
        this.applyHeader(file, line);
      }
    }
    return { files, stats: this.sumStats(files) };
  }

  /** Sums `git diff --numstat` output; binary files report "-" and count as zero lines. */
  parseNumstat(output: string): DiffStats {
    const rows = output.split('\n').filter(Boolean).map((row) => row.split('\t'));
    return {
      files: rows.length,
      additions: rows.reduce((sum, [added]) => sum + (Number(added) || 0), 0),
      deletions: rows.reduce((sum, [, deleted]) => sum + (Number(deleted) || 0), 0),
    };
  }

  private readHunkLine(file: FileDiff, cursor: HunkCursor, line: string): boolean {
    const marker = line[0];
    const content = line.slice(1);
    if (marker === '+') {
      cursor.hunk.lines.push(this.createLine('addition', content, null, cursor.newNumber++));
      cursor.newLeft--;
      file.additions++;
    } else if (marker === '-') {
      cursor.hunk.lines.push(this.createLine('deletion', content, cursor.oldNumber++, null));
      cursor.oldLeft--;
      file.deletions++;
    } else if (marker === ' ' || line === '') {
      cursor.hunk.lines.push(this.createLine('context', content, cursor.oldNumber++, cursor.newNumber++));
      cursor.oldLeft--;
      cursor.newLeft--;
    } else if (marker === '\\') {
      this.markNoNewline(cursor.hunk);
    } else {
      return false;
    }
    return true;
  }

  private createFile(header: string): FileDiff {
    return {
      path: this.pathFromHeader(header),
      oldPath: null,
      status: 'modified',
      additions: 0,
      deletions: 0,
      isBinary: false,
      oldMode: null,
      newMode: null,
      hunks: [],
    };
  }

  private createCursor(header: string): HunkCursor {
    const [, oldStart, oldLines, newStart, newLines] = HUNK_HEADER.exec(header) ?? [];
    const hunk: DiffHunk = {
      header,
      oldStart: Number(oldStart),
      oldLines: oldLines === undefined ? 1 : Number(oldLines),
      newStart: Number(newStart),
      newLines: newLines === undefined ? 1 : Number(newLines),
      lines: [],
    };
    return { hunk, oldNumber: hunk.oldStart, newNumber: hunk.newStart, oldLeft: hunk.oldLines, newLeft: hunk.newLines };
  }

  private createLine(kind: DiffLineKind, content: string, oldNumber: number | null, newNumber: number | null): DiffLine {
    return { kind, content, oldNumber, newNumber, noNewlineAtEnd: false };
  }

  private markNoNewline(hunk: DiffHunk): void {
    const last = hunk.lines.at(-1);
    if (last) last.noNewlineAtEnd = true;
  }

  /** Reads extended header lines (modes, renames, binary markers) that precede the first hunk. */
  private applyHeader(file: FileDiff, line: string): void {
    const value = (prefix: string): string => this.decodePath(line.slice(prefix.length));
    if (line.startsWith('new file mode ')) {
      file.status = 'added';
      file.newMode = line.slice(14);
    } else if (line.startsWith('deleted file mode ')) {
      file.status = 'deleted';
      file.oldMode = line.slice(18);
    } else if (line.startsWith('old mode ')) {
      file.oldMode = line.slice(9);
    } else if (line.startsWith('new mode ')) {
      file.newMode = line.slice(9);
    } else if (line.startsWith('rename from ') || line.startsWith('copy from ')) {
      file.status = line.startsWith('rename') ? 'renamed' : 'copied';
      file.oldPath = value(line.startsWith('rename') ? 'rename from ' : 'copy from ');
    } else if (line.startsWith('rename to ') || line.startsWith('copy to ')) {
      file.path = value(line.startsWith('rename') ? 'rename to ' : 'copy to ');
    } else if (line.startsWith('Binary files ') || line.startsWith('GIT binary patch')) {
      file.isBinary = true;
    } else if (line.startsWith('+++ ') || (line.startsWith('--- ') && file.status === 'deleted')) {
      const path = this.stripPrefix(this.decodePath(line.slice(4)));
      if (path) file.path = path;
    }
  }

  /** Extracts the new path from "a/x b/y"; symmetric headers are split exactly to support spaces. */
  private pathFromHeader(header: string): string {
    if (header.endsWith('"')) {
      const quoted = /"b\/(?:[^"\\]|\\.)*"$/.exec(header)?.[0];
      if (quoted) return this.stripPrefix(this.decodePath(quoted)) ?? quoted;
    }
    const half = (header.length - 1) / 2;
    if (Number.isInteger(half) && header.slice(2, half) === header.slice(half + 3)) return header.slice(2, half);
    return header.slice(header.lastIndexOf(' b/') + 3);
  }

  private stripPrefix(path: string): string | null {
    if (path === '/dev/null') return null;
    return /^[ab]\//.test(path) ? path.slice(2) : path;
  }

  /** Decodes git's C-style quoted paths, including octal-escaped UTF-8 bytes. */
  private decodePath(raw: string): string {
    const path = raw.replace(/\t$/, '');
    if (!path.startsWith('"') || !path.endsWith('"')) return path;
    const chars = Array.from(path.slice(1, -1));
    const bytes: number[] = [];
    for (let i = 0; i < chars.length; i++) {
      const char = chars[i] ?? '';
      if (char !== '\\') {
        bytes.push(...Buffer.from(char));
      } else if (/[0-7]/.test(chars[i + 1] ?? '')) {
        bytes.push(parseInt(chars.slice(i + 1, i + 4).join(''), 8));
        i += 3;
      } else {
        const escaped = chars[++i] ?? '';
        bytes.push(C_ESCAPES[escaped] ?? escaped.charCodeAt(0));
      }
    }
    return Buffer.from(bytes).toString('utf8');
  }

  private sumStats(files: FileDiff[]): DiffStats {
    return {
      files: files.length,
      additions: files.reduce((sum, file) => sum + file.additions, 0),
      deletions: files.reduce((sum, file) => sum + file.deletions, 0),
    };
  }
}
