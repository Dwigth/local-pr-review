import type { ContextDraft, ContextState, ContextsResponse, ContextsUpdate, ReviewContext } from '../../types';
import type { ContextApi } from '../models/ContextApi';
import { Store } from './Store';

/** Loads, edits and saves the review contexts of the compare branch; tracks highlighted code references. */
export class ContextController extends Store<ContextState> {
  private repo = '';
  private head = '';
  private request = 0;

  constructor(private readonly api: ContextApi) {
    super({
      scope: '',
      status: 'idle',
      saving: false,
      contexts: [],
      storagePath: null,
      error: null,
      hoveredReference: null,
      pinnedReference: null,
      draft: null,
      jsonEditorOpen: false,
    });
  }

  /** Loads contexts for repo + compare branch; a no-op when that scope is already loaded or loading. */
  load(repo: string, head: string): void {
    const scope = `${repo}:${head}`;
    if (scope === this.state.scope && this.state.status !== 'error') return;
    this.repo = repo;
    this.head = head;
    this.setState({ scope, contexts: [], storagePath: null, hoveredReference: null, pinnedReference: null, draft: null });
    void this.reload();
  }

  async reload(): Promise<void> {
    if (!this.head) return;
    const request = ++this.request;
    this.setState({ status: 'loading', error: null });
    try {
      const response = await this.api.list(this.repo, this.head);
      if (request === this.request) this.apply(response);
    } catch (error) {
      if (request === this.request) this.setState({ status: 'error', error: this.message(error) });
    }
  }

  openNew(files: string[] = []): void {
    this.setState({ draft: { id: null, title: '', description: '', files } });
  }

  openEdit(context: ReviewContext): void {
    this.setState({ draft: { ...context, files: [...context.files] } });
  }

  closeEditor(): void {
    this.setState({ draft: null, error: null });
  }

  /** Saves the draft; returns whether it succeeded so the dialog knows whether to close. */
  async saveDraft(draft: ContextDraft): Promise<boolean> {
    const entry = { title: draft.title.trim(), description: draft.description.trim(), files: draft.files };
    const contexts: ContextsUpdate['contexts'] = draft.id
      ? this.state.contexts.map((context) => (context.id === draft.id ? { ...entry, id: context.id } : context))
      : [...this.state.contexts, entry];
    const saved = await this.save({ contexts });
    if (saved) this.setState({ draft: null });
    return saved;
  }

  async remove(id: string): Promise<boolean> {
    return this.save({ contexts: this.state.contexts.filter((context) => context.id !== id) });
  }

  setJsonEditorOpen(open: boolean): void {
    this.setState({ jsonEditorOpen: open, error: null });
  }

  /** Replaces every context with a pasted JSON document ({ "contexts": [...] } or a bare array). */
  async importJson(text: string): Promise<boolean> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      this.setState({ error: `Invalid JSON: ${this.message(error)}` });
      return false;
    }
    const update = (Array.isArray(parsed) ? { contexts: parsed } : parsed) as ContextsUpdate;
    const saved = await this.save(update);
    if (saved) this.setState({ jsonEditorOpen: false });
    return saved;
  }

  exportJson(): string {
    return JSON.stringify({ contexts: this.state.contexts }, null, 2);
  }

  hoverReference(key: string | null): void {
    if (key !== this.state.hoveredReference) this.setState({ hoveredReference: key });
  }

  /** Clicking a pinned reference again unpins it. */
  togglePin(key: string): void {
    this.setState({ pinnedReference: this.state.pinnedReference === key ? null : key });
  }

  clearPin(): void {
    if (this.state.pinnedReference) this.setState({ pinnedReference: null });
  }

  private async save(update: ContextsUpdate): Promise<boolean> {
    const request = ++this.request;
    this.setState({ saving: true, error: null });
    try {
      const response = await this.api.replace(this.repo, this.head, update);
      if (request === this.request) this.apply(response);
      return true;
    } catch (error) {
      if (request === this.request) this.setState({ saving: false, error: this.message(error) });
      return false;
    }
  }

  private apply(response: ContextsResponse): void {
    this.setState({ status: 'ready', saving: false, contexts: response.contexts, storagePath: response.storagePath, error: null });
  }

  private message(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
