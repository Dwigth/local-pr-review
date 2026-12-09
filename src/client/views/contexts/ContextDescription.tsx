import type { ContextBlock, ContextInline } from '../../../types';
import { ReferenceLink, type ReferenceLinkContext } from './ReferenceLink';

interface ContextDescriptionProps extends ReferenceLinkContext {
  blocks: ContextBlock[];
}

/** Renders parsed description markup as React nodes (never as raw HTML). */
export function ContextDescription({ blocks, ...links }: ContextDescriptionProps) {
  if (blocks.length === 0) return <p className="context-description-empty">No description.</p>;
  return (
    <div className="context-description">
      {blocks.map((block, index) =>
        block.kind === 'paragraph' ? (
          <p key={index}>
            <Inlines inlines={block.inlines} {...links} />
          </p>
        ) : (
          <ul key={index}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                <Inlines inlines={item} {...links} />
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

interface InlinesProps extends ReferenceLinkContext {
  inlines: ContextInline[];
}

function Inlines({ inlines, ...links }: InlinesProps) {
  return inlines.map((inline, index) => {
    switch (inline.kind) {
      case 'text':
        return inline.text;
      case 'strong':
        return <strong key={index}>{inline.text}</strong>;
      case 'code':
        return <code key={index}>{inline.text}</code>;
      case 'link':
        return (
          <a key={index} href={inline.href} target="_blank" rel="noreferrer noopener">
            {inline.text}
          </a>
        );
      case 'reference':
        return <ReferenceLink key={inline.key} inline={inline} {...links} />;
    }
  });
}
