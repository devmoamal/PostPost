import { ArrowDown, ArrowUp, Lock, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { renderHighlightedXText, XVerifiedIcon } from '@/components/platforms';
import { cn, getInitials } from '@/lib/utils';
import type { ComposerThreadItem } from '../types';

export interface ThreadItemCardProps {
  item: ComposerThreadItem;
  index: number;
  total: number;
  lockedCount: number;
  weightedLength: number;
  autoFocusTarget: boolean;
  authorName?: string;
  authorHandle?: string;
  avatarUrl?: string | null;
  onFocus?: () => void;
  onAutoFocused: () => void;
  onChange: (content: string) => void;
  onAddAfter: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

export function ThreadItemCard({
  item,
  index,
  total,
  lockedCount,
  weightedLength,
  autoFocusTarget,
  authorName = 'Your X Account',
  authorHandle = 'handle',
  avatarUrl = null,
  onFocus,
  onAutoFocused,
  onChange,
  onAddAfter,
  onMoveUp,
  onMoveDown,
  onRemove,
}: ThreadItemCardProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isLocked = item.externalPostId !== null;
  const isLast = index === total - 1;
  const canMoveUp = !isLocked && index > lockedCount;
  const canMoveDown = !isLocked && index < total - 1;
  const canRemove = !isLocked && total > 1;
  const isOverLimit = weightedLength > 280;

  useEffect(() => {
    if (autoFocusTarget && textareaRef.current) {
      textareaRef.current.focus();
      onAutoFocused();
    }
  }, [autoFocusTarget, onAutoFocused]);

  const initials = getInitials(authorName);

  return (
    <div className="x-tweet-row">
      <div className="x-avatar-col">
        <div className="x-avatar" aria-hidden="true">
          {avatarUrl ? (
            <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </div>
        {!isLast ? <div className="x-connector" aria-hidden="true" /> : null}
      </div>

      <div className={cn('min-w-0', isLast ? 'pb-1' : 'pb-4')}>
        <div className="flex items-center gap-1 pr-20 leading-[20px]">
          <span className="truncate text-[15px] font-bold text-[var(--x-text)]">
            {authorName}
          </span>
          <XVerifiedIcon className="h-4 w-4 shrink-0 text-[var(--x-blue)]" />
          <span className="truncate text-[15px] text-[var(--x-muted)]">
            @{authorHandle}
          </span>
          {isLocked ? (
            <span className="ml-1.5 inline-flex items-center gap-1 rounded-[4px] bg-[var(--status-ok-soft)] px-1.5 py-0.5 font-sans text-[11px] font-medium text-[var(--status-ok)]">
              <Lock aria-hidden="true" strokeWidth={1.8} className="h-2.5 w-2.5" />
              Published
            </span>
          ) : null}
        </div>

        {!isLocked && total > 1 ? (
          <div className="x-row-micro">
            <button
              type="button"
              onClick={onMoveUp}
              disabled={!canMoveUp}
              aria-label={`Move tweet ${index + 1} up`}
              title="Move up"
              className="pp-icon-btn h-6 w-6"
            >
              <ArrowUp aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onMoveDown}
              disabled={!canMoveDown}
              aria-label={`Move tweet ${index + 1} down`}
              title="Move down"
              className="pp-icon-btn h-6 w-6"
            >
              <ArrowDown aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onRemove}
              disabled={!canRemove}
              aria-label={`Remove tweet ${index + 1}`}
              title="Remove post"
              className="pp-icon-btn danger h-6 w-6"
            >
              <X aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        <div className="x-editor-wrap">
          <div className="x-editor-backdrop" aria-hidden="true">
            {item.content ? (
              <>
                {renderHighlightedXText(item.content)}
                {item.content.endsWith('\n') ? '\n ' : ''}
              </>
            ) : (
              '\u00A0'
            )}
          </div>
          <textarea
            ref={textareaRef}
            aria-label={`Tweet ${index + 1} content`}
            value={item.content}
            readOnly={isLocked}
            disabled={isLocked}
            placeholder={index === 0 ? "What's happening?" : 'Add another post'}
            onFocus={onFocus}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isLocked) {
                e.preventDefault();
                onAddAfter();
              }
            }}
            className="x-editor-input"
          />
        </div>

        {(total > 1 || isOverLimit || isLocked) ? (
          <div className="mt-1 flex items-center justify-end">
            <span
              className={cn(
                'font-mono-tabular text-[11px]',
                isOverLimit ? 'text-[var(--status-err)]' : 'text-[var(--x-muted)]',
              )}
            >
              {weightedLength} / 280
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
