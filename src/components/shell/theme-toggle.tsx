'use client';
import { useSyncExternalStore } from 'react';
import { Icon } from '@/components/ui/icon';

type Theme = 'light' | 'dark' | 'system';
const KEY = 'geta.theme';
const EVENT = 'geta-theme';

const read = (): Theme => {
  const t = localStorage.getItem(KEY);
  return t === 'dark' || t === 'light' ? t : 'system';
};
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
};

/** Theme is device-only (§6). Stored in localStorage and applied before paint by the inline script in layout. */
export function ThemeToggle() {
  const theme = useSyncExternalStore<Theme>(subscribe, read, () => 'system');
  const next: Theme = theme === 'system' ? 'dark' : theme === 'dark' ? 'light' : 'system';
  return (
    <button
      type="button"
      className="btn s g0"
      onClick={() => {
        if (next === 'system') {
          localStorage.removeItem(KEY);
          document.documentElement.removeAttribute('data-theme');
        } else {
          localStorage.setItem(KEY, next);
          document.documentElement.setAttribute('data-theme', next);
        }
        window.dispatchEvent(new Event(EVENT));
      }}
      aria-label={`Theme: ${theme}. Switch to ${next}`}
    >
      <Icon name={theme === 'dark' ? 'moon' : 'sun'} size="s" /> {theme === 'system' ? 'Auto' : theme === 'dark' ? 'Dark' : 'Light'}
    </button>
  );
}
