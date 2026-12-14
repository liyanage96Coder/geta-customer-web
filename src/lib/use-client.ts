'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';

const noop = () => () => {};
/** True after hydration; false during SSR and the hydrating render. */
export const useHydrated = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

/** The current time, refreshed every `ms`. Keeps renders pure ("x min ago", countdowns). */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}
