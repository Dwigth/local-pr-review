import { useState } from 'react';
import type { FileTreeNode, FileTreeSelection } from '../../../types';
import { FilePresenter } from '../../models/FilePresenter';
import { Icon } from '../common/Icon';

interface FileTreeItemProps extends FileTreeSelection {
  node: FileTreeNode;
  depth: number;
}

const INDENT_PX = 12;

export function FileTreeItem({ node, depth, ...selection }: FileTreeItemProps) {
  const [open, setOpen] = useState(true);
  const indent = { paddingLeft: 8 + depth * INDENT_PX };

  if (node.kind === 'directory') {
    return (
      <li role="treeitem" aria-expanded={open}>
        <button type="button" className="tree-row" style={indent} onClick={() => setOpen(!open)}>
          <Icon name={open ? 'chevron-down' : 'chevron-right'} size={12} className="color-fg-muted" />
          <Icon name={open ? 'file-directory-open' : 'file-directory'} className="tree-directory-icon" />
          <span className="tree-name">{node.name}</span>
        </button>
        {open && (
          <ul role="group">
            {node.children.map((child) => (
              <FileTreeItem key={child.path} node={child} depth={depth + 1} {...selection} />
            ))}
          </ul>
        )}
      </li>
    );
  }

  const appearance = FilePresenter.appearance(node.file?.status ?? 'modified');
  const isActive = selection.activePath === node.path;
  return (
    <li role="treeitem" aria-selected={isActive}>
      <button type="button" className={`tree-row ${isActive ? 'is-active' : ''}`} style={indent} onClick={() => selection.onSelect(node.path)} title={node.path}>
        <Icon name="file" className="color-fg-muted" />
        <span className="tree-name">{node.name}</span>
        {selection.viewed.has(node.path) && <Icon name="check" className="color-fg-muted" label="Viewed" />}
        <Icon name={appearance.icon} className={appearance.className} label={appearance.label} />
      </button>
    </li>
  );
}
