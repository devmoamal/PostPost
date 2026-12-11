import { Link, useRouterState } from '@tanstack/react-router';
import { Menu } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { Button } from '@/components/ui';
import { applyThemeToDom, useUiStore } from '@/stores/ui.store';
import { SidebarContent } from './SidebarContent';

export interface AppShellProps {
  children: ReactNode;
  onLoggedOut: () => void;
}

export function AppShell({ children, onLoggedOut }: AppShellProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const theme = useUiStore((s) => s.theme);
  const cycleTheme = useUiStore((s) => s.cycleTheme);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const zenMode = useUiStore((s) => s.zenMode);

  const isZenActive = pathname === '/' && zenMode;

  useEffect(() => {
    if (theme !== 'system' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyThemeToDom('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname, setMobileNavOpen]);

  const sidebar = (
    <SidebarContent
      pathname={pathname}
      theme={theme}
      onCycleTheme={cycleTheme}
      onCloseMobileNav={() => setMobileNavOpen(false)}
      onLoggedOut={onLoggedOut}
    />
  );

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {!isZenActive ? (
        <header className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 lg:hidden">
          <Link
            to="/"
            className="text-[15px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]"
          >
            PostPost
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open navigation"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu aria-hidden="true" strokeWidth={1.5} className="h-5 w-5" />
          </Button>
        </header>
      ) : null}

      <div className="flex min-h-screen">
        {!isZenActive ? (
          <aside className="hidden w-[220px] shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:block">
            <div className="sticky top-0 h-screen">{sidebar}</div>
          </aside>
        ) : null}

        {mobileNavOpen && !isZenActive ? (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              aria-hidden="true"
              className="fixed inset-0 bg-[var(--backdrop-scrim)]"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative z-10 w-[220px] border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {sidebar}
            </aside>
          </div>
        ) : null}

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <div className="mx-auto w-full max-w-[1200px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
