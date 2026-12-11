import { Link } from '@tanstack/react-router';
import { KeyRound, ListFilter, PenLine, User } from 'lucide-react';
import { useSocialAccountsQuery } from '@/features/accounts';
import { UserMenu } from '@/features/auth';
import { useApiKeysQuery } from '@/features/mcp';
import { usePostsQuery } from '@/features/queue';
import { cn } from '@/lib/utils';

export interface SidebarContentProps {
  pathname: string;
  onLoggedOut: () => void;
}

export function SidebarContent({ pathname, onLoggedOut }: SidebarContentProps) {
  const { data: accounts } = useSocialAccountsQuery();
  const { data: apiKeys } = useApiKeysQuery();
  const { data: postsSummary } = usePostsQuery({ page: 1, limit: 1 });

  const totalQueueCount = postsSummary?.counts
    ? postsSummary.counts.scheduled +
      postsSummary.counts.draft +
      postsSummary.counts.published +
      postsSummary.counts.failed
    : undefined;

  const navItems = [
    { to: '/' as const, label: 'Compose', icon: PenLine, count: undefined },
    { to: '/queue' as const, label: 'Queue', icon: ListFilter, count: totalQueueCount },
    { to: '/accounts' as const, label: 'Accounts', icon: User, count: accounts?.length },
    { to: '/mcp' as const, label: 'MCP Keys', icon: KeyRound, count: apiKeys?.length },
  ];

  return (
    <div className="pp-sidebar-inner">
      <div className="flex flex-col">
        <div className="mb-2 flex h-8 items-center justify-between pl-2 pr-1">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-[14px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]"
          >
            <span
              className="grid h-5 w-5 place-items-center rounded-[4px] bg-[var(--ink-primary)] text-[var(--bg-frame)]"
              aria-hidden="true"
            >
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
                <path
                  d="M3 3h6a4 4 0 0 1 0 8H6v3H3V3Zm3 3v2h3a1 1 0 1 0 0-2H6Z"
                  fill="currentColor"
                />
              </svg>
            </span>
            <span>PostPost</span>
          </Link>
          <Link
            to="/"
            title="New post"
            aria-label="New post"
            className="pp-icon-btn"
          >
            <PenLine aria-hidden="true" strokeWidth={1.6} className="h-[15px] w-[15px]" />
          </Link>
        </div>

        <nav aria-label="Primary" className="flex flex-col gap-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-[30px] items-center gap-2 rounded-[6px] px-2 text-[13px] font-medium transition-[background-color,color] duration-100',
                  active
                    ? 'bg-[var(--bg-active)] text-[var(--ink-primary)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--ink-primary)]',
                )}
              >
                <Icon
                  aria-hidden="true"
                  strokeWidth={1.6}
                  className={cn(
                    'h-[15px] w-[15px] shrink-0',
                    active ? 'text-[var(--ink-primary)]' : 'text-[var(--ink-muted)]',
                  )}
                />
                <span className="truncate">{item.label}</span>
                {item.count !== undefined ? (
                  <span className="ml-auto text-[11px] tabular-nums text-[var(--ink-muted)]">
                    {item.count}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[var(--border-hairline)] pt-2">
        <UserMenu onLoggedOut={onLoggedOut} />
      </div>
    </div>
  );
}
