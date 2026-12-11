import { QueryClient } from '@tanstack/react-query';
import type { PostStatus } from '@postpost/shared';
import { ApiClientError } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry(failureCount, error) {
        if (error instanceof ApiClientError && error.status >= 400 && error.status < 500) {
          return false;
        }
        return failureCount < 1;
      },
    },
    mutations: {
      retry: false,
    },
  },
});

export interface PostsQueryFilters {
  status?: PostStatus;
  socialAccountId?: string;
  page?: number;
  limit?: number;
}

export const queryKeys = {
  auth: {
    all: ['auth'] as const,
    config: () => ['auth', 'config'] as const,
    me: () => ['auth', 'me'] as const,
  },
  socialAccounts: {
    all: ['social-accounts'] as const,
    list: () => ['social-accounts', 'list'] as const,
  },
  posts: {
    all: ['posts'] as const,
    list: (filters: PostsQueryFilters) => ['posts', 'list', filters] as const,
    detail: (id: string) => ['posts', 'detail', id] as const,
  },
  apiKeys: {
    all: ['api-keys'] as const,
    list: () => ['api-keys', 'list'] as const,
  },
};
