import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, id, className, ...rest },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') ||
    undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label
          htmlFor={inputId}
          className="text-[13px] font-medium leading-[18px] text-[var(--text-secondary)]"
        >
          {label}
        </label>
      ) : null}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={cn(
          'min-h-10 w-full rounded-[8px] border bg-[var(--bg-surface)] px-3 py-2 text-[14px] leading-[20px] text-[var(--text-primary)]',
          'placeholder:text-[var(--text-muted)]',
          'transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]',
          error
            ? 'border-[var(--status-failed)]'
            : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] focus:border-[var(--accent-signal)]',
          'disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:opacity-60',
          className,
        )}
        {...rest}
      />
      {hint && !error ? (
        <p id={hintId} className="text-[12px] leading-[16px] text-[var(--text-muted)]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-[12px] leading-[16px] text-[var(--status-failed)]">
          {error}
        </p>
      ) : null}
    </div>
  );
});
