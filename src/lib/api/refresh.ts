/**
 * Single-flight, cross-tab session refresh. A burst of 401s spends the refresh token exactly once:
 * one in-flight promise per tab, and `navigator.locks` so only one tab refreshes at a time. A tab
 * that waited for the lock skips its own refresh if another tab just refreshed (BroadcastChannel).
 */
import { csrfHeaders } from './csrf';

let inflight: Promise<boolean> | null = null;
let lastRefreshAt = 0;
const CHANNEL = 'geta-auth';
let bc: BroadcastChannel | null = null;

function channel() {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!bc) {
    bc = new BroadcastChannel(CHANNEL);
    bc.onmessage = (e: MessageEvent<{ type: string; at: number }>) => {
      if (e.data?.type === 'refreshed') lastRefreshAt = Math.max(lastRefreshAt, e.data.at);
    };
  }
  return bc;
}

export type RefreshFn = () => Promise<Response>;
const defaultRefresh: RefreshFn = () => fetch('/api/auth/refresh', { method: 'POST', headers: csrfHeaders(), credentials: 'same-origin' });

export function refreshSession(doRefresh: RefreshFn = defaultRefresh): Promise<boolean> {
  channel();
  if (inflight) return inflight;
  const startedAt = Date.now();
  const run = async () => {
    // Another tab refreshed while we waited for the lock: the cookies are already new.
    if (lastRefreshAt >= startedAt - 50) return true;
    const res = await doRefresh();
    if (res.ok) {
      lastRefreshAt = Date.now();
      channel()?.postMessage({ type: 'refreshed', at: lastRefreshAt });
    }
    return res.ok;
  };
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  inflight = (locks ? (locks.request('geta-refresh', run) as unknown as Promise<boolean>) : run()).finally(() => {
    inflight = null;
  });
  return inflight;
}

/** Test hook. */
export function __resetRefreshState() {
  inflight = null;
  lastRefreshAt = 0;
}
