import { Button, Dialog, Input } from '@/components/ui';
import { useChangePasswordForm } from '../hooks';

export interface ChangePasswordDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ChangePasswordDialog({ open, onClose }: ChangePasswordDialogProps) {
  const {
    currentPassword,
    setCurrentPassword,
    newPassword,
    setNewPassword,
    errors,
    isSubmitting,
    submit,
    reset,
  } = useChangePasswordForm(onClose);

  const handleClose = () => {
    reset();
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Change password"
      description="Other active sessions will be signed out after changing your password."
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Input
          label="Current password"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          error={errors['currentPassword']}
          autoFocus
          required
        />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="Minimum 8 characters"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          error={errors['newPassword']}
          required
        />
        {errors['form'] ? (
          <p className="rounded-[8px] bg-[var(--status-failed-soft)] px-3 py-2 text-[13px] text-[var(--status-failed)]">
            {errors['form']}
          </p>
        ) : null}
        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Updating...' : 'Update password'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
