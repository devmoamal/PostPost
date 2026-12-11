import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PaginatedPostsDto, PostDto, PostStatus } from '@postpost/shared';
import { api } from '@/lib/api';
import { queryKeys, type PostsQueryFilters } from '@/lib/queryClient';

export function fetchPosts(
  filters: PostsQueryFilters,
  signal?: AbortSignal,
): Promise<PaginatedPostsDto> {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.socialAccountId) params.set('socialAccountId', filters.socialAccountId);
  params.set('page', String(filters.page ?? 1));
  params.set('limit', String(filters.limit ?? 20));
  return api.get<PaginatedPostsDto>(`/api/v1/posts?${params.toString()}`, signal);
}

export function postsQueryOptions(filters: PostsQueryFilters) {
  return queryOptions({
    queryKey: queryKeys.posts.list(filters),
    queryFn: ({ signal }) => fetchPosts(filters, signal),
  });
}

export function usePostsQuery(filters: PostsQueryFilters) {
  return useQuery(postsQueryOptions(filters));
}

export function useCancelQueuePostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) =>
      api.post<{ post: PostDto }>(`/api/v1/posts/${postId}/cancel`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.posts.all });
    },
  });
}

export function useRetryQueuePostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) =>
      api.post<{ post: PostDto }>(`/api/v1/posts/${postId}/publish`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.posts.all });
    },
  });
}

export function useDeleteQueuePostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      postId,
      deleteRemote,
    }: {
      postId: string;
      deleteRemote: boolean;
    }) =>
      api.delete<{ deleted?: boolean }>(
        `/api/v1/posts/${postId}?deleteRemote=${deleteRemote ? 'true' : 'false'}`,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.posts.all });
    },
  });
}

export type QueueTabStatus = Extract<
  PostStatus,
  'scheduled' | 'draft' | 'published' | 'failed'
>;
