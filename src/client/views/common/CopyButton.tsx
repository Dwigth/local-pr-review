import { useEffect, useState } from 'react';
import { Icon } from './Icon';

interface CopyButtonProps {
  text: string;
  label: string;
  className?: string;
}

const RESET_MS = 1500;

export function CopyButton({ text, label, className = 'btn-octicon' }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), RESET_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = (): void => {
    void navigator.clipboard.writeText(text).then(() => setCopied(true));
  };

  return (
    <button type="button" className={className} onClick={copy} aria-label={label} title={copied ? 'Copied!' : label}>
      <Icon name={copied ? 'check' : 'copy'} className={copied ? 'color-fg-success' : ''} />
    </button>
  );
}
