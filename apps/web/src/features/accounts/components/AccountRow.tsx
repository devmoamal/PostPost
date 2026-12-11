import { Badge, Button } from '@/components/ui';
import { formatLocalDate, getInitials } from '@/lib/utils';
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

  return (
    <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        {account.avatarUrl ? (
          <img
            src={account.avatarUrl}
            alt={account.displayName}
            className="h-10 w-10 shrink-0 rounded-full border border-[var(--border-subtle)] object-cover"
          />
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[13px] font-medium text-[var(--text-primary)]">
            {getInitials(account.displayName)}
          </div>
        )}

        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] font-medium text-[var(--text-primary)]">
              {account.displayName}
            </span>
            <span className="font-mono-tabular text-[12px] text-[var(--text-secondary)]">
              @{account.username}
            </span>
            <span className="text-[12px] text-[var(--text-muted)]">
              · X Free Tier
            </span>
            <Badge tone={isActive ? 'published' : 'warning'}>
              {isActive ? 'Active' : 'Reconnect Required'}
            </Badge>
          </div>
          <p className="text-[13px] leading-[18px] text-[var(--text-secondary)]">
            Connected {formatLocalDate(account.createdAt)} · Scopes:{' '}
            <span className="font-mono-tabular text-[12px] text-[var(--text-muted)]">
              {account.scopes.join(', ')}
            </span>
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {!isActive ? (
          <Button
            variant="primary"
            size="sm"
            disabled={isConnecting}
            onClick={onReconnect}
          >
            Reconnect X
          </Button>
        ) : null}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onDisconnect(account)}
        >
          Disconnect
        </Button>
      </div>
    </div>
  );
}
