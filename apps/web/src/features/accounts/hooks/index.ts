import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ApiClientError } from '@/lib/api';
import {
  useConnectXMutation,
  useDisconnectAccountMutation,
  useSocialAccountsQuery,
} from '../api';
import type { AccountsSearchParams } from '../schemas';
import type { SocialAccountDto } from '../types';

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  oauth_denied: 'X authorization was cancelled.',
  oauth_invalid: 'OAuth verification expired. Please try again.',
  oauth_failed: 'Unable to complete X account connection. Please try again.',
  invalid_state: 'OAuth verification expired. Please try again.',
};

export function useAccountsPage(
  search: AccountsSearchParams,
  clearSearchParams: () => void,
) {
  const accountsQuery = useSocialAccountsQuery();
  const connectMutation = useConnectXMutation();
  const disconnectMutation = useDisconnectAccountMutation();
  const [accountToDisconnect, setAccountToDisconnect] =
    useState<SocialAccountDto | null>(null);

  useEffect(() => {
    if (!search.connected && !search.error) return;

    if (search.connected === 'x') {
      toast.success('X account connected');
    } else if (search.error) {
      const msg =
        OAUTH_ERROR_MESSAGES[search.error] ??
        `Unable to connect X account (${search.error})`;
      toast.error(msg);
    }

    clearSearchParams();
  }, [search.connected, search.error, clearSearchParams]);

  const handleConnect = async () => {
    try {
      const { authorizeUrl } = await connectMutation.mutateAsync();
      window.location.assign(authorizeUrl);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to start X connection',
      );
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!accountToDisconnect) return;
    try {
      await disconnectMutation.mutateAsync(accountToDisconnect.id);
      toast.success(`Disconnected @${accountToDisconnect.username}`);
      setAccountToDisconnect(null);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to disconnect account',
      );
    }
  };

  return {
    accountsQuery,
    isConnecting: connectMutation.isPending,
    isDisconnecting: disconnectMutation.isPending,
    accountToDisconnect,
    setAccountToDisconnect,
    handleConnect,
    handleConfirmDisconnect,
  };
}
