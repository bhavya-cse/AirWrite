import { AlertCircle, CheckCircle2, CircleDashed, Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';

export type StatusKind = 'online' | 'loading' | 'offline' | 'pending';

export interface StatusIndicatorProps {
  status: StatusKind;
  label: string;
  className?: string | undefined;
}

const statusStyles: Record<StatusKind, string> = {
  online: 'bg-sage-tint text-primary border-secondary',
  loading: 'bg-highlight-tint text-ink border-highlight',
  offline: 'bg-error-surface text-error border-error-border',
  pending: 'bg-canvas text-muted-text border-border',
};

export function StatusIndicator({ status, label, className }: StatusIndicatorProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        statusStyles[status],
        className,
      )}
    >
      {status === 'online' && <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />}
      {status === 'loading' && (
        <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
      )}
      {status === 'offline' && <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />}
      {status === 'pending' && <CircleDashed className="size-3.5 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}
