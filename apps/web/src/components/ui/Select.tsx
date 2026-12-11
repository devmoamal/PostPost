import { ChevronDown } from 'lucide-react';
import { forwardRef, useId, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, id, className, children, ...rest },
  ref,
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className="inline-flex flex-col gap-1.5">
      {label ? (
        <label
          htmlFor={selectId}
          className="text-[13px] font-medium leading-[18px] text-[var(--text-secondary)]"
        >
          {label}
        </label>
      ) : null}
      <div className="relative inline-flex items-center">
        <select
          ref={ref}
          id={selectId}
          className={cn(
            'min-h-10 w-full appearance-none rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pl-3 pr-9 text-[14px] leading-[20px] text-[var(--text-primary)]',
            'transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]',
            'hover:border-[var(--border-strong)] focus:border-[var(--accent-signal)]',
            'disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:opacity-60',
            className,
          )}
          {...rest}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          strokeWidth={1.5}
          className="pointer-events-none absolute right-2.5 h-4 w-4 text-[var(--text-muted)]"
        />
      </div>
    </div>
  );
});
