import type { CodeReference } from '../../types';

export interface LocatedReference {
  /** Element the leader line points at: first referenced line, or the file header as fallback. */
  anchor: HTMLElement;
  /** Every rendered element of the referenced line range, to highlight. */
  lines: HTMLElement[];
  /** False when the file is shown but the referenced lines fall outside the diff hunks. */
  exact: boolean;
}

/**
 * Finds the DOM of a code reference. Files carry data-file-path, and diff cells carry
 * data-new-line / data-old-line (rows in unified view, code cells in split view).
 */
export class CodeReferenceLocator {
  static source(key: string): HTMLElement | null {
    return document.querySelector<HTMLElement>(`[data-reference-key="${CSS.escape(key)}"]`);
  }

  /** Prefers the copy of the file inside the given context section: files can belong to several contexts. */
  static file(path: string, sectionId?: string): HTMLElement | null {
    const selector = `[data-file-path="${CSS.escape(path)}"]`;
    const section = sectionId ? document.getElementById(sectionId) : null;
    return section?.querySelector<HTMLElement>(selector) ?? document.querySelector<HTMLElement>(selector);
  }

  static locate(reference: CodeReference, sectionId?: string): LocatedReference | null {
    const file = CodeReferenceLocator.file(reference.path, sectionId);
    if (!file) return null;
    const header = file.querySelector<HTMLElement>('.file-header') ?? file;
    if (reference.startLine === null || reference.endLine === null) return { anchor: header, lines: [], exact: true };
    const attribute = reference.side === 'old' ? 'data-old-line' : 'data-new-line';
    const { startLine, endLine } = reference;
    const lines = [...file.querySelectorAll<HTMLElement>(`[${attribute}]`)].filter((element) => {
      const number = Number(element.getAttribute(attribute));
      return number >= startLine && number <= endLine;
    });
    const first = lines[0];
    return first ? { anchor: first, lines, exact: true } : { anchor: header, lines: [], exact: false };
  }

  /**
   * Point where an inline element's text ends, relative to its bounding box. A sentence that wraps
   * spans the full width of its box, so the box's right edge is not where the text ends.
   */
  static textEnd(element: HTMLElement): { x: number; y: number } {
    const box = element.getBoundingClientRect();
    const rects = element.getClientRects();
    const last = rects[rects.length - 1];
    if (!last) return { x: box.width, y: box.height / 2 };
    return { x: last.right - box.left, y: last.top + last.height / 2 - box.top };
  }

  /** Where an off-screen element lies relative to the viewport, or null when it is on screen. */
  static direction(element: HTMLElement): 'above' | 'below' | null {
    if (CodeReferenceLocator.isVisible(element)) return null;
    return element.getBoundingClientRect().bottom <= 0 ? 'above' : 'below';
  }

  /** True when the element is on screen and not scrolled out of any scrollable ancestor. */
  static isVisible(element: HTMLElement): boolean {
    const rect = element.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= window.innerHeight || (rect.width === 0 && rect.height === 0)) return false;
    for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      const overflow = getComputedStyle(parent).overflowY;
      if (overflow !== 'auto' && overflow !== 'scroll') continue;
      const bounds = parent.getBoundingClientRect();
      if (rect.bottom <= bounds.top || rect.top >= bounds.bottom) return false;
    }
    return true;
  }
}
