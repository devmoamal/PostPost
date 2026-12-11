import { Button, Dialog } from '@/components/ui';

export interface PublishConfirmDialogProps {
  open: boolean;
  itemCount: number;
  username: string | null;
  isBusy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function PublishConfirmDialog({
  open,
  itemCount,
  username,
  isBusy,
  onClose,
  onConfirm,
}: PublishConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Publish ${itemCount}-post thread?`}
      description={
        username
          ? `This will immediately publish ${itemCount} connected posts to @${username} on X.`
          : `This will immediately publish ${itemCount} connected posts to X.`
      }
    >
      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="ghost" onClick={onClose} autoFocus>
          Cancel
        </Button>
        <Button variant="primary" disabled={isBusy} onClick={onConfirm}>
          {isBusy ? 'Publishing...' : 'Publish Thread'}
        </Button>
      </div>
    </Dialog>
  );
}
