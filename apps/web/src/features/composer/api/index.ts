import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreatePostInput, PostDto, UpdatePostInput } from '@postpost/shared';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryClient';

export function fetchPostById(postId: string, signal?: AbortSignal): Promise<PostDto> {
  return api
    .get<{ post: PostDto }>(`/api/v1/posts/${postId}`, signal)
    .then((data) => data.post);
}

export function postDetailQueryOptions(postId: string) {
  return queryOptions({
    queryKey: queryKeys.posts.detail(postId),
    queryFn: ({ signal }) => fetchPostById(postId, signal),
  });
}

export function usePostDetailQuery(postId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.posts.detail(postId ?? ''),
    queryFn: ({ signal }) => fetchPostById(postId ?? '', signal),
    enabled: Boolean(postId),
  });
}

export function useCreatePostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePostInput) =>
      api.post<{ post: PostDto }>('/api/v1/posts', input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.posts.all });
    },
  });
}

export function useUpdatePostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdatePostInput }) =>
      api.patch<{ post: PostDto }>(`/api/v1/posts/${id}`, input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.posts.all });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.posts.detail(variables.id),
      });
    },
  });
}

export function usePublishPostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) =>
      api.post<{ post: PostDto }>(`/api/v1/posts/${postId}/publish`),
    onSuccess: (_data, postId) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.posts.all });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.posts.detail(postId),
      });
    },
  });
}

export function useCancelScheduledPostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) =>
      api.post<{ post: PostDto }>(`/api/v1/posts/${postId}/cancel`),
    onSuccess: (_data, postId) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.posts.all });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.posts.detail(postId),
      });
    },
  });
}
