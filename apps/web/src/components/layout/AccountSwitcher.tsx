import { Link } from '@tanstack/react-router';
import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { XLogoIcon } from '@/components/platforms';
import { useSocialAccountsQuery } from '@/features/accounts';
import { getInitials } from '@/lib/utils';
import { useUiStore } from '@/stores/ui.store';

export function AccountSwitcher() {
  const { data: accounts = [] } = useSocialAccountsQuery();
  const activeAccountId = useUiStore((s) => s.activeAccountId);
  const setActiveAccountId = useUiStore((s) => s.setActiveAccountId);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeAccounts = accounts.filter((a) => a.status === 'active');
  const selected =
    activeAccounts.find((a) => a.id === activeAccountId) ??
    activeAccounts[0] ??
    null;

  // Keep store synced to a valid active account when accounts load
  useEffect(() => {
    if (!selected) return;
    if (activeAccountId !== selected.id) {
      setActiveAccountId(selected.id);
    }
  }, [activeAccountId, selected, setActiveAccountId]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (accounts.length === 0) {
    return (
      <Link
        to="/accounts"
        className="inline-flex h-7 items-center gap-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2.5 text-[12px] font-medium text-[var(--ink-secondary)] transition-[background-color,border-color,color] duration-150 hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)]"
      >
        <XLogoIcon size={11} />
        <span>Connect X</span>
      </Link>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-7 items-center gap-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-frame)] px-2.5 text-[12px] font-medium text-[var(--ink-primary)] transition-[background-color,border-color] duration-150 hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)]"
      >
        <XLogoIcon size={11} className="text-[var(--ink-secondary)]" />
        <span className="max-w-[140px] truncate">
          {selected ? `@${selected.username}` : 'No active X'}
        </span>
        <ChevronDown
          aria-hidden="true"
          strokeWidth={1.7}
          className="h-3.5 w-3.5 text-[var(--ink-muted)]"
        />
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label="Active X account"
          className="absolute right-0 top-[calc(100%+6px)] z-40 min-w-[228px] rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-[var(--shadow-popover)]"
        >
          {accounts.map((acc) => {
            const isActive = acc.status === 'active';
            const isSelected = selected?.id === acc.id;
            return (
              <button
                key={acc.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={!isActive}
                onClick={() => {
                  if (!isActive) return;
                  setActiveAccountId(acc.id);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-2.5 rounded-[6px] px-2 py-1.5 text-left transition-colors duration-100 hover:bg-[var(--bg-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-frame)] text-[10px] font-semibold text-[var(--ink-secondary)]">
                    {acc.avatarUrl ? (
                      <img
                        src={acc.avatarUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      getInitials(acc.displayName || acc.username)
                    )}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-[12px] font-medium text-[var(--ink-primary)]">
                      @{acc.username}
                    </span>
                    <span className="truncate text-[11px] text-[var(--ink-muted)]">
                      {acc.displayName}
                    </span>
                  </span>
                </span>
                {isActive ? (
                  isSelected ? (
                    <Check
                      aria-hidden="true"
                      strokeWidth={2}
                      className="h-3.5 w-3.5 shrink-0 text-[var(--ink-primary)]"
                    />
                  ) : null
                ) : (
                  <span className="shrink-0 text-[11px] text-[var(--status-err)]">
                    Expired
                  </span>
                )}
              </button>
            );
          })}
          <div className="my-1 h-px bg-[var(--border-hairline)]" />
          <Link
            to="/accounts"
            onClick={() => setOpen(false)}
            className="block w-full rounded-[6px] px-2 py-1.5 text-[12px] text-[var(--ink-secondary)] transition-colors duration-100 hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]"
          >
            Manage accounts…
          </Link>
        </div>
      ) : null}
    </div>
  );
}
