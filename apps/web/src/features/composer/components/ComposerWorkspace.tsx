import { Link } from '@tanstack/react-router';
import { LoadingSkeleton } from '@/components/feedback';
import { Button } from '@/components/ui';
import { useUiStore } from '@/stores/ui.store';
import { useComposer } from '../hooks';
import { ComposerFooter } from './ComposerFooter';
import { ComposerTopBar } from './ComposerTopBar';
import { LiveXPreview } from './LiveXPreview';
import { PublishConfirmDialog } from './PublishConfirmDialog';
import { ThreadEditor } from './ThreadEditor';

export interface ComposerWorkspaceProps {
  editPostId?: string;
  onClearEdit: () => void;
  onNavigateToQueue: (status: 'draft' | 'scheduled' | 'published') => void;
}

export function ComposerWorkspace({
  editPostId,
  onClearEdit,
  onNavigateToQueue,
}: ComposerWorkspaceProps) {
  const zenMode = useUiStore((s) => s.zenMode);
  const toggleZenMode = useUiStore((s) => s.toggleZenMode);
  const c = useComposer(editPostId, onClearEdit, onNavigateToQueue);

  if (editPostId && c.editQuery.isLoading) {
    return <LoadingSkeleton rows={4} />;
  }

  if (editPostId && c.editQuery.isError) {
    return (
      <div className="flex items-center justify-between rounded-[12px] border border-[var(--status-failed)]/30 bg-[var(--status-failed-soft)] px-4 py-3 text-[14px] text-[var(--status-failed)]">
        <span>Unable to load post for editing.</span>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void c.editQuery.refetch()}>
            Retry
          </Button>
          <Button variant="ghost" size="sm" onClick={onClearEdit}>
            New Post
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {c.accountsQuery.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--status-failed)]/30 bg-[var(--status-failed-soft)] px-4 py-3 text-[13px] text-[var(--status-failed)]">
          <span>Unable to load connected accounts. You can still write drafts.</span>
          <Button variant="secondary" size="sm" onClick={() => void c.accountsQuery.refetch()}>
            Retry
          </Button>
        </div>
      ) : !c.accountsQuery.isLoading && c.activeAccounts.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-[13px] text-[var(--text-secondary)]">
          <span>Connect an X account to publish or schedule. You can still save drafts.</span>
          <Link to="/accounts" className="font-medium text-[var(--text-primary)] underline underline-offset-4">
            Connect account
          </Link>
        </div>
      ) : null}

      <ComposerTopBar
        accounts={c.accounts}
        selectedAccountId={c.selectedAccountId}
        accountLocked={c.lockedCount > 0}
        isEditing={Boolean(editPostId)}
        mobilePane={c.mobilePane}
        zenMode={zenMode}
        onChangeAccount={c.setSelectedAccountId}
        onDiscardEdit={onClearEdit}
        onChangeMobilePane={c.setMobilePane}
        onToggleZen={toggleZenMode}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[58fr_42fr]">
        <section className={c.mobilePane === 'preview' ? 'hidden lg:block' : 'block'}>
          <ThreadEditor
            items={c.items}
            metrics={c.itemMetrics}
            lockedCount={c.lockedCount}
            focusTargetId={c.focusTargetId}
            onClearFocusTarget={c.clearFocusTarget}
            onUpdateItem={c.updateItemContent}
            onAddAfter={c.addItemAfter}
            onMoveItem={c.moveItem}
            onRemoveItem={c.removeItem}
          />
        </section>
        <aside className={c.mobilePane === 'write' ? 'hidden lg:block' : 'block'}>
          <LiveXPreview items={c.items} account={c.selectedAccount} />
        </aside>
      </div>

      <ComposerFooter
        isScheduledEdit={c.isScheduledEdit}
        isBusy={c.isBusy}
        hasInvalidItems={c.hasInvalidItems}
        hasSelectedActiveAccount={c.hasSelectedActiveAccount}
        scheduledAtInput={c.scheduledAtInput}
        onChangeScheduledAt={c.setScheduledAtInput}
        onSaveDraft={() => void c.handleSaveDraft()}
        onSchedule={() => void c.handleSchedule()}
        onUnschedule={() => void c.handleUnschedule()}
        onPublishNow={c.requestPublishNow}
      />

      <PublishConfirmDialog
        open={c.confirmPublishOpen}
        itemCount={c.items.length}
        username={c.selectedAccount?.username ?? null}
        isBusy={c.isBusy}
        onClose={() => c.setConfirmPublishOpen(false)}
        onConfirm={() => void c.executePublishNow()}
      />
    </div>
  );
}
