import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export type DateTimeInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

/**
 * Native datetime-local control styled with semantic design tokens.
 */
export const DateTimeInput = forwardRef<HTMLInputElement, DateTimeInputProps>(
  function DateTimeInput({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        type="datetime-local"
        className={cn(
          'font-mono-tabular min-h-10 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[12px] text-[var(--text-primary)]',
          'transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]',
          'hover:border-[var(--border-strong)] focus:border-[var(--accent-signal)] disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
        {...props}
      />
    );
  },
);
