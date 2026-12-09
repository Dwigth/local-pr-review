import type { CodeReference, ContextBlock, ContextInline, ReferencePart } from '../../types';

const INLINE_PATTERN = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`/g;
const FORMATTING_PATTERN = /\*\*([^*\n]+)\*\*|`([^`\n]+)`/g;
const LIST_ITEM = /^\s*[-*]\s+(.*)$/;
const TARGET_PATTERN = /^(.+?)(?:#(old-)?L(\d+)(?:-L?(\d+))?)?$/;
const EXTERNAL_LINK = /^https?:\/\//i;

/**
 * Parses context descriptions: paragraphs, "- " lists, **bold**, `code`, and references to code:
 *   [the parser now skips blank lines](src/server/models/DiffParser.ts#L40-L52)
 *   [removed the legacy flag](src/config.ts#old-L12)
 *   `src/server/models/DiffParser.ts`   (inline code naming a changed file also points at it)
 * Line numbers refer to the new version of the file unless prefixed with "old-".
 */
export class ContextMarkup {
  static parse(description: string, knownPaths: ReadonlySet<string>, keyPrefix: string): ContextBlock[] {
    const blocks: ContextBlock[] = [];
    let paragraph: string[] = [];
    let list: string[] = [];
    let referenceCount = 0;
    const inlines = (text: string) => ContextMarkup.parseInlines(text, knownPaths, () => `${keyPrefix}:${referenceCount++}`);
    const flushParagraph = () => {
      if (paragraph.length) blocks.push({ kind: 'paragraph', inlines: inlines(paragraph.join(' ')) });
      paragraph = [];
    };
    const flushList = () => {
      if (list.length) blocks.push({ kind: 'list', items: list.map(inlines) });
      list = [];
    };

    for (const line of description.split(/\r?\n/)) {
      const item = LIST_ITEM.exec(line);
      if (item) {
        flushParagraph();
        list.push(item[1] ?? '');
      } else if (!line.trim()) {
        flushParagraph();
        flushList();
      } else if (list.length && /^\s+/.test(line)) {
        list[list.length - 1] += ` ${line.trim()}`;
      } else {
        flushList();
        paragraph.push(line.trim());
      }
    }
    flushParagraph();
    flushList();
    return blocks;
  }

  /** Parses "path", "path#L10", "path#L10-L20" or "path#old-L3-L5". */
  static parseTarget(target: string): CodeReference | null {
    const match = TARGET_PATTERN.exec(target.trim());
    if (!match?.[1]) return null;
    const start = match[3] ? Number(match[3]) : null;
    const end = match[4] ? Number(match[4]) : start;
    return {
      path: match[1].replace(/^\.?\//, ''),
      side: match[2] ? 'old' : 'new',
      startLine: start,
      endLine: start !== null && end !== null ? Math.max(start, end) : null,
    };
  }

  static describe(reference: CodeReference): string {
    if (reference.startLine === null) return reference.path;
    const side = reference.side === 'old' ? ' (previous version)' : '';
    const lines = reference.endLine !== reference.startLine ? `lines ${reference.startLine}–${reference.endLine}` : `line ${reference.startLine}`;
    return `${reference.path}, ${lines}${side}`;
  }

  /** Splits a sentence into plain, `code` and **bold** parts; AI-written sentences often name code this way. */
  static parseFormatting(text: string): ReferencePart[] {
    const parts: ReferencePart[] = [];
    let cursor = 0;
    for (const match of text.matchAll(FORMATTING_PATTERN)) {
      const index = match.index ?? 0;
      if (index > cursor) parts.push({ kind: 'text', text: text.slice(cursor, index) });
      parts.push(match[1] !== undefined ? { kind: 'strong', text: match[1] } : { kind: 'code', text: match[2] ?? '' });
      cursor = index + match[0].length;
    }
    if (cursor < text.length) parts.push({ kind: 'text', text: text.slice(cursor) });
    return parts;
  }

  private static reference(parts: ReferencePart[], key: string, target: CodeReference): ContextInline {
    return { kind: 'reference', text: parts.map((part) => part.text).join(''), parts, key, target };
  }

  private static parseInlines(text: string, knownPaths: ReadonlySet<string>, nextKey: () => string): ContextInline[] {
    const result: ContextInline[] = [];
    let cursor = 0;
    for (const match of text.matchAll(INLINE_PATTERN)) {
      const index = match.index ?? 0;
      if (index > cursor) result.push({ kind: 'text', text: text.slice(cursor, index) });
      cursor = index + match[0].length;
      const [, linkText, href, strong, code] = match;
      if (linkText !== undefined && href !== undefined) {
        const target = EXTERNAL_LINK.test(href) ? null : ContextMarkup.parseTarget(href);
        if (target) result.push(ContextMarkup.reference(ContextMarkup.parseFormatting(linkText), nextKey(), target));
        else if (EXTERNAL_LINK.test(href)) result.push({ kind: 'link', text: linkText, href });
        else result.push({ kind: 'text', text: match[0] });
      } else if (strong !== undefined) {
        result.push({ kind: 'strong', text: strong });
      } else if (code !== undefined) {
        const target = ContextMarkup.parseTarget(code);
        if (target && knownPaths.has(target.path)) result.push(ContextMarkup.reference([{ kind: 'code', text: code }], nextKey(), target));
        else result.push({ kind: 'code', text: code });
      }
    }
    if (cursor < text.length) result.push({ kind: 'text', text: text.slice(cursor) });
    return result;
  }
}
