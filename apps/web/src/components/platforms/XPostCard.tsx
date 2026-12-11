import type { ReactNode } from 'react';
import { getInitials } from '@/lib/utils';
import { XVerifiedIcon } from './PlatformIcons';

const X_TOKEN_RE = /(https?:\/\/[^\s]+|@[A-Za-z0-9_]{1,15}|#[A-Za-z0-9_]+)/g;

export function renderHighlightedXText(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  X_TOKEN_RE.lastIndex = 0;

  while ((match = X_TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    parts.push(
      <span key={`${match.index}-${match[0]}`} className="x-hl">
        {match[0]}
      </span>,
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

export interface XPostCardProps {
  authorName: string;
  authorHandle: string;
  avatarUrl?: string | null;
  items: string[];
  showEngagement?: boolean;
}

export function XPostCard({
  authorName,
  authorHandle,
  avatarUrl,
  items,
  showEngagement = false,
}: XPostCardProps) {
  const initials = getInitials(authorName);

  return (
    <div className="x-surface p-4">
      {items.map((text, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <div key={idx} className="x-tweet-row">
            <div className="x-avatar-col">
              <div className="x-avatar" aria-hidden="true">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
              {!isLast ? <div className="x-connector" aria-hidden="true" /> : null}
            </div>
            <div className={isLast ? 'min-w-0' : 'min-w-0 pb-4'}>
              <div className="flex items-center gap-1 leading-[20px]">
                <span className="truncate text-[15px] font-bold text-[var(--x-text)]">
                  {authorName}
                </span>
                <XVerifiedIcon className="h-4 w-4 shrink-0 text-[var(--x-blue)]" />
                <span className="truncate text-[15px] text-[var(--x-muted)]">
                  @{authorHandle}
                </span>
              </div>
              <div className="x-feed-body mt-0.5 text-[var(--x-text)]">
                {renderHighlightedXText(text)}
              </div>
              {showEngagement && isLast ? (
                <div
                  className="mt-3 flex max-w-[340px] items-center justify-between text-[var(--x-muted)]"
                  aria-hidden="true"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />
                  </svg>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z" />
                  </svg>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                  </svg>
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
