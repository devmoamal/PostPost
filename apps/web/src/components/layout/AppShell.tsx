import { useRouterState } from '@tanstack/react-router';
import { Moon, Sun } from 'lucide-react';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import {
  applyThemeToDom,
  resolveEffectiveTheme,
  useUiStore,
} from '@/stores/ui.store';
import { AccountSwitcher } from './AccountSwitcher';
import { SidebarContent } from './SidebarContent';

export interface AppShellProps {
  children: ReactNode;
  onLoggedOut: () => void;
}

function getViewTitle(pathname: string): string {
  if (pathname.startsWith('/queue')) return 'Queue';
  if (pathname.startsWith('/accounts')) return 'Accounts';
  if (pathname.startsWith('/mcp')) return 'MCP Keys';
  return 'Compose';
}

export function AppShell({ children, onLoggedOut }: AppShellProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const theme = useUiStore((s) => s.theme);
  const toggleTheme = useUiStore((s) => s.toggleTheme);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);

  const sidebarRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasAnimRef = useRef<Animation | null>(null);

  const effectiveTheme = resolveEffectiveTheme(theme);
  const isFlushView = pathname.startsWith('/queue');
  const title = getViewTitle(pathname);

  useEffect(() => {
    applyThemeToDom(theme);
    if (theme !== 'system' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyThemeToDom('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  useEffect(() => {
    const el = sidebarRef.current as (HTMLElement & { inert?: boolean }) | null;
    if (el) {
      el.inert = sidebarCollapsed;
    }
  }, [sidebarCollapsed]);

  const handleToggleSidebar = useCallback(() => {
    const canvas = canvasRef.current;
    const reduceMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fromStart = canvas
      ? window.getComputedStyle(canvas).insetInlineStart
      : '';

    toggleSidebar();

    if (
      canvas &&
      !reduceMotion &&
      typeof canvas.animate === 'function' &&
      window.innerWidth > 860
    ) {
      requestAnimationFrame(() => {
        if (canvasAnimRef.current) {
          canvasAnimRef.current.cancel();
        }
        const toStart = window.getComputedStyle(canvas).insetInlineStart;
        if (fromStart && toStart && fromStart !== toStart) {
          canvasAnimRef.current = canvas.animate(
            [{ insetInlineStart: fromStart }, { insetInlineStart: toStart }],
            { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          );
        }
      });
    }
  }, [toggleSidebar]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        event.key.toLowerCase() === 'b'
      ) {
        event.preventDefault();
        handleToggleSidebar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleSidebar]);

  return (
    <div
      className="pp-app-shell"
      data-sidebar={sidebarCollapsed ? 'collapsed' : 'open'}
    >
      <aside
        ref={sidebarRef}
        className="pp-sidebar"
        aria-label="Workspace navigation"
      >
        <SidebarContent pathname={pathname} onLoggedOut={onLoggedOut} />
      </aside>

      <div ref={canvasRef} className="pp-inset-canvas">
        <header className="flex h-[var(--header-h)] shrink-0 items-center justify-between gap-4 border-b border-[var(--border-hairline)] px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="pp-icon-btn"
              aria-expanded={!sidebarCollapsed}
              title="Toggle sidebar (Cmd/Ctrl+B)"
              aria-label="Toggle sidebar"
              onClick={handleToggleSidebar}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path className="pp-sidebar-icon-bar" d="M9 3v18" />
              </svg>
            </button>
            <h1 className="truncate text-[14px] font-medium tracking-[-0.01em] text-[var(--ink-primary)]">
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <AccountSwitcher />
            <button
              type="button"
              onClick={toggleTheme}
              title={
                effectiveTheme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              aria-label={
                effectiveTheme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              className="inline-grid h-7 w-7 place-items-center rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-frame)] text-[var(--ink-secondary)] transition-[background-color,border-color,color,transform] duration-150 hover:border-[var(--border-subtle)] hover:bg-[var(--bg-surface)] hover:text-[var(--ink-primary)] active:scale-95"
            >
              {effectiveTheme === 'dark' ? (
                <Sun aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
              ) : (
                <Moon aria-hidden="true" strokeWidth={1.8} className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </header>

        <main
          className={
            isFlushView
              ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
              : 'min-h-0 flex-1 overflow-y-auto px-6 py-8 pb-12'
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
