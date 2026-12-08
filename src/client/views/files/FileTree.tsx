import { useMemo, useState } from 'react';
import type { FileTreeNode, FileTreeSelection } from '../../../types';
import { FileTreeBuilder } from '../../models/FileTreeBuilder';
import { Icon } from '../common/Icon';
import { FileTreeItem } from './FileTreeItem';

interface FileTreeProps extends FileTreeSelection {
  nodes: FileTreeNode[];
}

export function FileTree({ nodes, ...selection }: FileTreeProps) {
  const [query, setQuery] = useState('');
  const visible = useMemo(() => FileTreeBuilder.filter(nodes, query), [nodes, query]);

  return (
    <div className="file-tree">
      <label className="file-tree-filter">
        <Icon name="search" className="color-fg-muted" />
        <input
          className="form-control"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filter files…"
          aria-label="Filter changed files"
        />
      </label>
      <ul className="file-tree-list" role="tree" aria-label="Changed files">
        {visible.map((node) => (
          <FileTreeItem key={node.path} node={node} depth={0} {...selection} />
        ))}
      </ul>
    </div>
  );
}
