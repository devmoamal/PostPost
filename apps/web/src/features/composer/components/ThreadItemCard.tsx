import { ArrowDown, ArrowUp, Lock, X } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Badge, Button, Textarea } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { ComposerThreadItem } from '../types';

export interface ThreadItemCardProps {
  item: ComposerThreadItem;
  index: number;
  total: number;
  lockedCount: number;
  weightedLength: number;
  autoFocusTarget: boolean;
  onAutoFocused: () => void;
  onChange: (content: string) => void;
  onAddAfter: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

function getCounterColorClass(weightedLength: number): string {
  if (weightedLength > 280) return 'text-[var(--status-failed)]';
  if (weightedLength >= 241) return 'text-[var(--status-warning)]';
  return 'text-[var(--text-muted)]';
}

export function ThreadItemCard({
  item,
  index,
  total,
  lockedCount,
  weightedLength,
  autoFocusTarget,
  onAutoFocused,
  onChange,
  onAddAfter,
  onMoveUp,
  onMoveDown,
  onRemove,
}: ThreadItemCardProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isLocked = item.externalPostId !== null;
  const showControls = total > 1 && !isLocked;

  useEffect(() => {
    if (autoFocusTarget && textareaRef.current) {
      textareaRef.current.focus();
      onAutoFocused();
    }
  }, [autoFocusTarget, onAutoFocused]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      onAddAfter();
    }
  };

  return (
    <div className="relative flex gap-3">
      <div className="flex flex-col items-center pt-2">
        <span
          aria-hidden="true"
          className={cn(
            'h-2.5 w-2.5 shrink-0 rounded-full border',
            isLocked
              ? 'border-[var(--status-published)] bg-[var(--status-published)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-surface)]',
          )}
        />
        {index < total - 1 ? (
          <span aria-hidden="true" className="mt-1.5 w-px flex-1 bg-[var(--border-subtle)]" />
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2 pb-4">
        <div className="flex min-h-10 items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-medium text-[var(--text-secondary)]">
              {total > 1 ? `Tweet ${index + 1}` : 'Post'}
            </span>
            {isLocked ? (
              <Badge tone="published">
                <Lock aria-hidden="true" strokeWidth={1.5} className="h-3 w-3" />
                Published
              </Badge>
            ) : null}
          </div>

          {showControls ? (
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" aria-label={`Move tweet ${index + 1} up`} disabled={index <= lockedCount} onClick={onMoveUp}>
                <ArrowUp aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Move tweet ${index + 1} down`} disabled={index >= total - 1} onClick={onMoveDown}>
                <ArrowDown aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Remove tweet ${index + 1}`} onClick={onRemove}>
                <X aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : null}
        </div>

        <Textarea
          ref={textareaRef}
          autoGrow
          rows={3}
          readOnly={isLocked}
          disabled={isLocked}
          aria-label={`Tweet ${index + 1} content`}
          placeholder={index === 0 ? 'Write your post...' : 'Continue the thread...'}
          value={item.content}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          className="border-transparent bg-transparent px-0 py-1 text-[16px] leading-[26px] focus:border-transparent"
        />

        <div className="flex items-center justify-end">
          <span className={cn('font-mono-tabular text-[12px] leading-[16px]', getCounterColorClass(weightedLength))}>
            {weightedLength} / 280
          </span>
        </div>
      </div>
    </div>
  );
}
