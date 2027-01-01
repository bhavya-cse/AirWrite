import type { ReactNode } from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface LoadingStateProps {
  label: string;
  className?: string | undefined;
}

export function LoadingState({ label, className }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('flex items-center gap-2.5 py-6 text-sm text-muted-text', className)}
    >
      <Loader2 className="size-4 animate-spin text-primary shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export interface ErrorStateProps {
  title: string;
  message: string;
  action?: ReactNode;
  className?: string | undefined;
}

export function ErrorState({ title, message, action, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col gap-3 rounded-md border border-error-border bg-error-surface p-4',
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="size-4 mt-0.5 text-error shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-medium text-ink">{title}</p>
          <p className="text-xs leading-relaxed text-muted-text">{message}</p>
        </div>
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

export interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string | undefined;
}

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-2 rounded-md border border-dashed border-border-strong bg-canvas px-4 py-5',
        className,
      )}
    >
      <Inbox className="size-4 text-muted-text" aria-hidden="true" />
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="text-xs leading-relaxed text-muted-text max-w-md">{description}</p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
