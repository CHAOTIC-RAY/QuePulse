import { useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';

const THEME_KEY = 'qp_theme';
const THEME_MIGRATION_KEY = 'qp_theme_lagoon_v1';

function getSystemDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function resolveDark(mode: ThemeMode): boolean {
  if (mode === 'system') return getSystemDark();
  return mode === 'dark';
}

function readInitialMode(): ThemeMode {
  // One-time migration so returning users see the pastel light shell after the brand refresh.
  if (!localStorage.getItem(THEME_MIGRATION_KEY)) {
    localStorage.setItem(THEME_MIGRATION_KEY, '1');
    localStorage.setItem(THEME_KEY, 'light');
    return 'light';
  }

  const saved = localStorage.getItem(THEME_KEY) as ThemeMode | null;
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'light';
}

export function useTheme() {
  const [mode, setMode] = useState<ThemeMode>(() => readInitialMode());

  const isDark = resolveDark(mode);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem(THEME_KEY, mode);
  }, [mode, isDark]);

  useEffect(() => {
    if (mode !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => document.documentElement.classList.toggle('dark', mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [mode]);

  const toggle = () => setMode((m) => (resolveDark(m) ? 'light' : 'dark'));

  return { mode, setMode, isDark, toggle };
}
