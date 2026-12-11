import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ApiKeyDto,
  CreateApiKeyInput,
  CreateApiKeyResponseDto,
} from '@postpost/shared';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryClient';

export function fetchApiKeys(signal?: AbortSignal): Promise<ApiKeyDto[]> {
  return api
    .get<{ items: ApiKeyDto[] }>('/api/v1/api-keys', signal)
    .then((data) => data.items);
}

export function apiKeysQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.apiKeys.list(),
    queryFn: ({ signal }) => fetchApiKeys(signal),
  });
}

export function useApiKeysQuery() {
  return useQuery(apiKeysQueryOptions());
}

export function useCreateApiKeyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateApiKeyInput) =>
      api.post<CreateApiKeyResponseDto>('/api/v1/api-keys', input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.apiKeys.all });
    },
  });
}

export function useRevokeApiKeyMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (keyId: string) =>
      api.delete<{ revoked?: boolean }>(`/api/v1/api-keys/${keyId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.apiKeys.all });
    },
  });
}
