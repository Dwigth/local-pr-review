/** A group of changed files plus a description of the work done in them (e.g. one acceptance criterion). */
export interface ReviewContext {
  id: string;
  title: string;
  /** Lightweight markup: paragraphs, "- " lists, **bold**, `code` and [sentence](path#L10-L20) code references. */
  description: string;
  files: string[];
}

/** Body accepted by PUT /api/pull/contexts; ids are optional for external producers. */
export interface ContextsUpdate {
  contexts: Array<Omit<ReviewContext, 'id'> & { id?: string }>;
}

export interface ContextsResponse {
  head: string;
  /** Absolute path of the JSON file backing these contexts (inside the git directory). */
  storagePath: string;
  updatedAt: string | null;
  contexts: ReviewContext[];
}

/** Which version of the file a reference's line numbers belong to. */
export type ReferenceSide = 'new' | 'old';

/** Target of a description reference: a file, optionally narrowed to a line range. */
export interface CodeReference {
  path: string;
  side: ReferenceSide;
  startLine: number | null;
  endLine: number | null;
}

export type ContextInline =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'link'; text: string; href: string }
  | { kind: 'reference'; text: string; parts: ReferencePart[]; key: string; target: CodeReference };

/** Formatting inside a reference's sentence: `code` and **bold** keep their look; text is the plain sentence. */
export type ReferencePart = { kind: 'text' | 'code' | 'strong'; text: string };

export type ContextBlock = { kind: 'paragraph'; inlines: ContextInline[] } | { kind: 'list'; items: ContextInline[][] };
