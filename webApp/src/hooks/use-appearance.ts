import { useCallback, useEffect, useSyncExternalStore } from 'react';

export type Appearance = 'light' | 'dark' | 'system';
const KEY = 'stuvvion.theme'; // preferencia visual, no sensible
const mq = () => window.matchMedia('(prefers-color-scheme: dark)');

function stored(): Appearance {
  try { const v = localStorage.getItem(KEY); if (v === 'light' || v === 'dark' || v === 'system') return v; } catch { /* sin storage */ }
  return 'light';
}
const apply = (a: Appearance) => document.documentElement.classList.toggle('dark', a === 'dark' || (a === 'system' && mq().matches));

const listeners = new Set<() => void>();
let current: Appearance = stored();
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
function set(a: Appearance) {
  current = a;
  try { localStorage.setItem(KEY, a); } catch { /* sin storage */ }
  apply(a);
  listeners.forEach((l) => l());
}

export function useAppearance() {
  const appearance = useSyncExternalStore(subscribe, () => current);
  useEffect(() => {
    apply(appearance);
    if (appearance !== 'system') return;
    const m = mq(); const on = () => apply('system');
    m.addEventListener('change', on); return () => m.removeEventListener('change', on);
  }, [appearance]);
  const theme: 'light' | 'dark' = appearance === 'dark' || (appearance === 'system' && mq().matches) ? 'dark' : 'light';
  const toggle = useCallback(() => set(theme === 'dark' ? 'light' : 'dark'), [theme]);
  return { appearance, setAppearance: set, theme, toggle };
}
