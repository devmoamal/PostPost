import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuthConfigDto,
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  UserDto,
} from '@postpost/shared';
import { ApiClientError, api } from '@/lib/api';
import { queryKeys } from '@/lib/queryClient';

export function fetchAuthConfig(signal?: AbortSignal): Promise<AuthConfigDto> {
  return api.get<AuthConfigDto>('/api/v1/auth/config', signal);
}

export async function fetchMeOrNull(signal?: AbortSignal): Promise<UserDto | null> {
  try {
    const data = await api.get<{ user: UserDto }>('/api/v1/auth/me', signal);
    return data.user;
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export function authConfigQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.auth.config(),
    queryFn: ({ signal }) => fetchAuthConfig(signal),
    staleTime: 60_000,
  });
}

export function authMeQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.auth.me(),
    queryFn: ({ signal }) => fetchMeOrNull(signal),
    staleTime: 60_000,
  });
}

export function useAuthConfigQuery() {
  return useQuery(authConfigQueryOptions());
}

export function useMeQuery() {
  return useQuery(authMeQueryOptions());
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) =>
      api.post<{ user: UserDto }>('/api/v1/auth/login', input),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.auth.me(), data.user);
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.config() });
    },
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterInput) =>
      api.post<{ user: UserDto }>('/api/v1/auth/register', input),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.auth.me(), data.user);
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.config() });
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ loggedOut?: boolean }>('/api/v1/auth/logout'),
    onSuccess: () => {
      queryClient.setQueryData(queryKeys.auth.me(), null);
      queryClient.clear();
    },
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: (input: ChangePasswordInput) =>
      api.post<{ changed?: boolean }>('/api/v1/auth/change-password', input),
  });
}
