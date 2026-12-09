import type { ContextInline, ReferencePart } from '../../../types';
import type { ContextController } from '../../controllers/ContextController';
import type { DiffViewController } from '../../controllers/DiffViewController';
import { CodeReferenceLocator } from '../../models/CodeReferenceLocator';
import { ContextMarkup } from '../../models/ContextMarkup';

/** What a reference needs to resolve and point at its code. */
export interface ReferenceLinkContext {
  contexts: ContextController;
  diffView: DiffViewController;
  /** Paths present in the current diff. */
  diffPaths: ReadonlySet<string>;
  pinnedReference: string | null;
  /** Section whose copy of a file is preferred when the file belongs to several contexts. */
  sectionId: string;
}

interface ReferenceLinkProps extends ReferenceLinkContext {
  inline: Extract<ContextInline, { kind: 'reference' }>;
}

/** A sentence that points at code: hovering previews the leader line, clicking pins it and scrolls to the code. */
export function ReferenceLink({ inline, contexts, diffView, diffPaths, pinnedReference, sectionId }: ReferenceLinkProps) {
  const { key, target, parts } = inline;
  const available = diffPaths.has(target.path);
  const pinned = pinnedReference === key;
  const description = ContextMarkup.describe(target);

  if (!available) {
    return (
      <span className="code-reference is-unavailable" title={`${description} — not changed in this comparison`}>
        <Parts parts={parts} />
      </span>
    );
  }

  const activate = (): void => {
    contexts.togglePin(key);
    if (pinned) return;
    diffView.show(target.path);
    diffView.setActive(target.path, sectionId);
    // Wait for the expanded file to render before scrolling to the referenced lines.
    requestAnimationFrame(() => {
      CodeReferenceLocator.locate(target, sectionId)?.anchor.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  };

  // A span (not a button) so long sentences wrap like the surrounding text.
  return (
    <span
      role="button"
      tabIndex={0}
      className={`code-reference ${pinned ? 'is-pinned' : ''}`}
      data-reference-key={key}
      title={description}
      aria-pressed={pinned}
      onClick={activate}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        activate();
      }}
      onMouseEnter={() => contexts.hoverReference(key)}
      onMouseLeave={() => contexts.hoverReference(null)}
      onFocus={() => contexts.hoverReference(key)}
      onBlur={() => contexts.hoverReference(null)}
    >
      <Parts parts={parts} />
    </span>
  );
}

function Parts({ parts }: { parts: ReferencePart[] }) {
  return parts.map((part, index) => {
    if (part.kind === 'code') return <code key={index}>{part.text}</code>;
    if (part.kind === 'strong') return <strong key={index}>{part.text}</strong>;
    return part.text;
  });
}
