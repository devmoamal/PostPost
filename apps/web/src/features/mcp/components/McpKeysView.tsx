import { Plus } from 'lucide-react';
import { EmptyState, LoadingSkeleton } from '@/components/feedback';
import { Button } from '@/components/ui';
import { useMcpKeysPage } from '../hooks';
import { ActiveKeysTable } from './ActiveKeysTable';
import { CreateApiKeyDialog } from './CreateApiKeyDialog';
import { McpConfigCard } from './McpConfigCard';
import { RevokeApiKeyDialog } from './RevokeApiKeyDialog';

const MCP_TOOLS = [
  'list_connected_accounts',
  'publish_post',
  'schedule_post',
  'list_posts',
  'cancel_scheduled_post',
  'delete_published_post',
] as const;

export function McpKeysView() {
  const m = useMcpKeysPage();
  const keys = m.apiKeysQuery.data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold leading-[28px] tracking-[-0.02em] text-[var(--text-primary)]">
            Remote MCP & API Keys
          </h1>
          <p className="text-[13px] leading-[18px] text-[var(--text-secondary)]">
            Connect AI assistants over Streamable HTTP using scoped API keys.
          </p>
        </div>
        <Button variant="primary" onClick={m.openCreateDialog}>
          <Plus aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
          Create API Key
        </Button>
      </div>

      <McpConfigCard
        isLoading={m.authConfigQuery.isLoading}
        mcpPublicUrl={m.mcpPublicUrl}
        configSnippet={m.configSnippet}
        onCopyUrl={() => void m.copyText(m.mcpPublicUrl, 'Endpoint URL')}
        onCopyConfig={() => void m.copyText(m.configSnippet, 'Client config')}
      />

      <section className="flex flex-col gap-3">
        <h2 className="text-[15px] font-semibold leading-[22px] tracking-[-0.01em] text-[var(--text-primary)]">
          Active Keys
        </h2>
        {m.apiKeysQuery.isLoading ? (
          <LoadingSkeleton rows={2} />
        ) : m.apiKeysQuery.isError ? (
          <div className="flex items-center justify-between rounded-[12px] border border-[var(--status-failed)]/30 bg-[var(--status-failed-soft)] px-4 py-3 text-[14px] text-[var(--status-failed)]">
            <span>Unable to load API keys.</span>
            <Button variant="secondary" size="sm" onClick={() => void m.apiKeysQuery.refetch()}>
              Retry
            </Button>
          </div>
        ) : keys.length === 0 ? (
          <EmptyState message="No API keys yet. Create one to connect your AI assistant via MCP." />
        ) : (
          <ActiveKeysTable keys={keys} onRevoke={m.setKeyToRevoke} />
        )}
      </section>

      <section className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <h2 className="text-[15px] font-semibold leading-[22px] tracking-[-0.01em] text-[var(--text-primary)]">
          Available MCP Tools (6)
        </h2>
        <p className="font-mono-tabular mt-2 text-[12px] leading-[20px] text-[var(--text-secondary)]">
          {MCP_TOOLS.join(' · ')}
        </p>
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
