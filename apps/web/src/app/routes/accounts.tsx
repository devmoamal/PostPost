import { useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';
import { AccountsView, type AccountsSearchParams } from '@/features/accounts';

export interface AccountsRouteViewProps {
  search: AccountsSearchParams;
}

export function AccountsRouteView({ search }: AccountsRouteViewProps) {
  const navigate = useNavigate();
  const clearSearchParams = useCallback(() => {
    void navigate({ to: '/accounts', search: {}, replace: true });
  }, [navigate]);

  return (
    <AccountsView search={search} clearSearchParams={clearSearchParams} />
  );
}
