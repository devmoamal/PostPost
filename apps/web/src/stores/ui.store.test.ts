import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from './ui.store';

describe('useUiStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    useUiStore.setState({
      theme: 'dark',
      sidebarCollapsed: false,
      mobileNavOpen: false,
      zenMode: false,
      activeAccountId: null,
    });
  });

  it('persists theme to pp-theme and toggles between dark and light', () => {
    useUiStore.getState().setTheme('dark');
    expect(window.localStorage.getItem('pp-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    useUiStore.getState().toggleTheme();
    expect(window.localStorage.getItem('pp-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('toggles sidebarCollapsed and persists preference', () => {
    expect(useUiStore.getState().sidebarCollapsed).toBe(false);
    useUiStore.getState().toggleSidebar();
    expect(useUiStore.getState().sidebarCollapsed).toBe(true);
    expect(window.localStorage.getItem('pp-sidebar-collapsed')).toBe('true');
  });

  it('toggles zenMode', () => {
    expect(useUiStore.getState().zenMode).toBe(false);
    useUiStore.getState().toggleZenMode();
    expect(useUiStore.getState().zenMode).toBe(true);
  });
});
