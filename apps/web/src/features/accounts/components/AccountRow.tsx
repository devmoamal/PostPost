import { RotateCw, Unlink2 } from 'lucide-react';
import { XLogoIcon } from '@/components/platforms';
import { cn, formatLocalDate, getInitials } from '@/lib/utils';
import type { SocialAccountDto } from '../types';

export interface AccountRowProps {
  account: SocialAccountDto;
  isConnecting: boolean;
  onReconnect: () => void;
  onDisconnect: (account: SocialAccountDto) => void;
}

export function AccountRow({
  account,
  isConnecting,
  onReconnect,
  onDisconnect,
}: AccountRowProps) {
  const isActive = account.status === 'active';
  const initials = getInitials(account.displayName || account.username);
  const subText = isActive
    ? `Connected ${formatLocalDate(account.createdAt)}`
    : 'Token expired — reconnect to resume publishing';

  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3 transition-colors duration-100 hover:bg-[var(--bg-hover)]">
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative h-9 w-9 shrink-0">
          <div className="grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-frame)] text-[12px] font-semibold text-[var(--ink-primary)]">
            {account.avatarUrl ? (
              <img
                src={account.avatarUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              initials
            )}
          </div>
          <span
            aria-hidden="true"
            className="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full border-2 border-[var(--bg-surface)] bg-[var(--bg-frame)] text-[var(--ink-primary)]"
          >
            <XLogoIcon size={8} />
          </span>
        </div>

        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-[13px] font-medium text-[var(--ink-primary)]">
              {account.displayName || `@${account.username}`}
            </span>
            <span className="truncate text-[12px] text-[var(--ink-muted)]">
              @{account.username}
            </span>
            <span
              className={cn(
                'rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium',
                isActive
                  ? 'bg-[var(--status-ok-soft)] text-[var(--status-ok)]'
                  : 'bg-[var(--status-err-soft)] text-[var(--status-err)]',
              )}
            >
              {isActive ? 'Active' : 'Expired'}
            </span>
          </div>
          <span className="truncate text-[12px] text-[var(--ink-muted)]">
            {subText}
          </span>
        </div>
      </div>

      <div className="inline-flex shrink-0 items-center gap-1">
        {!isActive ? (
          <button
            type="button"
            disabled={isConnecting}
            onClick={onReconnect}
            title="Reconnect X"
            aria-label={`Reconnect @${account.username}`}
            className="pp-icon-btn"
          >
            <RotateCw aria-hidden="true" strokeWidth={1.7} className="h-[15px] w-[15px]" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => onDisconnect(account)}
          title="Disconnect account"
          aria-label={`Disconnect @${account.username}`}
          className="pp-icon-btn danger"
        >
          <Unlink2 aria-hidden="true" strokeWidth={1.7} className="h-[15px] w-[15px]" />
        </button>
      </div>
    </div>
  );
}
