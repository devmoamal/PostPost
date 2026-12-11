import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useSocialAccountsQuery } from '@/features/accounts';
import { ApiClientError } from '@/lib/api';
import {
  useCancelQueuePostMutation,
  useDeleteQueuePostMutation,
  usePostsQuery,
  useRetryQueuePostMutation,
} from '../api';
import type { QueueSearchParams } from '../schemas';
import type { PostDto } from '../types';

export type QueueViewMode = 'list' | 'calendar';

export function getPostReferenceTimestamp(post: PostDto): string {
  if (post.status === 'scheduled' && post.scheduledAt) return post.scheduledAt;
  if (post.status === 'published' && post.publishedAt) return post.publishedAt;
  return post.createdAt;
}

export function formatShortQueueDate(post: PostDto): string {
  const iso = getPostReferenceTimestamp(post);
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  const diffDays = Math.round(
    (startOfTarget.getTime() - startOfToday.getTime()) / 86_400_000,
  );

  const timeStr = date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  if (post.status === 'draft') {
    if (diffDays === 0) return `Today, ${timeStr}`;
    if (diffDays === -1) return 'Yesterday';
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  if (diffDays === 0) return `Today, ${timeStr}`;
  if (diffDays === 1) return `Tomorrow, ${timeStr}`;
  if (diffDays === -1) return `Yesterday, ${timeStr}`;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${timeStr}`;
}

export function formatShortQueueTime(post: PostDto): string {
  const iso = getPostReferenceTimestamp(post);
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function useQueueView(
  search: QueueSearchParams,
  onUpdateSearch: (next: Partial<QueueSearchParams>) => void,
) {
  const accountsQuery = useSocialAccountsQuery();
  const postsQuery = usePostsQuery({
    status: search.status === 'all' ? undefined : search.status,
    socialAccountId: search.accountId,
    page: search.page,
    limit: 50,
  });
  const cancelMutation = useCancelQueuePostMutation();
  const retryMutation = useRetryQueuePostMutation();
  const deleteMutation = useDeleteQueuePostMutation();

  const [queueMode, setQueueMode] = useState<QueueViewMode>('list');
  const [inspectorPostId, setInspectorPostId] = useState<string | null>(null);
  const [postToDelete, setPostToDelete] = useState<PostDto | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);

  const posts = postsQuery.data?.items ?? [];

  const inspectorPost = useMemo(
    () => posts.find((p) => p.id === inspectorPostId) ?? null,
    [posts, inspectorPostId],
  );

  // Close drawer with Escape, toggle List/Calendar with V
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (event.key === 'Escape' && inspectorPostId) {
        setInspectorPostId(null);
      } else if (
        (event.key === 'v' || event.key === 'V') &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        setQueueMode((prev) => (prev === 'list' ? 'calendar' : 'list'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectorPostId]);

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
      if (inspectorPostId === postToDelete.id) {
        setInspectorPostId(null);
      }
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
    posts,
    queueMode,
    setQueueMode,
    inspectorPostId,
    setInspectorPostId,
    inspectorPost,
    weekOffset,
    setWeekOffset,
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
