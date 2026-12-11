import { beforeEach, describe, expect, it } from 'vitest';
import { useUiStore } from './ui.store';

describe('useUiStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    useUiStore.setState({ theme: 'system', mobileNavOpen: false, zenMode: false });
  });

  it('persists theme to pp-theme and updates data-theme attribute', () => {
    useUiStore.getState().setTheme('dark');
    expect(window.localStorage.getItem('pp-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');

    useUiStore.getState().setTheme('light');
    expect(window.localStorage.getItem('pp-theme')).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBeNull();
  });

  it('toggles zenMode', () => {
    expect(useUiStore.getState().zenMode).toBe(false);
    useUiStore.getState().toggleZenMode();
    expect(useUiStore.getState().zenMode).toBe(true);
  });
});
