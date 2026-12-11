import { getWeightedTweetLength } from '@postpost/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useSocialAccountsQuery } from '@/features/accounts';
import { ApiClientError } from '@/lib/api';
import {
  generateClientId,
  localDateTimeInputToIso,
  toLocalDateTimeInputValue,
} from '@/lib/utils';
import { useUiStore } from '@/stores/ui.store';
import {
  useCancelScheduledPostMutation,
  useCreatePostMutation,
  usePostDetailQuery,
  usePublishPostMutation,
  useUpdatePostMutation,
} from '../api';
import type { ComposerThreadItem, MobilePane } from '../types';

const MAX_THREAD_ITEMS = 25;

function makeItem(content = '', externalPostId: string | null = null): ComposerThreadItem {
  return {
    localId: generateClientId(),
    content,
    externalPostId,
  };
}

export function useComposer(
  editPostId: string | undefined,
  onClearEdit: () => void,
  onNavigateToQueue: (status: 'draft' | 'scheduled' | 'published') => void,
  initialSchedule?: string,
) {
  const accountsQuery = useSocialAccountsQuery();
  const editQuery = usePostDetailQuery(editPostId);
  const createMutation = useCreatePostMutation();
  const updateMutation = useUpdatePostMutation();
  const publishMutation = usePublishPostMutation();
  const cancelMutation = useCancelScheduledPostMutation();

  const storeAccountId = useUiStore((s) => s.activeAccountId);
  const setStoreAccountId = useUiStore((s) => s.setActiveAccountId);
  const toggleZenMode = useUiStore((s) => s.toggleZenMode);

  const [items, setItems] = useState<ComposerThreadItem[]>(() => [makeItem()]);
  const [selectedAccountId, setSelectedAccountIdState] = useState<string>(
    () => storeAccountId ?? '',
  );
  const [scheduledAtInput, setScheduledAtInput] = useState<string>(
    () => initialSchedule ?? '',
  );
  const [mobilePane, setMobilePane] = useState<MobilePane>('write');
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [focusTargetId, setFocusTargetId] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const hydratedPostIdRef = useRef<string | null>(null);

  const accounts = accountsQuery.data ?? [];
  const activeAccounts = useMemo(
    () => accounts.filter((acc) => acc.status === 'active'),
    [accounts],
  );

  const setSelectedAccountId = useCallback(
    (id: string) => {
      setSelectedAccountIdState(id);
      if (id) setStoreAccountId(id);
    },
    [setStoreAccountId],
  );

  // Sync with header AccountSwitcher selection when not locked to a partial edit
  useEffect(() => {
    if (!editPostId && storeAccountId && storeAccountId !== selectedAccountId) {
      setSelectedAccountIdState(storeAccountId);
    }
  }, [editPostId, storeAccountId, selectedAccountId]);

  // Default to first active account for new posts
  useEffect(() => {
    if (!editPostId && !selectedAccountId && activeAccounts[0]) {
      setSelectedAccountId(activeAccounts[0].id);
    }
  }, [editPostId, selectedAccountId, activeAccounts, setSelectedAccountId]);

  // Apply calendar prefill schedule when navigated with ?schedule=
  useEffect(() => {
    if (!editPostId && initialSchedule) {
      setScheduledAtInput(initialSchedule);
    }
  }, [editPostId, initialSchedule]);

  // Hydrate form when ?edit=<postId> loads
  useEffect(() => {
    const post = editQuery.data;
    if (!post || hydratedPostIdRef.current === post.id) return;
    hydratedPostIdRef.current = post.id;
    const sorted = [...post.items].sort((a, b) => a.position - b.position);
    setItems(
      sorted.length > 0
        ? sorted.map((item) => makeItem(item.content, item.externalPostId))
        : [makeItem()],
    );
    setSelectedAccountIdState(post.socialAccountId ?? '');
    if (post.socialAccountId) setStoreAccountId(post.socialAccountId);
    setScheduledAtInput(toLocalDateTimeInputValue(post.scheduledAt));
    setActiveIndex(0);
  }, [editQuery.data, setStoreAccountId]);

  // Reset hydration tracking when leaving edit mode
  useEffect(() => {
    if (!editPostId) {
      hydratedPostIdRef.current = null;
    }
  }, [editPostId]);

  const editingPost = editPostId ? editQuery.data : undefined;
  const isScheduledEdit = editingPost?.status === 'scheduled';

  const lockedCount = useMemo(() => {
    let count = 0;
    for (const item of items) {
      if (item.externalPostId !== null) count += 1;
      else break;
    }
    return count;
  }, [items]);

  const itemMetrics = useMemo(
    () => items.map((item) => getWeightedTweetLength(item.content)),
    [items],
  );

  const hasInvalidItems = itemMetrics.some((metric) => !metric.isValid);
  const hasSelectedActiveAccount = activeAccounts.some(
    (acc) => acc.id === selectedAccountId,
  );
  const selectedAccount = useMemo(
    () => accounts.find((acc) => acc.id === selectedAccountId) ?? null,
    [accounts, selectedAccountId],
  );

  const isBusy =
    createMutation.isPending ||
    updateMutation.isPending ||
    publishMutation.isPending ||
    cancelMutation.isPending;

  const updateItemContent = useCallback((localId: string, content: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.localId === localId && item.externalPostId === null
          ? { ...item, content }
          : item,
      ),
    );
  }, []);

  const addItemAfter = useCallback((afterIndex?: number) => {
    setItems((prev) => {
      if (prev.length >= MAX_THREAD_ITEMS) {
        toast.error(`Threads are limited to ${MAX_THREAD_ITEMS} items`);
        return prev;
      }
      const nextItem = makeItem();
      setFocusTargetId(nextItem.localId);
      if (afterIndex === undefined || afterIndex < 0 || afterIndex >= prev.length) {
        setActiveIndex(prev.length);
        return [...prev, nextItem];
      }
      const copy = [...prev];
      copy.splice(afterIndex + 1, 0, nextItem);
      setActiveIndex(afterIndex + 1);
      return copy;
    });
  }, []);

  const moveItem = useCallback(
    (index: number, direction: -1 | 1) => {
      const targetIndex = index + direction;
      if (
        index < lockedCount ||
        targetIndex < lockedCount ||
        targetIndex >= items.length
      ) {
        return;
      }
      setItems((prev) => {
        const copy = [...prev];
        const current = copy[index];
        const target = copy[targetIndex];
        if (!current || !target) return prev;
        copy[index] = target;
        copy[targetIndex] = current;
        return copy;
      });
      setActiveIndex(targetIndex);
    },
    [items.length, lockedCount],
  );

  const removeItem = useCallback(
    (index: number) => {
      if (items.length <= 1 || index < lockedCount) return;
      setItems((prev) => prev.filter((_, idx) => idx !== index));
      setActiveIndex((prev) => Math.max(0, Math.min(prev, items.length - 2)));
    },
    [items.length, lockedCount],
  );

  const resetComposer = useCallback(() => {
    setItems([makeItem()]);
    setScheduledAtInput('');
    setActiveIndex(0);
    hydratedPostIdRef.current = null;
    if (editPostId) {
      onClearEdit();
    }
  }, [editPostId, onClearEdit]);

  const buildPayloadItems = useCallback(() => {
    return items.map((item) => item.content);
  }, [items]);

  const handleSaveDraft = useCallback(async () => {
    if (hasInvalidItems) {
      toast.error('Each post item must be 1–280 weighted characters');
      return;
    }
    try {
      if (editingPost) {
        await updateMutation.mutateAsync({
          id: editingPost.id,
          input: {
            socialAccountId: selectedAccountId || null,
            items: buildPayloadItems(),
            status: 'draft',
            scheduledAt: null,
          },
        });
        toast.success('Draft updated');
      } else {
        await createMutation.mutateAsync({
          socialAccountId: selectedAccountId || null,
          items: buildPayloadItems(),
        });
        toast.success('Draft saved');
      }
      resetComposer();
      onNavigateToQueue('draft');
    } catch (error) {
      toast.error(
        error instanceof ApiClientError ? error.message : 'Unable to save draft',
      );
    }
  }, [
    buildPayloadItems,
    createMutation,
    editingPost,
    hasInvalidItems,
    onNavigateToQueue,
    resetComposer,
    selectedAccountId,
    updateMutation,
  ]);

  const handleSchedule = useCallback(async () => {
    if (!hasSelectedActiveAccount) {
      toast.error('Select an active X account to schedule');
      return;
    }
    if (hasInvalidItems) {
      toast.error('Each post item must be 1–280 weighted characters');
      return;
    }
    if (!scheduledAtInput) {
      toast.error('Pick a date and time to schedule');
      return;
    }
    let scheduledIso: string;
    try {
      scheduledIso = localDateTimeInputToIso(scheduledAtInput);
    } catch {
      toast.error('Invalid schedule date');
      return;
    }

    try {
      if (editingPost) {
        await updateMutation.mutateAsync({
          id: editingPost.id,
          input: {
            socialAccountId: selectedAccountId,
            items: buildPayloadItems(),
            status: 'scheduled',
            scheduledAt: scheduledIso,
          },
        });
        toast.success(isScheduledEdit ? 'Schedule updated' : 'Post scheduled');
      } else {
        await createMutation.mutateAsync({
          socialAccountId: selectedAccountId,
          items: buildPayloadItems(),
          scheduledAt: scheduledIso,
        });
        toast.success('Post scheduled');
      }
      resetComposer();
      onNavigateToQueue('scheduled');
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to schedule post',
      );
    }
  }, [
    buildPayloadItems,
    createMutation,
    editingPost,
    hasInvalidItems,
    hasSelectedActiveAccount,
    isScheduledEdit,
    onNavigateToQueue,
    resetComposer,
    scheduledAtInput,
    selectedAccountId,
    updateMutation,
  ]);

  const handleUnschedule = useCallback(async () => {
    if (!editingPost) return;
    try {
      await cancelMutation.mutateAsync(editingPost.id);
      toast.success('Moved back to Drafts');
      resetComposer();
      onNavigateToQueue('draft');
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to unschedule post',
      );
    }
  }, [cancelMutation, editingPost, onNavigateToQueue, resetComposer]);

  const executePublishNow = useCallback(async () => {
    if (!hasSelectedActiveAccount) {
      toast.error('Select an active X account to publish');
      return;
    }
    if (hasInvalidItems) {
      toast.error('Each post item must be 1–280 weighted characters');
      return;
    }
    setConfirmPublishOpen(false);
    try {
      if (editingPost) {
        await updateMutation.mutateAsync({
          id: editingPost.id,
          input: {
            socialAccountId: selectedAccountId,
            items: buildPayloadItems(),
          },
        });
        await publishMutation.mutateAsync(editingPost.id);
      } else {
        await createMutation.mutateAsync({
          socialAccountId: selectedAccountId,
          items: buildPayloadItems(),
          publishNow: true,
        });
      }
      toast.success(
        items.length > 1 ? 'Thread publishing started' : 'Post published to X',
      );
      resetComposer();
      onNavigateToQueue('published');
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to publish post',
      );
    }
  }, [
    buildPayloadItems,
    createMutation,
    editingPost,
    hasInvalidItems,
    hasSelectedActiveAccount,
    items.length,
    onNavigateToQueue,
    publishMutation,
    resetComposer,
    selectedAccountId,
    updateMutation,
  ]);

  const requestPublishNow = useCallback(() => {
    if (!hasSelectedActiveAccount || hasInvalidItems || isBusy) {
      if (!hasSelectedActiveAccount) {
        toast.error('Select an active X account to publish');
      } else if (hasInvalidItems) {
        toast.error('Each post item must be 1–280 weighted characters');
      }
      return;
    }
    if (items.length > 1) {
      setConfirmPublishOpen(true);
      return;
    }
    void executePublishNow();
  }, [
    executePublishNow,
    hasInvalidItems,
    hasSelectedActiveAccount,
    isBusy,
    items.length,
  ]);

  // Global keyboard shortcuts on Composer
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;

      const key = event.key.toLowerCase();
      if (!event.shiftKey && key === 's') {
        event.preventDefault();
        if (isScheduledEdit || scheduledAtInput) {
          void handleSchedule();
        } else {
          void handleSaveDraft();
        }
      } else if (event.shiftKey && key === 'p') {
        event.preventDefault();
        requestPublishNow();
      } else if (event.shiftKey && key === 'f') {
        event.preventDefault();
        toggleZenMode();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleSaveDraft,
    handleSchedule,
    isScheduledEdit,
    requestPublishNow,
    scheduledAtInput,
    toggleZenMode,
  ]);

  return {
    accountsQuery,
    editQuery,
    editingPost,
    isScheduledEdit,
    accounts,
    activeAccounts,
    selectedAccount,
    selectedAccountId,
    setSelectedAccountId,
    items,
    itemMetrics,
    activeIndex,
    setActiveIndex,
    lockedCount,
    hasInvalidItems,
    hasSelectedActiveAccount,
    scheduledAtInput,
    setScheduledAtInput,
    mobilePane,
    setMobilePane,
    confirmPublishOpen,
    setConfirmPublishOpen,
    focusTargetId,
    clearFocusTarget: () => setFocusTargetId(null),
    isBusy,
    updateItemContent,
    addItemAfter,
    moveItem,
    removeItem,
    resetComposer,
    handleSaveDraft,
    handleSchedule,
    handleUnschedule,
    requestPublishNow,
    executePublishNow,
  };
}
