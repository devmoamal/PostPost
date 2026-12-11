import { Button, Dialog } from '@/components/ui';
import type { SocialAccountDto } from '../types';

export interface DisconnectAccountDialogProps {
  account: SocialAccountDto | null;
  isDisconnecting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DisconnectAccountDialog({
  account,
  isDisconnecting,
  onClose,
  onConfirm,
}: DisconnectAccountDialogProps) {
  return (
    <Dialog
      open={account !== null}
      onClose={onClose}
      title={account ? `Disconnect @${account.username}?` : 'Disconnect account'}
      description="Scheduled posts assigned to this account will return to Drafts."
    >
      <div className="flex flex-col gap-4">
        <p className="text-[14px] leading-[20px] text-[var(--text-secondary)]">
          Published posts remain in your history. You can reconnect this X account
          anytime.
        </p>
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose} autoFocus>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={isDisconnecting}
            onClick={onConfirm}
          >
            {isDisconnecting ? 'Disconnecting...' : 'Disconnect'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
