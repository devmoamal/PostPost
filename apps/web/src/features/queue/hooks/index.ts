import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useSocialAccountsQuery } from '@/features/accounts';
import { ApiClientError } from '@/lib/api';
import { formatLocalDateHeading, getLocalDayKey } from '@/lib/utils';
import {
  useCancelQueuePostMutation,
  useDeleteQueuePostMutation,
  usePostsQuery,
  useRetryQueuePostMutation,
} from '../api';
import type { QueueSearchParams } from '../schemas';
import type { PostDto } from '../types';

export interface GroupedPosts {
  dayKey: string;
  heading: string;
  posts: PostDto[];
}

export function getPostReferenceTimestamp(post: PostDto): string {
  if (post.status === 'scheduled' && post.scheduledAt) return post.scheduledAt;
  if (post.status === 'published' && post.publishedAt) return post.publishedAt;
  return post.createdAt;
}

export function useQueueView(
  search: QueueSearchParams,
  onUpdateSearch: (next: Partial<QueueSearchParams>) => void,
) {
  const accountsQuery = useSocialAccountsQuery();
  const postsQuery = usePostsQuery({
    status: search.status,
    socialAccountId: search.accountId,
    page: search.page,
    limit: 20,
  });
  const cancelMutation = useCancelQueuePostMutation();
  const retryMutation = useRetryQueuePostMutation();
  const deleteMutation = useDeleteQueuePostMutation();

  const [postToDelete, setPostToDelete] = useState<PostDto | null>(null);

  const groupedPosts = useMemo<GroupedPosts[]>(() => {
    const items = postsQuery.data?.items ?? [];
    const groups: GroupedPosts[] = [];
    const byKey = new Map<string, GroupedPosts>();

    for (const post of items) {
      const refIso = getPostReferenceTimestamp(post);
      const dayKey = getLocalDayKey(refIso);
      let group = byKey.get(dayKey);
      if (!group) {
        group = {
          dayKey,
          heading: formatLocalDateHeading(refIso),
          posts: [],
        };
        byKey.set(dayKey, group);
        groups.push(group);
      }
      group.posts.push(post);
    }
    return groups;
  }, [postsQuery.data?.items]);

  const handleCancelScheduled = async (postId: string) => {
    try {
      await cancelMutation.mutateAsync(postId);
      toast.success('Post moved to Drafts');
    } catch (error) {
      toast.error(
        error instanceof ApiClientError ? error.message : 'Unable to cancel post',
      );
    }
  };

  const handleRetryFailed = async (postId: string) => {
    try {
      await retryMutation.mutateAsync(postId);
      toast.success('Retry started');
    } catch (error) {
      toast.error(
        error instanceof ApiClientError ? error.message : 'Unable to retry post',
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!postToDelete) return;
    const hasRemoteTweets = postToDelete.items.some(
      (item) => item.externalPostId !== null,
    );
    const deleteRemote =
      hasRemoteTweets &&
      (postToDelete.status === 'published' || postToDelete.status === 'failed');

    try {
      await deleteMutation.mutateAsync({
        postId: postToDelete.id,
        deleteRemote,
      });
      toast.success(
        deleteRemote ? 'Post deleted from X and PostPost' : 'Post deleted',
      );
      setPostToDelete(null);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError ? error.message : 'Unable to delete post',
      );
    }
  };

  return {
    search,
    onUpdateSearch,
    accountsQuery,
    postsQuery,
    groupedPosts,
    postToDelete,
    setPostToDelete,
    isMutating:
      cancelMutation.isPending ||
      retryMutation.isPending ||
      deleteMutation.isPending,
    isDeleting: deleteMutation.isPending,
    handleCancelScheduled,
    handleRetryFailed,
    handleConfirmDelete,
  };
}
