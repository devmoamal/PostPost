import { cn } from '@/lib/utils';
import type { PostCountsDto, QueueTabStatus } from '../types';

const TABS: ReadonlyArray<{ status: QueueTabStatus; label: string }> = [
  { status: 'scheduled', label: 'Scheduled' },
  { status: 'draft', label: 'Drafts' },
  { status: 'published', label: 'Published' },
  { status: 'failed', label: 'Failed' },
];

export interface QueueTabsProps {
  activeStatus: QueueTabStatus;
  counts?: PostCountsDto;
  onSelectStatus: (status: QueueTabStatus) => void;
}

export function QueueTabs({
  activeStatus,
  counts,
  onSelectStatus,
}: QueueTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Post statuses"
      className="flex flex-wrap gap-1 border-b border-[var(--border-subtle)] pb-2"
    >
      {TABS.map((tab) => {
        const isActive = activeStatus === tab.status;
        const count = counts ? counts[tab.status] : undefined;
        return (
          <button
            key={tab.status}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectStatus(tab.status)}
            className={cn(
              'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-[8px] px-3 py-1.5 text-[14px] font-medium transition-[background-color,color] duration-150',
              isActive
                ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
            )}
          >
            <span>{tab.label}</span>
            {count !== undefined ? (
              <span className="font-mono-tabular text-[12px] text-[var(--text-muted)]">
                ({count})
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
