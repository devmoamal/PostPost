import { ExternalLink } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { formatLocalTime } from '@/lib/utils';
import { getPostReferenceTimestamp } from '../hooks';
import type { PostDto } from '../types';

export interface QueuePostRowProps {
  post: PostDto;
  isMutating: boolean;
  onEdit: (postId: string) => void;
  onCancelScheduled: (postId: string) => void;
  onRetryFailed: (postId: string) => void;
  onRequestDelete: (post: PostDto) => void;
}

export function QueuePostRow({
  post,
  isMutating,
  onEdit,
  onCancelScheduled,
  onRetryFailed,
  onRequestDelete,
}: QueuePostRowProps) {
  const refIso = getPostReferenceTimestamp(post);
  const firstItem = post.items[0];
  const snippet = firstItem?.content ?? '';
  const firstExternalId =
    post.items.find((item) => item.externalPostId !== null)?.externalPostId ?? null;
  const externalUrl =
    firstExternalId && post.socialAccount
      ? `https://x.com/${post.socialAccount.username}/status/${firstExternalId}`
      : null;

  return (
    <div className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-mono-tabular w-12 shrink-0 text-[12px] text-[var(--text-secondary)]">
            {formatLocalTime(refIso)}
          </span>
          {post.socialAccount ? (
            <span className="font-mono-tabular shrink-0 text-[12px] text-[var(--text-secondary)]">
              @{post.socialAccount.username}
              {post.socialAccount.isDisconnected ? ' (disconnected)' : ''}
            </span>
          ) : (
            <span className="shrink-0 text-[12px] text-[var(--text-muted)]">
              No account
            </span>
          )}
          <span className="min-w-0 flex-1 truncate text-[14px] text-[var(--text-primary)]">
            {snippet}
          </span>
          {post.items.length > 1 ? (
            <Badge tone="neutral" className="font-mono-tabular shrink-0">
              {post.items.length}
            </Badge>
          ) : null}
        </div>
        {post.status === 'failed' && post.lastError ? (
          <p className="pl-0 text-[12px] leading-[16px] text-[var(--status-failed)] sm:pl-15">
            {post.lastError}
          </p>
        ) : null}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        {post.status === 'scheduled' ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => onEdit(post.id)}>
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={isMutating}
              onClick={() => onCancelScheduled(post.id)}
            >
              Cancel
            </Button>
          </>
        ) : null}

        {post.status === 'draft' ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => onEdit(post.id)}>
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={isMutating}
              onClick={() => onRequestDelete(post)}
            >
              Delete
            </Button>
          </>
        ) : null}

        {post.status === 'failed' ? (
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={isMutating}
              onClick={() => onRetryFailed(post.id)}
            >
              Retry
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onEdit(post.id)}>
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={isMutating}
              onClick={() => onRequestDelete(post)}
            >
              Delete
            </Button>
          </>
        ) : null}

        {post.status === 'published' ? (
          <>
            {externalUrl ? (
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <span>View on X</span>
                <ExternalLink aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" />
              </a>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              disabled={isMutating}
              onClick={() => onRequestDelete(post)}
            >
              Delete
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}
