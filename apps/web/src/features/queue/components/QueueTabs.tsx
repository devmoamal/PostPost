import { Link } from '@tanstack/react-router';
import { Calendar, List, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SocialAccountDto } from '@/features/accounts';
import type { QueueViewMode } from '../hooks';
import type { QueueFilterStatus } from '../schemas';
import type { PostCountsDto } from '../types';

export interface QueueTabsProps {
  activeStatus: QueueFilterStatus;
  counts?: PostCountsDto;
  accounts: SocialAccountDto[];
  selectedAccountId?: string;
  queueMode: QueueViewMode;
  onSelectStatus: (status: QueueFilterStatus) => void;
  onSelectAccount: (accountId: string | undefined) => void;
  onSelectMode: (mode: QueueViewMode) => void;
}

const TABS: { key: QueueFilterStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'scheduled', label: 'Scheduled' },
  { key: 'draft', label: 'Drafts' },
  { key: 'published', label: 'Published' },
  { key: 'failed', label: 'Failed' },
];

export function QueueTabs({
  activeStatus,
  counts,
  accounts,
  selectedAccountId,
  queueMode,
  onSelectStatus,
  onSelectAccount,
  onSelectMode,
}: QueueTabsProps) {
  const totalAll = counts
    ? counts.scheduled + counts.draft + counts.published + counts.failed
    : undefined;

  const getCount = (key: QueueFilterStatus): number | undefined => {
    if (!counts) return undefined;
    if (key === 'all') return totalAll;
    return counts[key];
  };

  return (
    <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5">
      <div
        role="tablist"
        aria-label="Filter posts by status"
        className="inline-flex items-center gap-1 overflow-x-auto"
      >
        {TABS.map((tab) => {
          const selected = activeStatus === tab.key;
          const count = getCount(tab.key);
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelectStatus(tab.key)}
              className={cn(
                'inline-flex h-7 shrink-0 items-center gap-2 rounded-[6px] px-3 text-[12px] font-medium transition-[background-color,color] duration-100',
                selected
                  ? 'bg-[var(--bg-active)] text-[var(--ink-primary)]'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]',
              )}
            >
              <span>{tab.label}</span>
              {count !== undefined ? (
                <span className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {accounts.length > 1 ? (
          <select
            aria-label="Filter by account"
            value={selectedAccountId ?? ''}
            onChange={(e) => onSelectAccount(e.target.value || undefined)}
            className="h-7 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2 text-[12px] text-[var(--ink-secondary)] hover:border-[var(--border-subtle)] hover:text-[var(--ink-primary)]"
          >
            <option value="">All accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                @{acc.username}
              </option>
            ))}
          </select>
        ) : null}

        <div
          role="group"
          aria-label="Queue layout mode"
          className="inline-flex items-center gap-0.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-frame)] p-0.5"
        >
          <button
            type="button"
            aria-pressed={queueMode === 'list'}
            title="List view (V)"
            aria-label="List view"
            onClick={() => onSelectMode('list')}
            className={cn(
              'inline-grid h-[22px] w-6 place-items-center rounded-[4px] transition-colors',
              queueMode === 'list'
                ? 'bg-[var(--bg-active)] text-[var(--ink-primary)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]',
            )}
          >
            <List aria-hidden="true" strokeWidth={1.8} className="h-[13px] w-[13px]" />
          </button>
          <button
            type="button"
            aria-pressed={queueMode === 'calendar'}
            title="Calendar view (V)"
            aria-label="Calendar view"
            onClick={() => onSelectMode('calendar')}
            className={cn(
              'inline-grid h-[22px] w-6 place-items-center rounded-[4px] transition-colors',
              queueMode === 'calendar'
                ? 'bg-[var(--bg-active)] text-[var(--ink-primary)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]',
            )}
          >
            <Calendar aria-hidden="true" strokeWidth={1.8} className="h-[13px] w-[13px]" />
          </button>
        </div>

        <Link
          to="/"
          title="Compose new post"
          aria-label="Compose new post"
          className="pp-icon-btn"
        >
          <Plus aria-hidden="true" strokeWidth={2} className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
