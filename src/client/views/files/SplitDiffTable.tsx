import { Fragment, useMemo } from 'react';
import type { DiffLine, DiffTableProps, HighlightedLines } from '../../../types';
import { SplitDiffBuilder } from '../../models/SplitDiffBuilder';
import { CodeContent } from './CodeContent';
import { HunkHeaderRow } from './HunkHeaderRow';

export function SplitDiffTable({ file, highlighted }: DiffTableProps) {
  const rowsByHunk = useMemo(() => file.hunks.map((hunk) => SplitDiffBuilder.build(hunk.lines)), [file]);

  return (
    <table className="diff-table diff-table--split">
      <colgroup>
        <col className="col-num" />
        <col />
        <col className="col-num" />
        <col />
      </colgroup>
      <tbody>
        {file.hunks.map((hunk, hunkIndex) => (
          <Fragment key={hunkIndex}>
            <HunkHeaderRow hunk={hunk} mode="split" />
            {rowsByHunk[hunkIndex]?.map((row, rowIndex) => (
              <tr key={rowIndex} className="diff-line">
                <SplitHalf line={row.left} side="old" highlighted={highlighted} />
                <SplitHalf line={row.right} side="new" highlighted={highlighted} />
              </tr>
            ))}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}

interface SplitHalfProps {
  line: DiffLine | null;
  side: 'old' | 'new';
  highlighted: HighlightedLines;
}

function SplitHalf({ line, side, highlighted }: SplitHalfProps) {
  if (!line) {
    return (
      <>
        <td className="blob-num is-empty" />
        <td className="blob-code is-empty" />
      </>
    );
  }
  const number = side === 'old' ? line.oldNumber : line.newNumber;
  return (
    <>
      <td className={`blob-num diff-cell--${line.kind}`} data-line-number={number ?? undefined} />
      <td
        className={`blob-code diff-cell--${line.kind}`}
        data-old-line={side === 'old' ? (number ?? undefined) : undefined}
        data-new-line={side === 'new' ? (number ?? undefined) : undefined}
      >
        <CodeContent line={line} html={highlighted.get(line) ?? ''} />
      </td>
    </>
  );
}
