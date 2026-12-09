import type { DiffViewMode, DiffViewState, FileGrouping } from '../../types';
import type { BrowserStorage } from '../models/BrowserStorage';
import { Store } from './Store';

const MODE_KEY = 'diff-mode';
const TREE_KEY = 'tree-visible';
const GROUPING_KEY = 'file-grouping';

/** UI state of the Files changed tab: view mode, sidebar, viewed/collapsed files. */
export class DiffViewController extends Store<DiffViewState> {
  private scope = '';

  constructor(private readonly storage: BrowserStorage) {
    super({
      mode: storage.read<DiffViewMode>(MODE_KEY, 'unified'),
      grouping: storage.read<FileGrouping>(GROUPING_KEY, 'tree'),
      treeVisible: storage.read(TREE_KEY, true),
      activePath: null,
      activeSection: null,
      viewed: new Set(),
      collapsed: new Set(),
      revealed: new Set(),
    });
  }

  /** Switches the comparison whose "viewed" marks are shown; marks persist per comparison. */
  setScope(scope: string): void {
    if (scope === this.scope) return;
    this.scope = scope;
    const viewed = new Set(this.storage.read<string[]>(this.viewedKey(), []));
    this.setState({ viewed, collapsed: new Set(viewed), revealed: new Set(), activePath: null, activeSection: null });
  }

  setMode(mode: DiffViewMode): void {
    this.storage.write(MODE_KEY, mode);
    this.setState({ mode });
  }

  setGrouping(grouping: FileGrouping): void {
    this.storage.write(GROUPING_KEY, grouping);
    this.setState({ grouping });
  }

  toggleTree(): void {
    const treeVisible = !this.state.treeVisible;
    this.storage.write(TREE_KEY, treeVisible);
    this.setState({ treeVisible });
  }

  /** Marks a file as active; in the context grouping, also which context's copy of it. */
  setActive(path: string, section: string | null = null): void {
    this.setState({ activePath: path, activeSection: section });
  }

  /** Marking a file as viewed also collapses it, like GitHub. */
  toggleViewed(path: string): void {
    const viewed = this.toggled(this.state.viewed, path);
    const collapsed = new Set(this.state.collapsed);
    if (viewed.has(path)) collapsed.add(path);
    else collapsed.delete(path);
    this.storage.write(this.viewedKey(), [...viewed]);
    this.setState({ viewed, collapsed });
  }

  toggleCollapsed(path: string): void {
    this.setState({ collapsed: this.toggled(this.state.collapsed, path) });
  }

  /** Expands a file and renders it even if large, so a code reference can point inside it. */
  show(path: string): void {
    if (!this.state.collapsed.has(path) && this.state.revealed.has(path)) return;
    const collapsed = new Set(this.state.collapsed);
    collapsed.delete(path);
    this.setState({ collapsed, revealed: new Set(this.state.revealed).add(path) });
  }

  reveal(path: string): void {
    this.setState({ revealed: new Set(this.state.revealed).add(path) });
  }

  private toggled(set: ReadonlySet<string>, value: string): Set<string> {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    return next;
  }

  private viewedKey(): string {
    return `viewed:${this.scope}`;
  }
}
