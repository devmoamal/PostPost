import { LoadingSkeleton } from '@/components/feedback';
import { Button } from '@/components/ui';
import { useQueueView } from '../hooks';
import type { QueueSearchParams } from '../schemas';
import { DeletePostDialog } from './DeletePostDialog';
import { QueueCalendarView } from './QueueCalendarView';
import { QueueInspectorDrawer } from './QueueInspectorDrawer';
import { QueueListView } from './QueueListView';
import { QueueTabs } from './QueueTabs';

export interface QueueViewProps {
  search: QueueSearchParams;
  onUpdateSearch: (next: Partial<QueueSearchParams>) => void;
  onEditPost: (postId: string) => void;
  onScheduleForDay?: (dayKey: string) => void;
}

export function QueueView({
  search,
  onUpdateSearch,
  onEditPost,
  onScheduleForDay,
}: QueueViewProps) {
  const q = useQueueView(search, onUpdateSearch);
  const accounts = q.accountsQuery.data ?? [];
  const meta = q.postsQuery.data?.meta;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
      <QueueTabs
        activeStatus={search.status}
        counts={q.postsQuery.data?.counts}
        accounts={accounts}
        selectedAccountId={search.accountId}
        queueMode={q.queueMode}
        onSelectStatus={(status) => onUpdateSearch({ status, page: 1 })}
        onSelectAccount={(accountId) => onUpdateSearch({ accountId, page: 1 })}
        onSelectMode={q.setQueueMode}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {q.postsQuery.isLoading ? (
          <div className="p-6">
            <LoadingSkeleton rows={5} />
          </div>
        ) : q.postsQuery.isError ? (
          <div className="m-5 flex items-center justify-between rounded-[10px] border border-[var(--status-err)]/30 bg-[var(--status-err-soft)] px-4 py-3 text-[13px] text-[var(--status-err)]">
            <span>Unable to load posts.</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void q.postsQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : q.queueMode === 'calendar' ? (
          <QueueCalendarView
            posts={q.posts}
            weekOffset={q.weekOffset}
            onChangeWeekOffset={q.setWeekOffset}
            onSelectPost={q.setInspectorPostId}
            onScheduleForDay={(dayKey) => onScheduleForDay?.(dayKey)}
          />
        ) : (
          <QueueListView
            posts={q.posts}
            activeStatus={search.status}
            selectedPostId={q.inspectorPostId}
            isMutating={q.isMutating}
            onSelectPost={q.setInspectorPostId}
            onEditPost={onEditPost}
            onCancelScheduled={(id) => void q.handleCancelScheduled(id)}
            onRetryFailed={(id) => void q.handleRetryFailed(id)}
            onRequestDelete={q.setPostToDelete}
          />
        )}

        {meta && meta.totalPages > 1 && q.queueMode === 'list' ? (
          <div className="mt-auto flex items-center justify-between border-t border-[var(--border-hairline)] px-5 py-2.5 text-[12px] text-[var(--ink-secondary)]">
            <span className="tabular-nums">
              Page {meta.page} of {meta.totalPages} ({meta.total} posts)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={meta.page <= 1}
                onClick={() => onUpdateSearch({ page: meta.page - 1 })}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={meta.page >= meta.totalPages}
                onClick={() => onUpdateSearch({ page: meta.page + 1 })}
              >
                Next
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <QueueInspectorDrawer
        post={q.inspectorPost}
        isMutating={q.isMutating}
        onClose={() => q.setInspectorPostId(null)}
        onEditPost={(id) => {
          q.setInspectorPostId(null);
          onEditPost(id);
        }}
        onCancelScheduled={(id) => void q.handleCancelScheduled(id)}
        onRetryFailed={(id) => void q.handleRetryFailed(id)}
        onRequestDelete={q.setPostToDelete}
      />

      <DeletePostDialog
        post={q.postToDelete}
        isDeleting={q.isDeleting}
        onClose={() => q.setPostToDelete(null)}
        onConfirm={() => void q.handleConfirmDelete()}
      />
    </div>
  );
}
