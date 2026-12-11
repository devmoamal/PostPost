import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { PostStatusIcon, XLogoIcon } from '@/components/platforms';
import { cn, getLocalDayKey } from '@/lib/utils';
import { formatShortQueueTime, getPostReferenceTimestamp } from '../hooks';
import type { PostDto } from '../types';

export interface QueueCalendarViewProps {
  posts: PostDto[];
  weekOffset: number;
  onChangeWeekOffset: (next: number) => void;
  onSelectPost: (postId: string) => void;
  onScheduleForDay: (dayKey: string) => void;
}

function buildWeekDays(weekOffset: number) {
  const now = new Date();
  const todayKey = getLocalDayKey(now.toISOString());
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2 + weekOffset * 7);

  const days: { key: string; dow: string; num: string; today: boolean; date: Date }[] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const pad = (n: number) => String(n).padStart(2, '0');
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    days.push({
      key,
      dow: d.toLocaleDateString([], { weekday: 'short' }),
      num: String(d.getDate()),
      today: key === todayKey,
      date: d,
    });
  }
  return days;
}

export function QueueCalendarView({
  posts,
  weekOffset,
  onChangeWeekOffset,
  onSelectPost,
  onScheduleForDay,
}: QueueCalendarViewProps) {
  const days = buildWeekDays(weekOffset);
  const firstDay = days[0]?.date;
  const lastDay = days[6]?.date;

  const rangeLabel =
    firstDay && lastDay
      ? `${firstDay.toLocaleDateString([], { month: 'short', day: 'numeric' })} – ${lastDay.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`
      : '';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-frame)] px-5">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-medium tabular-nums text-[var(--ink-primary)]">
            {rangeLabel}
          </span>
          <div className="inline-flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onChangeWeekOffset(weekOffset - 1)}
              aria-label="Previous week"
              title="Previous week"
              className="pp-icon-btn h-6 w-6"
            >
              <ChevronLeft aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
            </button>
            {weekOffset !== 0 ? (
              <button
                type="button"
                onClick={() => onChangeWeekOffset(0)}
                className="rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
              >
                Today
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onChangeWeekOffset(weekOffset + 1)}
              aria-label="Next week"
              title="Next week"
              className="pp-icon-btn h-6 w-6"
            >
              <ChevronRight aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <span className="hidden text-[11px] text-[var(--ink-secondary)] sm:inline">
          Click any post to preview in native X
        </span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-7">
        {days.map((day) => {
          const dayPosts = posts.filter(
            (post) => getLocalDayKey(getPostReferenceTimestamp(post)) === day.key,
          );
          return (
            <div
              key={day.key}
              className="q-cal-col flex min-w-0 flex-col border-b border-[var(--border-hairline)] md:border-b-0 md:border-r md:last:border-r-0"
            >
              <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-3">
                <span className="inline-flex items-center gap-2 text-[12px] text-[var(--ink-secondary)]">
                  <span>{day.dow}</span>
                  <span
                    className={cn(
                      'font-medium tabular-nums',
                      day.today
                        ? 'inline-grid h-[22px] w-[22px] place-items-center rounded-full bg-[var(--btn-primary-bg)] text-[11px] text-[var(--btn-primary-ink)]'
                        : 'text-[var(--ink-primary)]',
                    )}
                  >
                    {day.num}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onScheduleForDay(day.key)}
                  title={`Schedule for ${day.dow} ${day.num}`}
                  aria-label={`Schedule for ${day.dow} ${day.num}`}
                  className="q-cal-add inline-grid h-[22px] w-[22px] place-items-center rounded-[4px] text-[var(--ink-muted)] hover:bg-[var(--bg-active)] hover:text-[var(--ink-primary)]"
                >
                  <Plus aria-hidden="true" strokeWidth={2} className="h-3 w-3" />
                </button>
              </div>

              <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-2">
                {dayPosts.map((post) => {
                  const sorted = [...post.items].sort((a, b) => a.position - b.position);
                  const firstText = sorted[0]?.content ?? '';
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => onSelectPost(post.id)}
                      className={cn(
                        'flex w-full flex-col gap-2 rounded-[8px] border p-2 text-left transition-colors',
                        post.status === 'draft'
                          ? 'border-dashed border-[var(--border-subtle)] bg-transparent hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                          : post.status === 'failed'
                            ? 'border-[var(--status-err)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)]',
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1.5">
                          <PostStatusIcon status={post.status} />
                          <span className="whitespace-nowrap text-[11px] font-medium tabular-nums text-[var(--ink-secondary)]">
                            {formatShortQueueTime(post)}
                          </span>
                        </span>
                        <XLogoIcon size={11} className="text-[var(--ink-secondary)]" />
                      </div>
                      <p className="line-clamp-3 text-[12px] leading-[1.4] text-[var(--ink-primary)]">
                        {firstText}
                      </p>
                      {sorted.length > 1 ? (
                        <span className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                          {sorted.length} posts
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
