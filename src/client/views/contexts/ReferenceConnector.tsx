import LeaderLine from 'leader-line-new';
import { useEffect } from 'react';
import type { ContextState, DiffViewState, ReferenceIndex } from '../../../types';
import type { ContextController } from '../../controllers/ContextController';
import { CodeReferenceLocator } from '../../models/CodeReferenceLocator';

interface ReferenceConnectorProps {
  contexts: ContextController;
  state: ContextState;
  view: DiffViewState;
  references: ReferenceIndex;
}

const HIGHLIGHT_CLASS = 'is-referenced';
const CONNECTED_CLASS = 'is-connected';

/**
 * Draws a LeaderLine from the end of the hovered (or pinned) description sentence to the code it references,
 * highlights the referenced lines, and keeps the line in place while panes scroll or diffs expand.
 * When the code is off screen, the sentence shows which way it is (data-target-direction) instead of a line.
 * Renders nothing itself: LeaderLine appends its SVG to the document body.
 */
export function ReferenceConnector({ contexts, state, view, references }: ReferenceConnectorProps) {
  const key = state.hoveredReference ?? state.pinnedReference;
  const { pinnedReference } = state;

  useEffect(() => {
    const entry = key ? references.get(key) : undefined;
    const source = key ? CodeReferenceLocator.source(key) : null;
    const located = entry ? CodeReferenceLocator.locate(entry.target, entry.sectionId) : null;
    if (!source || !located) return;

    source.classList.add(CONNECTED_CLASS);
    located.lines.forEach((element) => element.classList.add(HIGHLIGHT_CLASS));
    const color = getComputedStyle(document.documentElement).getPropertyValue('--accent-fg').trim() || '#0969da';
    let textEnd = CodeReferenceLocator.textEnd(source);
    let line: LeaderLine | null = null;
    try {
      line = new LeaderLine(LeaderLine.pointAnchor(source, textEnd), located.anchor, {
        color,
        size: 2,
        path: 'fluid',
        startSocket: 'right',
        endSocket: 'left',
        startPlug: 'disc',
        endPlug: 'arrow3',
        dash: located.exact ? false : { len: 6, gap: 4 },
        hide: true,
      });
    } catch {
      // LeaderLine throws if an element left the document between lookup and drawing.
    }

    // Hidden while either end is scrolled out of view, so it never points at nothing.
    let frame = 0;
    const update = (): void => {
      frame = 0;
      if (!line) return;
      const sourceVisible = CodeReferenceLocator.isVisible(source);
      const direction = CodeReferenceLocator.direction(located.anchor);
      const hint = sourceVisible && direction ? direction : undefined;
      if (source.dataset.targetDirection !== hint) {
        if (hint) source.dataset.targetDirection = hint;
        else delete source.dataset.targetDirection;
      }
      if (!sourceVisible || direction) {
        line.hide('none');
        return;
      }
      // The panel can be resized or reflowed, which moves where the sentence's text ends.
      const end = CodeReferenceLocator.textEnd(source);
      if (end.x !== textEnd.x || end.y !== textEnd.y) {
        textEnd = end;
        line.setOptions({ start: LeaderLine.pointAnchor(source, end) });
      }
      line.position();
      line.show('none');
    };
    const schedule = (): void => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    const resizes = new ResizeObserver(schedule);
    resizes.observe(document.body);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule, { capture: true });
      window.removeEventListener('resize', schedule);
      resizes.disconnect();
      line?.remove();
      source.classList.remove(CONNECTED_CLASS);
      delete source.dataset.targetDirection;
      located.lines.forEach((element) => element.classList.remove(HIGHLIGHT_CLASS));
    };
  }, [key, references, view.mode, view.collapsed, view.revealed, view.treeVisible]);

  useEffect(() => {
    if (!pinnedReference) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') contexts.clearPin();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [contexts, pinnedReference]);

  // Leaving the context grouping must not leave a stale hover or pin behind for the next visit.
  useEffect(
    () => () => {
      contexts.hoverReference(null);
      contexts.clearPin();
    },
    [contexts],
  );

  return null;
}
