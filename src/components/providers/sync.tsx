'use client';

/**
 * Keeps customer data synchronized through REST refetches on reconnect
 * and when the tab becomes visible again.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { useAuth } from '@/lib/auth-store';
import { realtime } from '@/lib/realtime/socket';
import { resyncKeys, VersionBook } from '@/lib/sync/reducer';
import { useConfig } from './config';

export const versions = new VersionBook();

export function SyncProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { wsUrl } = useConfig();
  const signedIn = useAuth((s) => s.signedIn);

  useEffect(() => {
    const resync = () => {
      resyncKeys.forEach((k) => {
        void qc.invalidateQueries({ queryKey: k });
      });
    };

    realtime.onReconnect = resync;
    realtime.configure(wsUrl, signedIn);

    const onVisible = () => {
      if (
        document.visibilityState === 'visible' &&
        useAuth.getState().signedIn
      ) {
        resync();
      }
    };

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onVisible);
    };
  }, [qc, wsUrl, signedIn]);

  useEffect(() => {
    if (!signedIn) {
      versions.clear();
    }
  }, [signedIn]);

  return <>{children}</>;
}