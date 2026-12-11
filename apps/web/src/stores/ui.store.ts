import { create } from 'zustand';

export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'pp-theme';
const SIDEBAR_STORAGE_KEY = 'pp-sidebar-collapsed';

function readInitialTheme(): ThemePreference {
  if (typeof window === 'undefined') return 'dark';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'system' || stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Ignore storage read failures
  }
  return 'dark';
}

function readInitialSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function resolveEffectiveTheme(theme: ThemePreference): 'dark' | 'light' {
  if (theme === 'light') return 'light';
  if (theme === 'dark') return 'dark';
  const prefersLight =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: light)').matches;
  return prefersLight ? 'light' : 'dark';
}

export function applyThemeToDom(theme: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const effective = resolveEffectiveTheme(theme);
  if (effective === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  } else {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
}

interface UiState {
  theme: ThemePreference;
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  zenMode: boolean;
  activeAccountId: string | null;
  setTheme: (theme: ThemePreference) => void;
  toggleTheme: () => void;
  cycleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
  setZenMode: (zen: boolean) => void;
  toggleZenMode: () => void;
  setActiveAccountId: (accountId: string | null) => void;
}

const THEME_ORDER: readonly ThemePreference[] = ['system', 'light', 'dark'];

export const useUiStore = create<UiState>((set, get) => ({
  theme: readInitialTheme(),
  sidebarCollapsed: readInitialSidebarCollapsed(),
  mobileNavOpen: false,
  zenMode: false,
  activeAccountId: null,

  setTheme(theme) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write failures
    }
    applyThemeToDom(theme);
    set({ theme });
  },

  toggleTheme() {
    const effective = resolveEffectiveTheme(get().theme);
    get().setTheme(effective === 'dark' ? 'light' : 'dark');
  },

  cycleTheme() {
    const current = get().theme;
    const nextIndex = (THEME_ORDER.indexOf(current) + 1) % THEME_ORDER.length;
    const next = THEME_ORDER[nextIndex] ?? 'dark';
    get().setTheme(next);
  },

  setSidebarCollapsed(collapsed) {
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // Ignore storage write failures
    }
    set({ sidebarCollapsed: collapsed });
  },

  toggleSidebar() {
    get().setSidebarCollapsed(!get().sidebarCollapsed);
  },

  setMobileNavOpen(open) {
    set({ mobileNavOpen: open });
  },

  setZenMode(zen) {
    set({ zenMode: zen });
  },

  toggleZenMode() {
    set((state) => ({ zenMode: !state.zenMode }));
  },

  setActiveAccountId(accountId) {
    set({ activeAccountId: accountId });
  },
}));
