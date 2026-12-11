import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  autoGrow?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ autoGrow = false, className, value, onChange, ...rest }, ref) {
    const innerRef = useRef<HTMLTextAreaElement>(null);

    useImperativeHandle(ref, () => {
      if (!innerRef.current) {
        throw new Error('Textarea ref is not mounted');
      }
      return innerRef.current;
    });

    useEffect(() => {
      if (!autoGrow || !innerRef.current) return;
      const el = innerRef.current;
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }, [autoGrow, value]);

    return (
      <textarea
        ref={innerRef}
        value={value}
        onChange={onChange}
        className={cn(
          'w-full rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-[15px] leading-[24px] text-[var(--text-primary)]',
          'placeholder:text-[var(--text-muted)]',
          'transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)]',
          'hover:border-[var(--border-strong)] focus:border-[var(--accent-signal)]',
          'disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:opacity-75',
          autoGrow ? 'resize-none overflow-hidden' : 'resize-y',
          className,
        )}
        {...rest}
      />
    );
  },
);
