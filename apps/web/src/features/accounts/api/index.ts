import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ConnectUrlDto, SocialAccountDto } from '@postpost/shared';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryClient';

export function fetchSocialAccounts(signal?: AbortSignal): Promise<SocialAccountDto[]> {
  return api
    .get<{ items: SocialAccountDto[] }>('/api/v1/social-accounts', signal)
    .then((data) => data.items);
}

export function socialAccountsQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.socialAccounts.list(),
    queryFn: ({ signal }) => fetchSocialAccounts(signal),
  });
}

export function useSocialAccountsQuery() {
  return useQuery(socialAccountsQueryOptions());
}

export function useConnectXMutation() {
  return useMutation({
    mutationFn: () =>
      api.post<ConnectUrlDto>('/api/v1/social-accounts/x/connect'),
  });
}

export function useDisconnectAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) =>
      api.delete<{ disconnected?: boolean }>(`/api/v1/social-accounts/${accountId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.socialAccounts.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.posts.all });
    },
  });
}
