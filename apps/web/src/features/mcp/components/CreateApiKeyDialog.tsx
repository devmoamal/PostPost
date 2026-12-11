import { API_KEY_SCOPES, type ApiKeyScope } from '@postpost/shared';
import { Copy } from 'lucide-react';
import type { FormEvent } from 'react';
import { Button, Dialog, Input } from '@/components/ui';

export interface CreateApiKeyDialogProps {
  open: boolean;
  name: string;
  scopes: ApiKeyScope[];
  revealedSecret: string | null;
  formError?: string;
  isCreating: boolean;
  onChangeName: (value: string) => void;
  onToggleScope: (scope: ApiKeyScope) => void;
  onCopySecret: (secret: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
}

export function CreateApiKeyDialog({
  open,
  name,
  scopes,
  revealedSecret,
  formError,
  isCreating,
  onChangeName,
  onToggleScope,
  onCopySecret,
  onClose,
  onSubmit,
}: CreateApiKeyDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      closeOnBackdrop={revealedSecret === null}
      title={revealedSecret ? 'Copy your API key' : 'Create API Key'}
      description={
        revealedSecret
          ? 'This secret is shown once and cannot be retrieved again.'
          : 'Generate a scoped key for remote Streamable HTTP MCP clients.'
      }
    >
      {revealedSecret ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2.5">
            <code className="font-mono-tabular break-all text-[12px] text-[var(--text-primary)]">
              {revealedSecret}
            </code>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onCopySecret(revealedSecret)}
            >
              <Copy aria-hidden="true" strokeWidth={1.5} className="h-3.5 w-3.5" />
              Copy Key
            </Button>
          </div>
          <div className="flex justify-end">
            <Button variant="primary" onClick={onClose} autoFocus>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <Input
            label="Key name"
            placeholder="e.g. Cursor MacBook"
            maxLength={64}
            value={name}
            onChange={(e) => onChangeName(e.target.value)}
            autoFocus
            required
          />
          <fieldset className="flex flex-col gap-2">
            <legend className="text-[13px] font-medium text-[var(--text-secondary)]">
              Scopes
            </legend>
            {API_KEY_SCOPES.map((scope) => (
              <label
                key={scope}
                className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[8px] border border-[var(--border-subtle)] px-3 py-2 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <input
                  type="checkbox"
                  checked={scopes.includes(scope)}
                  onChange={() => onToggleScope(scope)}
                  className="h-4 w-4 accent-[var(--accent-signal)]"
                />
                <span className="font-mono-tabular text-[12px]">{scope}</span>
              </label>
            ))}
          </fieldset>
          {formError ? (
            <p className="rounded-[8px] bg-[var(--status-failed-soft)] px-3 py-2 text-[13px] text-[var(--status-failed)]">
              {formError}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isCreating}>
              {isCreating ? 'Creating...' : 'Create Key'}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
