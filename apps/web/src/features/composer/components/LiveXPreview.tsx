import type { SocialAccountDto } from '@postpost/shared';
import { getInitials } from '@/lib/utils';
import type { ComposerThreadItem } from '../types';

export interface LiveXPreviewProps {
  items: ComposerThreadItem[];
  account: SocialAccountDto | null;
}

export function LiveXPreview({ items, account }: LiveXPreviewProps) {
  const displayName = account?.displayName ?? 'Your Account';
  const username = account?.username ?? 'handle';
  const avatarUrl = account?.avatarUrl ?? null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-semibold leading-[22px] tracking-[-0.01em] text-[var(--text-primary)]">
          Live X Preview
        </h2>
        <span className="font-mono-tabular text-[12px] text-[var(--text-muted)]">
          {items.length} {items.length === 1 ? 'post' : 'posts'}
        </span>
      </div>

      <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        {items.map((item, index) => (
          <div key={item.localId} className="flex gap-3">
            <div className="flex flex-col items-center">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="h-9 w-9 shrink-0 rounded-full border border-[var(--border-subtle)] object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[12px] font-medium text-[var(--text-primary)]">
                  {getInitials(displayName)}
                </div>
              )}
              {index < items.length - 1 ? (
                <span
                  aria-hidden="true"
                  className="my-1.5 w-px flex-1 bg-[var(--border-subtle)]"
                />
              ) : null}
            </div>

            <div className={index < items.length - 1 ? 'min-w-0 flex-1 pb-5' : 'min-w-0 flex-1'}>
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {displayName}
                </span>
                <span className="font-mono-tabular text-[12px] text-[var(--text-muted)]">
                  @{username} · now
                </span>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-[22px] text-[var(--text-primary)]">
                {item.content.trim().length > 0 ? (
                  item.content
                ) : (
                  <span className="text-[var(--text-muted)]">
                    Your post preview renders here...
                  </span>
                )}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
