import { Plus } from 'lucide-react';
import { LoadingSkeleton } from '@/components/feedback';
import {
  FacebookLogoIcon,
  InstagramLogoIcon,
  ThreadsLogoIcon,
  XLogoIcon,
} from '@/components/platforms';
import { Button } from '@/components/ui';
import { useAccountsPage } from '../hooks';
import type { AccountsSearchParams } from '../schemas';
import { AccountRow } from './AccountRow';
import { DisconnectAccountDialog } from './DisconnectAccountDialog';

export interface AccountsViewProps {
  search: AccountsSearchParams;
  clearSearchParams: () => void;
}

const UPCOMING_PLATFORMS = [
  {
    name: 'Instagram',
    description: 'Feed posts, carousels, and scheduled reels',
    icon: InstagramLogoIcon,
  },
  {
    name: 'Threads',
    description: 'Text conversations and multi-post threads',
    icon: ThreadsLogoIcon,
  },
  {
    name: 'Facebook',
    description: 'Page publishing and scheduled updates',
    icon: FacebookLogoIcon,
  },
] as const;

export function AccountsView({ search, clearSearchParams }: AccountsViewProps) {
  const {
    accountsQuery,
    isConnecting,
    isDisconnecting,
    accountToDisconnect,
    setAccountToDisconnect,
    handleConnect,
    handleConfirmDisconnect,
  } = useAccountsPage(search, clearSearchParams);

  const accounts = accountsQuery.data ?? [];

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-7">
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--ink-primary)]">
            <span
              aria-hidden="true"
              className="grid h-6 w-6 place-items-center rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
            >
              <XLogoIcon size={12} />
            </span>
            <span>X</span>
            <span className="text-[12px] font-normal tabular-nums text-[var(--ink-muted)]">
              {accounts.length}
            </span>
          </div>

          <button
            type="button"
            disabled={isConnecting}
            onClick={handleConnect}
            className="inline-flex h-[30px] items-center gap-1.5 rounded-[6px] bg-[var(--btn-primary-bg)] px-3 text-[12px] font-medium text-[var(--btn-primary-ink)] transition-colors hover:bg-[var(--btn-primary-hover)] disabled:opacity-50"
          >
            <Plus aria-hidden="true" strokeWidth={2} className="h-3.5 w-3.5" />
            <span>{isConnecting ? 'Redirecting…' : 'Connect X'}</span>
          </button>
        </div>

        {accountsQuery.isLoading ? (
          <LoadingSkeleton rows={2} />
        ) : accountsQuery.isError ? (
          <div className="flex items-center justify-between rounded-[12px] border border-[var(--status-err)]/30 bg-[var(--status-err-soft)] px-4 py-3 text-[13px] text-[var(--status-err)]">
            <span>Unable to load connected accounts.</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void accountsQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : accounts.length === 0 ? (
          <div className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-5 text-[13px] text-[var(--ink-secondary)]">
            <span>No X accounts connected yet.</span>
            <button
              type="button"
              disabled={isConnecting}
              onClick={handleConnect}
              className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-frame)] px-3 py-1.5 text-[12px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              Connect X account
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {accounts.map((account) => (
              <AccountRow
                key={account.id}
                account={account}
                isConnecting={isConnecting}
                onReconnect={handleConnect}
                onDisconnect={setAccountToDisconnect}
              />
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="text-[12px] font-medium text-[var(--ink-secondary)]">
          More platforms
        </div>
        <div className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          {UPCOMING_PLATFORMS.map((platform) => {
            const Icon = platform.icon;
            return (
              <div
                key={platform.name}
                className="flex items-center justify-between gap-4 px-4 py-3 opacity-70"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    aria-hidden="true"
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-frame)] text-[var(--ink-secondary)]"
                  >
                    <Icon size={16} />
                  </div>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[13px] font-medium text-[var(--ink-primary)]">
                      {platform.name}
                    </span>
                    <span className="truncate text-[12px] text-[var(--ink-muted)]">
                      {platform.description}
                    </span>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                  Soon
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <p className="text-[12px] leading-[1.6] text-[var(--ink-muted)]">
        OAuth 2.0 PKCE tokens are encrypted at rest with automatic refresh. Phase
        1 supports X Free Tier posting, threads, scheduling, and deletion.
      </p>

      <DisconnectAccountDialog
        account={accountToDisconnect}
        isDisconnecting={isDisconnecting}
        onClose={() => setAccountToDisconnect(null)}
        onConfirm={handleConfirmDisconnect}
      />
    </div>
  );
}
