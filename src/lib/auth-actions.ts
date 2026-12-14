'use client';
/** Sign-out always goes through the backend, so the refresh token is revoked server-side too. */
import { csrfHeaders } from '@/lib/api/csrf';
import { authEvents } from '@/lib/api/events';

async function post(path: string) {
  const r = await fetch(path, { method: 'POST', headers: csrfHeaders(), credentials: 'same-origin' });
  if (!r.ok && r.status !== 401) throw new Error(`sign-out failed (${r.status})`);
}

export async function signOut() {
  await post('/api/auth/logout');
  authEvents.emit('signed-out', { reason: 'logout' });
}

/** Ends every session on every device; the others hear `session.revoked` and sign out live. */
export async function signOutEverywhere() {
  await post('/api/auth/logout-all');
  authEvents.emit('signed-out', { reason: 'logout' });
}
