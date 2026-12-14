'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { PublicConfig } from '@/env';
import { isApiError } from '@/lib/problems';
import { useAuth } from '@/lib/auth-store';
import { useBaskets } from '@/lib/basket/store';
import { useLocation } from '@/lib/location';
import { authEvents } from '@/lib/api/events';
import { ConfigProvider } from './config';
import { SyncProvider } from './sync';
import { Toaster, toast } from '@/components/ui/toast';
import { Overlays } from '@/components/shell/overlays';

export function AppProviders({
  config,
  signedIn,
  sessionId,
  children,
}: {
  config: PublicConfig;
  signedIn: boolean;
  sessionId: string | null;
  children: ReactNode;
}) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            refetchOnWindowFocus: false, // SyncProvider refetches what matters on visibilitychange
            retry: (n, e) => (isApiError(e) && e.status > 0 && e.status < 500 ? false : n < 2),
          },
          mutations: { retry: false },
        },
      }),
  );

  useEffect(() => {
    useAuth.getState().set({ signedIn, sessionId });
  }, [signedIn, sessionId]);

  // Cookies are not proof. Confirm with the server on mount and drop the shell if they are
  // stale — a revoked family, a restarted backend, a cookie that outlived its session.
  useEffect(() => {
    let alive = true;
    void fetch('/api/auth/session', { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<{ signedIn: boolean; sessionId: string | null; unverified?: boolean }>) : null))
      .then((s) => {
        if (!alive || !s || s.unverified) return;
        if (s.signedIn) useAuth.getState().set({ signedIn: true, sessionId: s.sessionId });
        else if (useAuth.getState().signedIn) authEvents.emit('signed-out', { reason: 'logout' });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const router = useRouter();
  useEffect(() => {
    void useBaskets.persist.rehydrate();
    let off: (() => void) | undefined;
    let alive = true;
    // Server-rendered discovery reads the geta_loc cookie: re-render when the point moves
    // (but not for rehydration itself, which only restores what the cookie already says).
    void Promise.resolve(useLocation.persist.rehydrate()).then(() => {
      if (!alive) return;
      off = useLocation.subscribe((now, before) => {
        if (now.point?.lat !== before.point?.lat || now.point?.lng !== before.point?.lng) router.refresh();
      });
    });
    return () => {
      alive = false;
      off?.();
    };
  }, [router]);

  useEffect(() => {
    const off = authEvents.on('signed-out', ({ reason }) => {
      if (!useAuth.getState().signedIn) return;
      useAuth.getState().set({ signedIn: false, sessionId: null });
      client.removeQueries({ predicate: (q) => !['outlets', 'outlet', 'menu', 'offers', 'search', 'availability'].includes(String(q.queryKey[0])) });
      if (reason === 'revoked') toast('You were signed out on this device.');
      if (reason === 'expired') toast('Your session ended. Sign in again to continue.');
    });
    return () => void off();
  }, [client]);

  return (
    <ConfigProvider value={config}>
      <QueryClientProvider client={client}>
        <SyncProvider>{children}</SyncProvider>
        <Overlays />
        <Toaster />
      </QueryClientProvider>
    </ConfigProvider>
  );
}
