import type { GitAuthor } from '../../../types';
import { ColorHash } from '../../models/ColorHash';

interface AvatarProps {
  author: GitAuthor;
  size?: number;
}

export function Avatar({ author, size = 20 }: AvatarProps) {
  return (
    <span
      className="avatar"
      title={`${author.name} <${author.email}>`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42), background: ColorHash.color(author.email || author.name) }}
    >
      {ColorHash.initials(author.name)}
    </span>
  );
}
