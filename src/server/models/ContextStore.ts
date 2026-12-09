import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { ContextsResponse, ContextsUpdate, ReviewContext } from '../../types';
import { HttpError } from '../errors/HttpError';

const LIMITS = { contexts: 200, title: 200, description: 20_000, files: 2_000, path: 1_024, id: 100 };

interface StoredDocument {
  version: 1;
  head: string;
  updatedAt: string;
  contexts: ReviewContext[];
}

/**
 * Persists review contexts per compare branch as JSON inside the repository's git directory,
 * so they never show up as working tree changes: <git-common-dir>/local-pr-review/contexts/<head>.json
 */
export class ContextStore {
  constructor(private readonly gitDirectory: string) {}

  async read(head: string): Promise<ContextsResponse> {
    const storagePath = this.pathFor(head);
    const raw = await readFile(storagePath, 'utf8').catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (raw === null) return { head, storagePath, updatedAt: null, contexts: [] };
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw HttpError.badRequest(`Contexts file is not valid JSON: ${storagePath}`);
    }
    const document = parsed as Partial<StoredDocument>;
    return {
      head,
      storagePath,
      updatedAt: typeof document.updatedAt === 'string' ? document.updatedAt : null,
      contexts: ContextStore.validate(parsed).contexts,
    };
  }

  async write(head: string, body: unknown): Promise<ContextsResponse> {
    const { contexts } = ContextStore.validate(body);
    const storagePath = this.pathFor(head);
    const document: StoredDocument = { version: 1, head, updatedAt: new Date().toISOString(), contexts };
    await mkdir(dirname(storagePath), { recursive: true });
    const temporary = `${storagePath}.${process.pid}.tmp`;
    await writeFile(temporary, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
    await rename(temporary, storagePath);
    return { head, storagePath, updatedAt: document.updatedAt, contexts };
  }

  /** Branch names may contain "/", so the whole name is encoded into a single file name. */
  private pathFor(head: string): string {
    return join(this.gitDirectory, 'local-pr-review', 'contexts', `${encodeURIComponent(head)}.json`);
  }

  /** Validates untrusted input (API body or hand-edited file) and fills in missing, duplicate ids. */
  static validate(input: unknown): { contexts: ReviewContext[] } {
    const list = (input as Partial<ContextsUpdate> | null)?.contexts;
    if (!Array.isArray(list)) throw HttpError.badRequest('Expected an object with a "contexts" array');
    if (list.length > LIMITS.contexts) throw HttpError.badRequest(`At most ${LIMITS.contexts} contexts are allowed`);
    const usedIds = new Set<string>();
    const contexts = list.map((item: unknown, index): ReviewContext => {
      const where = `contexts[${index}]`;
      if (!item || typeof item !== 'object') throw HttpError.badRequest(`${where} must be an object`);
      const entry = item as Record<string, unknown>;
      const title = ContextStore.text(entry.title, `${where}.title`, LIMITS.title).trim();
      if (!title) throw HttpError.badRequest(`${where}.title is required`);
      const description = entry.description === undefined ? '' : ContextStore.text(entry.description, `${where}.description`, LIMITS.description);
      if (!Array.isArray(entry.files)) throw HttpError.badRequest(`${where}.files must be an array of paths`);
      if (entry.files.length > LIMITS.files) throw HttpError.badRequest(`${where}.files has more than ${LIMITS.files} entries`);
      const files = [...new Set(entry.files.map((file, fileIndex) => ContextStore.text(file, `${where}.files[${fileIndex}]`, LIMITS.path).trim()))].filter(Boolean);
      const requested = entry.id === undefined ? '' : ContextStore.text(entry.id, `${where}.id`, LIMITS.id).trim();
      const id = ContextStore.uniqueId(requested || ContextStore.slug(title) || `context-${index + 1}`, usedIds);
      return { id, title, description, files };
    });
    return { contexts };
  }

  private static text(value: unknown, field: string, maxLength: number): string {
    if (typeof value !== 'string') throw HttpError.badRequest(`${field} must be a string`);
    if (value.length > maxLength) throw HttpError.badRequest(`${field} is longer than ${maxLength} characters`);
    return value;
  }

  private static slug(title: string): string {
    return title
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60);
  }

  private static uniqueId(base: string, used: Set<string>): string {
    let id = base;
    for (let suffix = 2; used.has(id); suffix++) id = `${base}-${suffix}`;
    used.add(id);
    return id;
  }
}
