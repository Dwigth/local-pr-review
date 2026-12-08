import type { ReactNode } from 'react';
import type { IconName } from '../../../types';
import { Icon } from './Icon';

interface ErrorBannerProps {
  message: string;
}

export function ErrorBanner({ message }: ErrorBannerProps) {
  return (
    <div className="flash flash-error" role="alert">
      <Icon name="alert" />
      <span>{message}</span>
    </div>
  );
}

interface LoadingStateProps {
  label: string;
}

export function LoadingState({ label }: LoadingStateProps) {
  return (
    <div className="loading-state" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

interface BlankSlateProps {
  icon: IconName;
  title: string;
  children?: ReactNode;
}

export function BlankSlate({ icon, title, children }: BlankSlateProps) {
  return (
    <div className="blankslate">
      <Icon name={icon} size={24} className="blankslate-icon" />
      <h3 className="blankslate-heading">{title}</h3>
      {children && <p className="color-fg-muted">{children}</p>}
    </div>
  );
}
