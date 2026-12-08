interface DiffStatBlocksProps {
  additions: number;
  deletions: number;
}

const BLOCKS = 5;

/** GitHub's five-square ratio of added vs deleted lines. */
export function DiffStatBlocks({ additions, deletions }: DiffStatBlocksProps) {
  const total = additions + deletions;
  const added = total ? Math.round((additions / total) * BLOCKS) : 0;
  const deleted = total ? Math.min(BLOCKS - added, Math.round((deletions / total) * BLOCKS)) : 0;
  const kinds = Array.from({ length: BLOCKS }, (_, i) => (i < added ? 'added' : i < added + deleted ? 'deleted' : 'neutral'));
  return (
    <span className="diffstat-blocks" aria-label={`${additions} additions and ${deletions} deletions`}>
      {kinds.map((kind, i) => (
        <span key={i} className={`diffstat-block diffstat-block--${kind}`} />
      ))}
    </span>
  );
}
