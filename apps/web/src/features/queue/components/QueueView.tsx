import { Link } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { EmptyState, LoadingSkeleton } from '@/components/feedback';
import { Button, Select } from '@/components/ui';
import { useQueueView } from '../hooks';
import type { QueueSearchParams } from '../schemas';
import { DeletePostDialog } from './DeletePostDialog';
import { QueuePostRow } from './QueuePostRow';
import { QueueTabs } from './QueueTabs';

export interface QueueViewProps {
  search: QueueSearchParams;
  onUpdateSearch: (next: Partial<QueueSearchParams>) => void;
  onEditPost: (postId: string) => void;
}

export function QueueView({ search, onUpdateSearch, onEditPost }: QueueViewProps) {
  const q = useQueueView(search, onUpdateSearch);
  const accounts = q.accountsQuery.data ?? [];
  const meta = q.postsQuery.data?.meta;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[20px] font-semibold leading-[28px] tracking-[-0.02em] text-[var(--text-primary)]">
          Queue & Posts
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by account"
            value={search.accountId ?? ''}
            onChange={(e) =>
              onUpdateSearch({ accountId: e.target.value || undefined, page: 1 })
            }
          >
            <option value="">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                @{acc.username}
              </option>
            ))}
          </Select>
          <Link
            to="/"
            className="inline-flex min-h-10 items-center gap-2 rounded-[8px] bg-[var(--accent-primary)] px-4 py-2 text-[14px] font-medium text-[var(--text-inverse)] hover:bg-[var(--accent-primary-hover)]"
          >
            <Plus aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
            New Post
          </Link>
        </div>
      </div>

      <QueueTabs
        activeStatus={search.status}
        counts={q.postsQuery.data?.counts}
        onSelectStatus={(status) => onUpdateSearch({ status, page: 1 })}
      />

      {q.postsQuery.isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : q.postsQuery.isError ? (
        <div className="flex items-center justify-between rounded-[12px] border border-[var(--status-failed)]/30 bg-[var(--status-failed-soft)] px-4 py-3 text-[14px] text-[var(--status-failed)]">
          <span>Unable to load posts.</span>
          <Button variant="secondary" size="sm" onClick={() => void q.postsQuery.refetch()}>
            Retry
          </Button>
        </div>
      ) : q.groupedPosts.length === 0 ? (
        <EmptyState
          message={`No ${search.status} posts found.`}
          action={
            <Link to="/" className="text-[14px] font-medium text-[var(--text-primary)] underline underline-offset-4">
              Compose a post
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {q.groupedPosts.map((group) => (
            <section key={group.dayKey} className="flex flex-col gap-2">
              <h2 className="px-1 text-[13px] font-medium text-[var(--text-muted)]">
                {group.heading}
              </h2>
              <div className="divide-y divide-[var(--border-subtle)] rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {group.posts.map((post) => (
                  <QueuePostRow
                    key={post.id}
                    post={post}
                    isMutating={q.isMutating}
                    onEdit={onEditPost}
                    onCancelScheduled={(id) => void q.handleCancelScheduled(id)}
                    onRetryFailed={(id) => void q.handleRetryFailed(id)}
                    onRequestDelete={q.setPostToDelete}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 ? (
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="secondary" size="sm" disabled={meta.page <= 1} onClick={() => onUpdateSearch({ page: meta.page - 1 })}>
            Prev
          </Button>
          <span className="font-mono-tabular text-[12px] text-[var(--text-secondary)]">
            Page {meta.page} of {meta.totalPages}
          </span>
          <Button variant="secondary" size="sm" disabled={meta.page >= meta.totalPages} onClick={() => onUpdateSearch({ page: meta.page + 1 })}>
            Next
          </Button>
        </div>
      ) : null}

      <DeletePostDialog
        post={q.postToDelete}
        isDeleting={q.isDeleting}
        onClose={() => q.setPostToDelete(null)}
        onConfirm={() => void q.handleConfirmDelete()}
      />
    </div>
  );
}
