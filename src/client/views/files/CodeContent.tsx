import type { DiffLine } from '../../../types';

interface CodeContentProps {
  line: DiffLine;
  html: string;
}

const MARKERS: Record<DiffLine['kind'], string> = { addition: '+', deletion: '-', context: ' ' };

/** Code cell content; marker comes from a data attribute so copying code skips it. */
export function CodeContent({ line, html }: CodeContentProps) {
  return (
    <>
      <span className="blob-code-inner" data-marker={MARKERS[line.kind]} dangerouslySetInnerHTML={{ __html: html }} />
      {line.noNewlineAtEnd && <span className="no-newline" title="No newline at end of file" aria-label="No newline at end of file" />}
    </>
  );
}
