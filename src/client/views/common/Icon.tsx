import type { IconName } from '../../../types';
import { OCTICON_PATHS } from './octicons';

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  label?: string;
}

export function Icon({ name, size = 16, className = '', label }: IconProps) {
  return (
    <svg
      className={`octicon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path d={OCTICON_PATHS[name]} />
    </svg>
  );
}
