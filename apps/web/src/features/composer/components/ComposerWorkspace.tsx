import { Link } from '@tanstack/react-router';
import { Bookmark, CalendarClock, Image, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LoadingSkeleton } from '@/components/feedback';
import { cn } from '@/lib/utils';
import { useComposer } from '../hooks/useComposer';
import { PublishConfirmDialog } from './PublishConfirmDialog';
import { ThreadItemCard } from './ThreadItemCard';

export interface ComposerWorkspaceProps {
  editPostId: string | undefined;
  initialSchedule?: string;
  onClearEdit: () => void;
  onNavigateToQueue: (status: 'draft' | 'scheduled' | 'published') => void;
}

const RING_RADIUS = 10;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function formatPresetDate(mode: 'plus2h' | 'tomorrow9'): string {
  const d = new Date();
  if (mode === 'tomorrow9') {
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
  } else {
    d.setHours(d.getHours() + 2, 0, 0, 0);
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ComposerWorkspace({
  editPostId,
  initialSchedule,
  onClearEdit,
  onNavigateToQueue,
}: ComposerWorkspaceProps) {
  const c = useComposer(
    editPostId,
    onClearEdit,
    onNavigateToQueue,
    initialSchedule,
  );
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [draftDateValue, setDraftDateValue] = useState('');
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftDateValue(c.scheduledAtInput);
  }, [c.scheduledAtInput]);

  useEffect(() => {
    if (!scheduleOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setScheduleOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setScheduleOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [scheduleOpen]);

  if (c.accountsQuery.isLoading || (editPostId && c.editQuery.isLoading)) {
    return (
      <div className="mx-auto mt-6 max-w-[600px]">
        <LoadingSkeleton rows={3} />
      </div>
    );
  }

  const activeMetric =
    c.itemMetrics[c.activeIndex] ??
    c.itemMetrics[0] ?? { weightedLength: 0, isValid: false };
  const weightedLen = activeMetric.weightedLength;
  const remaining = 280 - weightedLen;
  const ratio = Math.min(1, weightedLen / 280);
  const dashOffset = RING_CIRCUMFERENCE * (1 - ratio);
  const ringStroke =
    remaining < 0
      ? 'var(--status-err)'
      : remaining <= 20
        ? 'var(--status-warn)'
        : 'var(--x-blue)';

  const hasContent = c.items.some((item) => item.content.trim().length > 0);
  const canSubmitPrimary =
    hasContent &&
    !c.hasInvalidItems &&
    c.hasSelectedActiveAccount &&
    !c.isBusy;

  const primaryLabel = c.scheduledAtInput
    ? c.isScheduledEdit
      ? 'Update schedule'
      : 'Schedule'
    : c.items.length > 1
      ? 'Post all'
      : 'Post';

  const authorName = c.selectedAccount?.displayName || 'Your X Account';
  const authorHandle = c.selectedAccount?.username || 'handle';
  const avatarUrl = c.selectedAccount?.avatarUrl ?? null;

  return (
    <div className="relative mx-auto mt-4 flex max-w-[600px] flex-col gap-3">
      {!c.hasSelectedActiveAccount ? (
        <div className="flex items-center justify-between gap-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-[13px] text-[var(--ink-secondary)]">
          <span>
            Connect an active X account to publish or schedule posts. Drafts still
            save normally.
          </span>
          <Link
            to="/accounts"
            className="shrink-0 rounded-[6px] bg-[var(--btn-primary-bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--btn-primary-ink)] transition-colors hover:bg-[var(--btn-primary-hover)]"
          >
            Connect X
          </Link>
        </div>
      ) : null}

      {c.editingPost ? (
        <div className="flex items-center justify-between gap-2 px-1 text-[12px] text-[var(--ink-secondary)]">
          <span>
            Editing {c.isScheduledEdit ? 'scheduled post' : 'draft'}
          </span>
          <div className="flex items-center gap-2">
            {c.isScheduledEdit ? (
              <button
                type="button"
                disabled={c.isBusy}
                onClick={() => void c.handleUnschedule()}
                className="rounded-[6px] border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                Move to Drafts
              </button>
            ) : null}
            <button
              type="button"
              onClick={c.resetComposer}
              title="Discard edit"
              aria-label="Discard edit"
              className="pp-icon-btn h-6 w-6"
            >
              <X aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {c.scheduledAtInput ? (
        <div className="flex items-center justify-between gap-2 px-1 text-[12px] text-[var(--x-blue)]">
          <span className="inline-flex items-center gap-1.5 font-mono-tabular">
            <CalendarClock aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
            Scheduled for {c.scheduledAtInput.replace('T', ' ')}
          </span>
          <button
            type="button"
            onClick={() => c.setScheduledAtInput('')}
            title="Clear schedule"
            aria-label="Clear schedule"
            className="pp-icon-btn h-6 w-6"
          >
            <X aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <div className="x-surface p-4 pb-3">
        <div className="flex flex-col">
          {c.items.map((item, idx) => (
            <ThreadItemCard
              key={item.localId}
              item={item}
              index={idx}
              total={c.items.length}
              lockedCount={c.lockedCount}
              weightedLength={c.itemMetrics[idx]?.weightedLength ?? 0}
              autoFocusTarget={c.focusTargetId === item.localId}
              authorName={authorName}
              authorHandle={authorHandle}
              avatarUrl={avatarUrl}
              onFocus={() => c.setActiveIndex(idx)}
              onAutoFocused={c.clearFocusTarget}
              onChange={(content) => c.updateItemContent(item.localId, content)}
              onAddAfter={() => c.addItemAfter(idx)}
              onMoveUp={() => c.moveItem(idx, -1)}
              onMoveDown={() => c.moveItem(idx, 1)}
              onRemove={() => c.removeItem(idx)}
            />
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--x-divider)] pt-3">
          <div className="relative flex items-center gap-1" ref={popoverRef}>
            <button
              type="button"
              disabled
              title="Media upload requires a paid X API tier"
              aria-label="Media upload unavailable on X Free Tier"
              className="grid h-[34px] w-[34px] cursor-not-allowed place-items-center rounded-full text-[var(--x-muted)] opacity-45"
            >
              <Image aria-hidden="true" strokeWidth={1.7} className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setScheduleOpen((prev) => !prev)}
              aria-expanded={scheduleOpen}
              title="Schedule post"
              aria-label="Schedule post"
              className={cn(
                'grid h-[34px] w-[34px] place-items-center rounded-full text-[var(--x-blue)] transition-colors hover:bg-[var(--x-blue-soft)]',
                c.scheduledAtInput && 'bg-[var(--x-blue-soft)]',
              )}
            >
              <CalendarClock aria-hidden="true" strokeWidth={1.7} className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              disabled={!hasContent || c.hasInvalidItems || c.isBusy}
              onClick={() => void c.handleSaveDraft()}
              title="Save draft (Cmd/Ctrl+S)"
              aria-label="Save draft"
              className="grid h-[34px] w-[34px] place-items-center rounded-full text-[var(--x-blue)] transition-colors hover:bg-[var(--x-blue-soft)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Bookmark aria-hidden="true" strokeWidth={1.7} className="h-[18px] w-[18px]" />
            </button>

            {scheduleOpen ? (
              <div
                role="dialog"
                aria-label="Schedule date and time"
                className="absolute bottom-[calc(100%+10px)] left-0 z-30 flex w-[280px] flex-col gap-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 font-sans text-[var(--ink-primary)] shadow-[var(--shadow-popover)]"
              >
                <div className="flex items-center justify-between text-[12px] font-medium text-[var(--ink-secondary)]">
                  <span>Schedule post</span>
                  <button
                    type="button"
                    onClick={() => setScheduleOpen(false)}
                    aria-label="Close schedule picker"
                    className="pp-icon-btn h-6 w-6"
                  >
                    <X aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const val = formatPresetDate('plus2h');
                      c.setScheduledAtInput(val);
                      setScheduleOpen(false);
                    }}
                    className="flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-frame)] px-2 py-1 text-[12px] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    In 2 hours
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const val = formatPresetDate('tomorrow9');
                      c.setScheduledAtInput(val);
                      setScheduleOpen(false);
                    }}
                    className="flex-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-frame)] px-2 py-1 text-[12px] text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                  >
                    Tomorrow 9:00
                  </button>
                </div>

                <input
                  type="datetime-local"
                  aria-label="Schedule date and time"
                  value={draftDateValue}
                  onChange={(e) => setDraftDateValue(e.target.value)}
                  className="h-8 w-full rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-frame)] px-2.5 text-[12px] text-[var(--ink-primary)]"
                />

                <div className="flex items-center justify-end gap-1.5">
                  {c.scheduledAtInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        c.setScheduledAtInput('');
                        setScheduleOpen(false);
                      }}
                      className="rounded-[6px] border border-[var(--border-subtle)] px-2.5 py-1 text-[12px] text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
                    >
                      Clear
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={!draftDateValue}
                    onClick={() => {
                      if (!draftDateValue) return;
                      c.setScheduledAtInput(draftDateValue);
                      setScheduleOpen(false);
                    }}
                    className="rounded-[6px] bg-[var(--btn-primary-bg)] px-3 py-1 text-[12px] font-medium text-[var(--btn-primary-ink)] transition-colors hover:bg-[var(--btn-primary-hover)] disabled:opacity-45"
                  >
                    Set schedule
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2.5">
            {remaining <= 20 ? (
              <span
                className={cn(
                  'font-mono-tabular text-[12px] font-medium',
                  remaining < 0
                    ? 'text-[var(--status-err)]'
                    : 'text-[var(--status-warn)]',
                )}
              >
                {remaining}
              </span>
            ) : null}

            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              className="-rotate-90"
              aria-label={`${weightedLen} of 280 characters`}
            >
              <circle
                cx="12"
                cy="12"
                r={RING_RADIUS}
                fill="none"
                stroke="var(--x-border)"
                strokeWidth="2.2"
              />
              <circle
                cx="12"
                cy="12"
                r={RING_RADIUS}
                fill="none"
                stroke={ringStroke}
                strokeWidth="2.2"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
              />
            </svg>

            <span className="h-6 w-px bg-[var(--x-border)]" aria-hidden="true" />

            <button
              type="button"
              disabled={c.items.length >= 25 || c.isBusy}
              onClick={() => c.addItemAfter(c.items.length - 1)}
              title="Add post to thread (Cmd/Ctrl+Enter)"
              aria-label="Add post to thread"
              className="grid h-6 w-6 place-items-center rounded-full border border-[var(--x-border)] text-[var(--x-blue)] transition-colors hover:border-[var(--x-blue)] hover:bg-[var(--x-blue-soft)] disabled:opacity-40"
            >
              <Plus aria-hidden="true" strokeWidth={2.2} className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              disabled={!canSubmitPrimary}
              onClick={() => {
                if (c.scheduledAtInput) {
                  void c.handleSchedule();
                } else {
                  c.requestPublishNow();
                }
              }}
              className="h-9 rounded-full bg-[var(--x-btn-bg)] px-4 text-[15px] font-bold text-[var(--x-btn-ink)] transition-colors hover:bg-[var(--x-btn-hover)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {primaryLabel}
            </button>
          </div>
        </div>
      </div>

      <PublishConfirmDialog
        open={c.confirmPublishOpen}
        itemCount={c.items.length}
        username={c.selectedAccount?.username ?? null}
        isBusy={c.isBusy}
        onClose={() => c.setConfirmPublishOpen(false)}
        onConfirm={() => void c.executePublishNow()}
      />
    </div>
  );
}
