import { create } from 'zustand';

export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'pp-theme';

function readInitialTheme(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'system' || stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Ignore storage read failures
  }
  return 'system';
}

export function applyThemeToDom(theme: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const prefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
  if (isDark) {
    document.documentElement.setAttribute('data-theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
}

interface UiState {
  theme: ThemePreference;
  mobileNavOpen: boolean;
  zenMode: boolean;
  setTheme: (theme: ThemePreference) => void;
  cycleTheme: () => void;
  setMobileNavOpen: (open: boolean) => void;
  setZenMode: (zen: boolean) => void;
  toggleZenMode: () => void;
}

const THEME_ORDER: readonly ThemePreference[] = ['system', 'light', 'dark'];

export const useUiStore = create<UiState>((set, get) => ({
  theme: readInitialTheme(),
  mobileNavOpen: false,
  zenMode: false,

  setTheme(theme) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write failures
    }
    applyThemeToDom(theme);
    set({ theme });
  },

  cycleTheme() {
    const current = get().theme;
    const nextIndex = (THEME_ORDER.indexOf(current) + 1) % THEME_ORDER.length;
    const next = THEME_ORDER[nextIndex] ?? 'system';
    get().setTheme(next);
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
}));
