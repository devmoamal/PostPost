import { KeyRound, LogOut } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button, Dialog } from '@/components/ui';
import { getInitials } from '@/lib/utils';
import { useLogoutMutation, useMeQuery } from '../api';
import { ChangePasswordDialog } from './ChangePasswordDialog';

export interface UserMenuProps {
  onLoggedOut: () => void;
}

export function UserMenu({ onLoggedOut }: UserMenuProps) {
  const { data: user } = useMeQuery();
  const logoutMutation = useLogoutMutation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  if (!user) return null;

  const handleLogout = async () => {
    setMenuOpen(false);
    try {
      await logoutMutation.mutateAsync();
      onLoggedOut();
    } catch {
      toast.error('Unable to sign out');
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        onClick={() => setMenuOpen(true)}
        className="w-full justify-start gap-2.5 px-2.5 text-left"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[12px] font-medium text-[var(--text-primary)]">
          {getInitials(user.name)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[13px] font-medium leading-[18px] text-[var(--text-primary)]">
            {user.name}
          </span>
          <span className="truncate text-[12px] leading-[16px] text-[var(--text-muted)]">
            {user.email}
          </span>
        </span>
      </Button>

      <Dialog
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={user.name}
        description={user.email}
        className="max-w-[340px]"
      >
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant="secondary"
            className="w-full justify-start"
            onClick={() => {
              setMenuOpen(false);
              setPasswordOpen(true);
            }}
          >
            <KeyRound aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
            Change Password
          </Button>
          <Button
            type="button"
            variant="danger"
            className="w-full justify-start"
            disabled={logoutMutation.isPending}
            onClick={handleLogout}
          >
            <LogOut aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
            {logoutMutation.isPending ? 'Logging out...' : 'Log Out'}
          </Button>
        </div>
      </Dialog>

      <ChangePasswordDialog
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />
    </>
  );
}
