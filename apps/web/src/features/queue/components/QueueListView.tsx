import { Link } from '@tanstack/react-router';
import {
  Ban,
  Layers,
  PenLine,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { PostStatusIcon, XLogoIcon } from '@/components/platforms';
import { cn, getInitials } from '@/lib/utils';
import { formatShortQueueDate } from '../hooks';
import type { QueueFilterStatus } from '../schemas';
import type { PostDto } from '../types';

export interface QueueListViewProps {
  posts: PostDto[];
  activeStatus: QueueFilterStatus;
  selectedPostId: string | null;
  isMutating: boolean;
  onSelectPost: (postId: string) => void;
  onEditPost: (postId: string) => void;
  onCancelScheduled: (postId: string) => void;
  onRetryFailed: (postId: string) => void;
  onRequestDelete: (post: PostDto) => void;
}

const ALL_SECTIONS = [
  { status: 'failed' as const, title: 'Failed' },
  { status: 'scheduled' as const, title: 'Scheduled' },
  { status: 'draft' as const, title: 'Drafts' },
  { status: 'published' as const, title: 'Published' },
];

export function QueueListView({
  posts,
  activeStatus,
  selectedPostId,
  isMutating,
  onSelectPost,
  onEditPost,
  onCancelScheduled,
  onRetryFailed,
  onRequestDelete,
}: QueueListViewProps) {
  if (posts.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-12 text-center text-[13px] text-[var(--ink-secondary)]">
        <p>
          {activeStatus === 'all'
            ? 'No posts yet.'
            : `No ${activeStatus} posts found.`}
        </p>
        <Link
          to="/"
          className="rounded-[6px] bg-[var(--btn-primary-bg)] px-3 py-1.5 text-[12px] font-medium text-[var(--btn-primary-ink)] transition-colors hover:bg-[var(--btn-primary-hover)]"
        >
          Compose post
        </Link>
      </div>
    );
  }

  const sections =
    activeStatus === 'all'
      ? ALL_SECTIONS.map((sec) => ({
          ...sec,
          items: posts.filter((p) =>
            sec.status === 'scheduled'
              ? p.status === 'scheduled' || p.status === 'publishing'
              : p.status === sec.status,
          ),
        })).filter((sec) => sec.items.length > 0)
      : [{ status: activeStatus, title: activeStatus, items: posts }];

  return (
    <div className="flex flex-col">
      {sections.map((section) => (
        <div key={section.status}>
          {activeStatus === 'all' ? (
            <div className="flex h-[34px] items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-frame)] px-5">
              <div className="inline-flex items-center gap-2 text-[12px] font-medium text-[var(--ink-primary)]">
                <PostStatusIcon status={section.status} />
                <span>{section.title}</span>
                <span className="font-normal tabular-nums text-[var(--ink-secondary)]">
                  {section.items.length}
                </span>
              </div>
              <Link
                to="/"
                title="New post"
                aria-label="New post"
                className="pp-icon-btn h-6 w-6"
              >
                <Plus aria-hidden="true" strokeWidth={2} className="h-[13px] w-[13px]" />
              </Link>
            </div>
          ) : null}

          {section.items.map((post) => {
            const sorted = [...post.items].sort((a, b) => a.position - b.position);
            const firstText = sorted[0]?.content ?? '';
            const handle = post.socialAccount?.username ?? 'unassigned';
            const displayName = post.socialAccount?.displayName || handle;
            const initials = getInitials(displayName);
            const isSelected = post.id === selectedPostId;

            return (
              <div
                key={post.id}
                role="button"
                tabIndex={0}
                data-selected={isSelected ? 'true' : 'false'}
                onClick={() => onSelectPost(post.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectPost(post.id);
                  }
                }}
                className={cn(
                  'q-row flex h-[46px] cursor-pointer items-center justify-between gap-4 border-b border-[var(--border-hairline)] px-5 transition-colors duration-100 hover:bg-[var(--bg-hover)]',
                  isSelected && 'bg-[var(--bg-active)]',
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <PostStatusIcon status={post.status} className="shrink-0" />
                  <XLogoIcon
                    size={12}
                    className="shrink-0 text-[var(--ink-secondary)]"
                  />
                  <span className="min-w-0 truncate text-[13.5px] text-[var(--ink-primary)]">
                    {firstText}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  {post.lastError ? (
                    <span
                      title={post.lastError}
                      className="max-w-[200px] truncate text-[12px] text-[var(--status-err)]"
                    >
                      {post.lastError}
                    </span>
                  ) : null}

                  {sorted.length > 1 ? (
                    <span className="inline-flex h-5 items-center gap-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 text-[11px] tabular-nums text-[var(--ink-secondary)]">
                      <Layers aria-hidden="true" strokeWidth={1.8} className="h-[11px] w-[11px]" />
                      {sorted.length}
                    </span>
                  ) : null}

                  <span
                    title={`@${handle}`}
                    className="inline-grid h-5 w-5 shrink-0 place-items-center overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[9px] font-semibold text-[var(--ink-secondary)]"
                  >
                    {post.socialAccount?.avatarUrl ? (
                      <img
                        src={post.socialAccount.avatarUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initials
                    )}
                  </span>

                  <span className="inline-flex h-7 min-w-[112px] items-center justify-end">
                    <span className="q-row-date whitespace-nowrap text-right text-[12px] tabular-nums text-[var(--ink-secondary)]">
                      {formatShortQueueDate(post)}
                    </span>
                    <span className="q-row-actions">
                      {post.status === 'scheduled' ? (
                        <>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditPost(post.id);
                            }}
                            title="Edit in Composer"
                            aria-label="Edit in Composer"
                            className="pp-icon-btn"
                          >
                            <PenLine aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={(e) => {
                              e.stopPropagation();
                              onCancelScheduled(post.id);
                            }}
                            title="Unschedule to draft"
                            aria-label="Unschedule to draft"
                            className="pp-icon-btn"
                          >
                            <Ban aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : post.status === 'draft' ? (
                        <>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditPost(post.id);
                            }}
                            title="Edit draft"
                            aria-label="Edit draft"
                            className="pp-icon-btn"
                          >
                            <PenLine aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={(e) => {
                              e.stopPropagation();
                              onRequestDelete(post);
                            }}
                            title="Delete draft"
                            aria-label="Delete draft"
                            className="pp-icon-btn danger"
                          >
                            <Trash2 aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : post.status === 'failed' ? (
                        <>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={(e) => {
                              e.stopPropagation();
                              onRetryFailed(post.id);
                            }}
                            title="Retry publishing"
                            aria-label="Retry publishing"
                            className="pp-icon-btn"
                          >
                            <RotateCw aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditPost(post.id);
                            }}
                            title="Edit post"
                            aria-label="Edit post"
                            className="pp-icon-btn"
                          >
                            <PenLine aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={(e) => {
                            e.stopPropagation();
                            onRequestDelete(post);
                          }}
                          title="Delete post"
                          aria-label="Delete post"
                          className="pp-icon-btn danger"
                        >
                          <Trash2 aria-hidden="true" strokeWidth={1.7} className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
