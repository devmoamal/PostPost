import { Plus } from 'lucide-react';
import { EmptyState, LoadingSkeleton } from '@/components/feedback';
import { Button } from '@/components/ui';
import { useAccountsPage } from '../hooks';
import type { AccountsSearchParams } from '../schemas';
import { AccountRow } from './AccountRow';
import { DisconnectAccountDialog } from './DisconnectAccountDialog';

export interface AccountsViewProps {
  search: AccountsSearchParams;
  clearSearchParams: () => void;
}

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
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold leading-[28px] tracking-[-0.02em] text-[var(--text-primary)]">
            Connected Accounts
          </h1>
          <p className="text-[13px] leading-[18px] text-[var(--text-secondary)]">
            Connect X accounts using OAuth 2.0 PKCE.
          </p>
        </div>
        <Button
          variant="primary"
          disabled={isConnecting}
          onClick={handleConnect}
        >
          <Plus aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
          {isConnecting ? 'Redirecting...' : 'Connect X Account'}
        </Button>
      </div>

      {accountsQuery.isLoading ? (
        <LoadingSkeleton rows={2} />
      ) : accountsQuery.isError ? (
        <div className="flex items-center justify-between rounded-[12px] border border-[var(--status-failed)]/30 bg-[var(--status-failed-soft)] px-4 py-3 text-[14px] text-[var(--status-failed)]">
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
        <EmptyState
          message="No X accounts connected yet. Connect an account to schedule and publish posts."
          action={
            <Button
              variant="primary"
              disabled={isConnecting}
              onClick={handleConnect}
            >
              Connect X Account
            </Button>
          }
        />
      ) : (
        <div className="divide-y divide-[var(--border-subtle)] rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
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

      <p className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-[13px] leading-[20px] text-[var(--text-secondary)]">
        Note: Phase 1 supports posting, threads, scheduling, and deletion on X
        Free Tier. Media upload and analytics require a paid X API tier.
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
