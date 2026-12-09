import type { CodeReference, ContextBlock, ContextInline, ContextSection, FileDiff, ReferenceIndex, ReviewContext } from '../../types';
import { ContextMarkup } from './ContextMarkup';

/** Splits the diff into one section per context, plus a trailing section for files no context mentions. */
export class ContextGrouper {
  static group(contexts: readonly ReviewContext[], files: readonly FileDiff[]): ContextSection[] {
    const byPath = new Map(files.map((file) => [file.path, file]));
    const paths = new Set(byPath.keys());
    const grouped = new Set<string>();
    const sections: ContextSection[] = contexts.map((context) => {
      const sectionFiles: FileDiff[] = [];
      const missing: string[] = [];
      for (const path of context.files) {
        const file = byPath.get(path);
        if (file) {
          sectionFiles.push(file);
          grouped.add(path);
        } else {
          missing.push(path);
        }
      }
      const sectionId = ContextGrouper.sectionId(context);
      return { context, files: sectionFiles, missing, sectionId, blocks: ContextMarkup.parse(context.description, paths, sectionId) };
    });
    const ungrouped = files.filter((file) => !grouped.has(file.path));
    if (ungrouped.length) sections.push({ context: null, files: ungrouped, missing: [], sectionId: ContextGrouper.sectionId(null), blocks: [] });
    return sections;
  }

  static references(sections: readonly ContextSection[]): ReferenceIndex {
    const index = new Map<string, { target: CodeReference; sectionId: string }>();
    const visit = (inlines: ContextInline[], sectionId: string) => {
      for (const inline of inlines) if (inline.kind === 'reference') index.set(inline.key, { target: inline.target, sectionId });
    };
    for (const section of sections) {
      for (const block of section.blocks) ContextGrouper.inlinesOf(block).forEach((inlines) => visit(inlines, section.sectionId));
    }
    return index;
  }

  private static inlinesOf(block: ContextBlock): ContextInline[][] {
    return block.kind === 'paragraph' ? [block.inlines] : block.items;
  }

  private static sectionId(context: ReviewContext | null): string {
    return `context-${encodeURIComponent(context?.id ?? '__ungrouped__')}`;
  }
}
