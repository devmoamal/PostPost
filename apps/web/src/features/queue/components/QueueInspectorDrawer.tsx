import { Ban, PenLine, RotateCw, Trash2, X } from 'lucide-react';
import { PostStatusIcon, XPostCard } from '@/components/platforms';
import { cn } from '@/lib/utils';
import { formatShortQueueDate } from '../hooks';
import type { PostDto } from '../types';

export interface QueueInspectorDrawerProps {
  post: PostDto | null;
  isMutating: boolean;
  onClose: () => void;
  onEditPost: (postId: string) => void;
  onCancelScheduled: (postId: string) => void;
  onRetryFailed: (postId: string) => void;
  onRequestDelete: (post: PostDto) => void;
}

export function QueueInspectorDrawer({
  post,
  isMutating,
  onClose,
  onEditPost,
  onCancelScheduled,
  onRetryFailed,
  onRequestDelete,
}: QueueInspectorDrawerProps) {
  const isOpen = post !== null;
  const sortedItems = post
    ? [...post.items].sort((a, b) => a.position - b.position).map((i) => i.content)
    : [];

  const statusLabel = post
    ? post.status.charAt(0).toUpperCase() + post.status.slice(1)
    : '';
  const authorName =
    post?.socialAccount?.displayName ||
    post?.socialAccount?.username ||
    'Unassigned';
  const authorHandle = post?.socialAccount?.username || 'unassigned';

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn('q-drawer-backdrop', isOpen && 'open')}
      />
      <aside
        aria-label="Post preview inspector"
        className={cn('q-drawer', isOpen && 'open')}
      >
        {post ? (
          <>
            <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5">
              <div className="inline-flex min-w-0 items-center gap-2 text-[12px] font-medium text-[var(--ink-primary)]">
                <PostStatusIcon status={post.status} />
                <span>{statusLabel}</span>
                <span className="truncate font-normal tabular-nums text-[var(--ink-secondary)]">
                  &middot; {formatShortQueueDate(post)}
                </span>
              </div>

              <div className="inline-flex items-center gap-0.5">
                {post.status === 'scheduled' ? (
                  <>
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => onEditPost(post.id)}
                      title="Edit in Composer"
                      aria-label="Edit in Composer"
                      className="pp-icon-btn"
                    >
                      <PenLine aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => onCancelScheduled(post.id)}
                      title="Unschedule to draft"
                      aria-label="Unschedule to draft"
                      className="pp-icon-btn"
                    >
                      <Ban aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : null}
                {post.status === 'draft' ? (
                  <>
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => onEditPost(post.id)}
                      title="Edit draft"
                      aria-label="Edit draft"
                      className="pp-icon-btn"
                    >
                      <PenLine aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => onRequestDelete(post)}
                      title="Delete draft"
                      aria-label="Delete draft"
                      className="pp-icon-btn danger"
                    >
                      <Trash2 aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : null}
                {post.status === 'failed' ? (
                  <>
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => onRetryFailed(post.id)}
                      title="Retry publishing"
                      aria-label="Retry publishing"
                      className="pp-icon-btn"
                    >
                      <RotateCw aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => onEditPost(post.id)}
                      title="Edit post"
                      aria-label="Edit post"
                      className="pp-icon-btn"
                    >
                      <PenLine aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => onRequestDelete(post)}
                      title="Delete post"
                      aria-label="Delete post"
                      className="pp-icon-btn danger"
                    >
                      <Trash2 aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : null}
                {post.status === 'published' ? (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => onRequestDelete(post)}
                    title="Delete from X"
                    aria-label="Delete from X"
                    className="pp-icon-btn danger"
                  >
                    <Trash2 aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={onClose}
                  title="Close preview (Esc)"
                  aria-label="Close preview"
                  className="pp-icon-btn"
                >
                  <X aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {post.lastError ? (
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--status-err-soft)] px-5 py-3 text-[12px] text-[var(--status-err)]">
                <span className="min-w-0">{post.lastError}</span>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => onRetryFailed(post.id)}
                  className="shrink-0 rounded-[6px] bg-[var(--btn-primary-bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--btn-primary-ink)] hover:bg-[var(--btn-primary-hover)]"
                >
                  Retry
                </button>
              </div>
            ) : null}

            <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
              <XPostCard
                authorName={authorName}
                authorHandle={authorHandle}
                avatarUrl={post.socialAccount?.avatarUrl}
                items={sortedItems}
                showEngagement={post.status === 'published'}
              />

              <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2 border-t border-[var(--border-hairline)] pt-4 text-[12px]">
                <span className="text-[var(--ink-secondary)]">Account</span>
                <span className="text-[var(--ink-primary)]">@{authorHandle}</span>

                <span className="text-[var(--ink-secondary)]">Platform</span>
                <span className="text-[var(--ink-primary)]">X (Twitter)</span>

                <span className="text-[var(--ink-secondary)]">Format</span>
                <span className="tabular-nums text-[var(--ink-primary)]">
                  {sortedItems.length > 1
                    ? `Thread (${sortedItems.length} posts)`
                    : 'Single post'}
                </span>

                <span className="text-[var(--ink-secondary)]">
                  {post.status === 'published'
                    ? 'Published'
                    : post.status === 'draft'
                      ? 'Updated'
                      : 'Scheduled'}
                </span>
                <span className="tabular-nums text-[var(--ink-primary)]">
                  {formatShortQueueDate(post)}
                </span>
              </div>
            </div>
          </>
        ) : null}
      </aside>
    </>
  );
}
