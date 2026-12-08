import type { FileDiff, FileTreeNode } from '../../types';

/** Builds the sidebar tree (directories first, single-child folders merged) from changed files. */
export class FileTreeBuilder {
  static build(files: FileDiff[]): FileTreeNode[] {
    const root = FileTreeBuilder.directory('', '');
    for (const file of files) FileTreeBuilder.insert(root, file);
    return FileTreeBuilder.compact(FileTreeBuilder.sort(root)).children;
  }

  /** Files in tree order, so the diff list matches the sidebar. */
  static flatten(nodes: FileTreeNode[]): FileDiff[] {
    return nodes.flatMap((node) => (node.file ? [node.file] : FileTreeBuilder.flatten(node.children)));
  }

  static filter(nodes: FileTreeNode[], query: string): FileTreeNode[] {
    const needle = query.trim().toLowerCase();
    if (!needle) return nodes;
    return nodes.flatMap((node) => {
      if (node.kind === 'file') return node.path.toLowerCase().includes(needle) ? [node] : [];
      const children = FileTreeBuilder.filter(node.children, needle);
      return children.length ? [{ ...node, children }] : [];
    });
  }

  private static insert(root: FileTreeNode, file: FileDiff): void {
    const parts = file.path.split('/');
    let parent = root;
    parts.slice(0, -1).forEach((name, index) => {
      let child = parent.children.find((node) => node.kind === 'directory' && node.name === name);
      if (!child) {
        child = FileTreeBuilder.directory(name, parts.slice(0, index + 1).join('/'));
        parent.children.push(child);
      }
      parent = child;
    });
    parent.children.push({ name: parts.at(-1) ?? file.path, path: file.path, kind: 'file', children: [], file });
  }

  private static sort(node: FileTreeNode): FileTreeNode {
    const children = node.children
      .map((child) => FileTreeBuilder.sort(child))
      .sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'directory' ? -1 : 1));
    return { ...node, children };
  }

  /** Merges chains like src -> client -> views into one "src/client/views" node. */
  private static compact(node: FileTreeNode): FileTreeNode {
    const children = node.children.map((child) => FileTreeBuilder.compact(child));
    const [only] = children;
    if (node.name && children.length === 1 && only?.kind === 'directory') {
      return { ...only, name: `${node.name}/${only.name}` };
    }
    return { ...node, children };
  }

  private static directory(name: string, path: string): FileTreeNode {
    return { name, path, kind: 'directory', children: [], file: null };
  }
}
