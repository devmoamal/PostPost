import { Button, Dialog } from '@/components/ui';
import type { ApiKeyDto } from '../types';

export interface RevokeApiKeyDialogProps {
  apiKey: ApiKeyDto | null;
  isRevoking: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function RevokeApiKeyDialog({
  apiKey,
  isRevoking,
  onClose,
  onConfirm,
}: RevokeApiKeyDialogProps) {
  return (
    <Dialog
      open={apiKey !== null}
      onClose={onClose}
      title={apiKey ? `Revoke "${apiKey.name}"?` : 'Revoke API key'}
      description="Any MCP client using this key will immediately receive 401 Unauthorized."
    >
      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="ghost" onClick={onClose} autoFocus>
          Cancel
        </Button>
        <Button variant="danger" disabled={isRevoking} onClick={onConfirm}>
          {isRevoking ? 'Revoking...' : 'Revoke Key'}
        </Button>
      </div>
    </Dialog>
  );
}
