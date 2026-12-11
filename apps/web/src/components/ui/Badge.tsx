import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type BadgeTone =
  | 'published'
  | 'scheduled'
  | 'failed'
  | 'warning'
  | 'draft'
  | 'neutral';

export interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  published:
    'bg-[var(--status-published-soft)] text-[var(--status-published)]',
  scheduled:
    'bg-[var(--status-scheduled-soft)] text-[var(--status-scheduled)]',
  failed: 'bg-[var(--status-failed-soft)] text-[var(--status-failed)]',
  warning: 'bg-[var(--status-warning-soft)] text-[var(--status-warning)]',
  draft: 'bg-[var(--status-draft-soft)] text-[var(--status-draft)]',
  neutral: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
};

export function Badge({ tone = 'neutral', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[12px] font-medium leading-[16px]',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
