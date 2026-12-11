import { Plus } from 'lucide-react';
import { LoadingSkeleton } from '@/components/feedback';
import { Button } from '@/components/ui';
import { useMcpKeysPage } from '../hooks';
import { ActiveKeysTable } from './ActiveKeysTable';
import { CreateApiKeyDialog } from './CreateApiKeyDialog';
import { McpConfigCard } from './McpConfigCard';
import { RevokeApiKeyDialog } from './RevokeApiKeyDialog';

export function McpKeysView() {
  const m = useMcpKeysPage();
  const keys = m.apiKeysQuery.data ?? [];

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-7">
      <section className="flex flex-col gap-3">
        <div className="text-[12px] font-medium text-[var(--ink-secondary)]">
          Streamable HTTP endpoint
        </div>
        <McpConfigCard
          isLoading={m.authConfigQuery.isLoading}
          mcpPublicUrl={m.mcpPublicUrl}
          configSnippet={m.configSnippet}
          onCopyUrl={() => void m.copyText(m.mcpPublicUrl, 'Endpoint URL')}
          onCopyConfig={() => void m.copyText(m.configSnippet, 'Client config')}
        />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--ink-primary)]">
            <span>API keys</span>
            <span className="text-[12px] font-normal tabular-nums text-[var(--ink-muted)]">
              {keys.length}
            </span>
          </div>
          <button
            type="button"
            onClick={m.openCreateDialog}
            className="inline-flex h-[30px] items-center gap-1.5 rounded-[6px] bg-[var(--btn-primary-bg)] px-3 text-[12px] font-medium text-[var(--btn-primary-ink)] transition-colors hover:bg-[var(--btn-primary-hover)]"
          >
            <Plus aria-hidden="true" strokeWidth={2} className="h-3.5 w-3.5" />
            <span>Create key</span>
          </button>
        </div>

        {m.apiKeysQuery.isLoading ? (
          <LoadingSkeleton rows={2} />
        ) : m.apiKeysQuery.isError ? (
          <div className="flex items-center justify-between rounded-[12px] border border-[var(--status-err)]/30 bg-[var(--status-err-soft)] px-4 py-3 text-[13px] text-[var(--status-err)]">
            <span>Unable to load API keys.</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void m.apiKeysQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : keys.length === 0 ? (
          <div className="flex items-center justify-between gap-4 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-5 text-[13px] text-[var(--ink-secondary)]">
            <span>No API keys yet. Create one to connect your AI assistant via MCP.</span>
            <button
              type="button"
              onClick={m.openCreateDialog}
              className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-frame)] px-3 py-1.5 text-[12px] font-medium text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
            >
              Create key
            </button>
          </div>
        ) : (
          <ActiveKeysTable keys={keys} onRevoke={m.setKeyToRevoke} />
        )}
      </section>

      <CreateApiKeyDialog
        open={m.createOpen}
        name={m.name}
        scopes={m.scopes}
        revealedSecret={m.revealedSecret}
        formError={m.formError}
        isCreating={m.isCreating}
        onChangeName={m.setName}
        onToggleScope={m.toggleScope}
        onCopySecret={(secret) => void m.copyText(secret, 'API key')}
        onClose={m.closeCreateDialog}
        onSubmit={(e) => void m.handleCreateSubmit(e)}
      />

      <RevokeApiKeyDialog
        apiKey={m.keyToRevoke}
        isRevoking={m.isRevoking}
        onClose={() => m.setKeyToRevoke(null)}
        onConfirm={() => void m.handleConfirmRevoke()}
      />
    </div>
  );
}
