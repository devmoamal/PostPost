import { Link } from '@tanstack/react-router';
import {
  AtSign,
  CalendarClock,
  KeyRound,
  Monitor,
  Moon,
  PenLine,
  Sun,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { UserMenu } from '@/features/auth';
import { cn } from '@/lib/utils';
import type { ThemePreference } from '@/stores/ui.store';

const NAV_ITEMS = [
  { to: '/', label: 'Compose', icon: PenLine },
  { to: '/queue', label: 'Queue', icon: CalendarClock },
  { to: '/accounts', label: 'Accounts', icon: AtSign },
  { to: '/mcp', label: 'MCP Keys', icon: KeyRound },
] as const;

const THEME_LABELS: Record<ThemePreference, string> = {
  system: 'Auto',
  light: 'Light',
  dark: 'Dark',
};

function ThemeIcon({ theme }: { theme: ThemePreference }) {
  if (theme === 'light') return <Sun aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />;
  if (theme === 'dark') return <Moon aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />;
  return <Monitor aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />;
}

export interface SidebarContentProps {
  pathname: string;
  theme: ThemePreference;
  onCycleTheme: () => void;
  onCloseMobileNav: () => void;
  onLoggedOut: () => void;
}

export function SidebarContent({
  pathname,
  theme,
  onCycleTheme,
  onCloseMobileNav,
  onLoggedOut,
}: SidebarContentProps) {
  return (
    <div className="flex h-full flex-col justify-between px-3 py-4">
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between px-2.5">
          <Link
            to="/"
            className="text-[16px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]"
          >
            PostPost
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close navigation"
            onClick={onCloseMobileNav}
            className="lg:hidden"
          >
            <X aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
          </Button>
        </div>

        <nav aria-label="Main navigation" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex min-h-10 items-center gap-2.5 rounded-[8px] px-2.5 text-[14px] font-medium transition-[background-color,color] duration-150',
                  active
                    ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                )}
              >
                <Icon aria-hidden="true" strokeWidth={1.5} className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-1 border-t border-[var(--border-subtle)] pt-3">
        <Button
          variant="ghost"
          onClick={onCycleTheme}
          className="w-full justify-start gap-2.5 px-2.5 text-[13px]"
        >
          <ThemeIcon theme={theme} />
          <span>Theme: {THEME_LABELS[theme]}</span>
        </Button>
        <UserMenu onLoggedOut={onLoggedOut} />
      </div>
    </div>
  );
}
