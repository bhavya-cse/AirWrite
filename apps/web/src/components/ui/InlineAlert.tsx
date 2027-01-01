import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '../../lib/cn';

export type AlertTone = 'info' | 'success' | 'error';

export interface InlineAlertProps {
  tone?: AlertTone | undefined;
  title: string;
  children?: ReactNode;
  className?: string | undefined;
}

const toneClasses: Record<AlertTone, string> = {
  info: 'bg-canvas border-border-strong text-ink',
  success: 'bg-sage-tint border-secondary text-ink',
  error: 'bg-error-surface border-error-border text-ink',
};

const iconClasses: Record<AlertTone, string> = {
  info: 'text-primary',
  success: 'text-primary',
  error: 'text-error',
};

export function InlineAlert({ tone = 'info', title, children, className }: InlineAlertProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-3 rounded-md border px-4 py-3 text-sm', toneClasses[tone], className)}
    >
      {tone === 'error' && (
        <AlertCircle className={cn('size-4 mt-0.5 shrink-0', iconClasses[tone])} aria-hidden="true" />
      )}
      {tone === 'success' && (
        <CheckCircle2 className={cn('size-4 mt-0.5 shrink-0', iconClasses[tone])} aria-hidden="true" />
      )}
      {tone === 'info' && (
        <Info className={cn('size-4 mt-0.5 shrink-0', iconClasses[tone])} aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-medium text-ink">{title}</p>
        {children && <div className="text-xs leading-relaxed text-muted-text">{children}</div>}
      </div>
    </div>
  );
}
