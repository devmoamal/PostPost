import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  message: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ message, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-10 text-center',
        className,
      )}
    >
      <p className="text-[14px] leading-[20px] text-[var(--text-secondary)]">
        {message}
      </p>
      {action}
    </div>
  );
}
