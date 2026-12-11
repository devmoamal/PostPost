import { API_KEY_SCOPES, type ApiKeyScope } from '@postpost/shared';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useAuthConfigQuery } from '@/features/auth';
import { ApiClientError } from '@/lib/api';
import { copyToClipboard } from '@/lib/utils';
import {
  useApiKeysQuery,
  useCreateApiKeyMutation,
  useRevokeApiKeyMutation,
} from '../api';
import { createApiKeySchema } from '../schemas';
import type { ApiKeyDto } from '../types';

export function buildMcpConfigSnippet(mcpUrl: string): string {
  return JSON.stringify(
    {
      mcpServers: {
        postpost: {
          url: mcpUrl,
          headers: {
            'X-API-Key': 'YOUR_API_KEY',
          },
        },
      },
    },
    null,
    2,
  );
}

export function useMcpKeysPage() {
  const authConfigQuery = useAuthConfigQuery();
  const apiKeysQuery = useApiKeysQuery();
  const createMutation = useCreateApiKeyMutation();
  const revokeMutation = useRevokeApiKeyMutation();

  const [createOpen, setCreateOpen] = useState(false);
  const [keyToRevoke, setKeyToRevoke] = useState<ApiKeyDto | null>(null);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [scopes, setScopes] = useState<ApiKeyScope[]>([...API_KEY_SCOPES]);
  const [formError, setFormError] = useState<string | undefined>(undefined);

  const mcpPublicUrl =
    authConfigQuery.data?.mcpPublicUrl || 'http://localhost:3001/mcp';
  const configSnippet = buildMcpConfigSnippet(mcpPublicUrl);

  const copyText = async (value: string, label: string) => {
    try {
      await copyToClipboard(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Clipboard copy failed');
    }
  };

  const toggleScope = (scope: ApiKeyScope) => {
    setScopes((prev) =>
      prev.includes(scope)
        ? prev.filter((item) => item !== scope)
        : [...prev, scope],
    );
  };

  const openCreateDialog = () => {
    setName('');
    setScopes([...API_KEY_SCOPES]);
    setFormError(undefined);
    setRevealedSecret(null);
    setCreateOpen(true);
  };

  const closeCreateDialog = () => {
    setCreateOpen(false);
    setRevealedSecret(null);
    setFormError(undefined);
  };

  const handleCreateSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = createApiKeySchema.safeParse({ name, scopes });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid API key input');
      return;
    }
    setFormError(undefined);
    try {
      const result = await createMutation.mutateAsync(parsed.data);
      setRevealedSecret(result.secret);
      toast.success('API key created');
    } catch (error) {
      const message =
        error instanceof ApiClientError
          ? error.message
          : 'Unable to create API key';
      setFormError(message);
      toast.error(message);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!keyToRevoke) return;
    try {
      await revokeMutation.mutateAsync(keyToRevoke.id);
      toast.success(`Revoked "${keyToRevoke.name}"`);
      setKeyToRevoke(null);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to revoke API key',
      );
    }
  };

  return {
    authConfigQuery,
    apiKeysQuery,
    mcpPublicUrl,
    configSnippet,
    createOpen,
    openCreateDialog,
    closeCreateDialog,
    keyToRevoke,
    setKeyToRevoke,
    revealedSecret,
    name,
    setName,
    scopes,
    toggleScope,
    formError,
    isCreating: createMutation.isPending,
    isRevoking: revokeMutation.isPending,
    copyText,
    handleCreateSubmit,
    handleConfirmRevoke,
  };
}
