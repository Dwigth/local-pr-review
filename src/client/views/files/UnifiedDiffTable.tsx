import { Fragment } from 'react';
import type { DiffTableProps } from '../../../types';
import { CodeContent } from './CodeContent';
import { HunkHeaderRow } from './HunkHeaderRow';

export function UnifiedDiffTable({ file, highlighted }: DiffTableProps) {
  return (
    <table className="diff-table diff-table--unified">
      <colgroup>
        <col className="col-num" />
        <col className="col-num" />
        <col />
      </colgroup>
      <tbody>
        {file.hunks.map((hunk, hunkIndex) => (
          <Fragment key={hunkIndex}>
            <HunkHeaderRow hunk={hunk} mode="unified" />
            {hunk.lines.map((line, lineIndex) => (
              <tr
                key={lineIndex}
                className={`diff-line diff-line--${line.kind}`}
                data-old-line={line.oldNumber ?? undefined}
                data-new-line={line.newNumber ?? undefined}
              >
                <td className="blob-num" data-line-number={line.oldNumber ?? undefined} />
                <td className="blob-num" data-line-number={line.newNumber ?? undefined} />
                <td className="blob-code">
                  <CodeContent line={line} html={highlighted.get(line) ?? ''} />
                </td>
              </tr>
            ))}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}
