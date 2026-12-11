import type { SocialAccountDto } from '@postpost/shared';
import { Maximize2, Minimize2 } from 'lucide-react';
import { Button, Select } from '@/components/ui';
import type { MobilePane } from '../types';

export interface ComposerTopBarProps {
  accounts: SocialAccountDto[];
  selectedAccountId: string;
  accountLocked: boolean;
  isEditing: boolean;
  mobilePane: MobilePane;
  zenMode: boolean;
  onChangeAccount: (id: string) => void;
  onDiscardEdit: () => void;
  onChangeMobilePane: (pane: MobilePane) => void;
  onToggleZen: () => void;
}

export function ComposerTopBar({
  accounts,
  selectedAccountId,
  accountLocked,
  isEditing,
  mobilePane,
  zenMode,
  onChangeAccount,
  onDiscardEdit,
  onChangeMobilePane,
  onToggleZen,
}: ComposerTopBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <Select
          aria-label="Account"
          value={selectedAccountId}
          disabled={accountLocked}
          onChange={(e) => onChangeAccount(e.target.value)}
          className="min-w-[210px]"
        >
          <option value="">No account (draft only)</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              @{account.username}
              {account.status !== 'active' ? ' (reconnect required)' : ''}
            </option>
          ))}
        </Select>
        {isEditing ? (
          <Button variant="ghost" size="sm" onClick={onDiscardEdit}>
            Discard edit
          </Button>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <div className="inline-flex rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 lg:hidden">
          <Button
            variant={mobilePane === 'write' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => onChangeMobilePane('write')}
          >
            Write
          </Button>
          <Button
            variant={mobilePane === 'preview' ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => onChangeMobilePane('preview')}
          >
            Preview
          </Button>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggleZen}
          className="hidden lg:inline-flex"
        >
          {zenMode ? (
            <Minimize2 aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
          ) : (
            <Maximize2 aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
          )}
          <span>{zenMode ? 'Exit Zen' : 'Zen'}</span>
          <kbd className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
            ⌘⇧F
          </kbd>
        </Button>
      </div>
    </div>
  );
}
