/**
 * Cookie session. Both tokens live in httpOnly, Secure, SameSite=Lax cookies set here; the
 * browser never sees a refresh token. Lax (not Strict) so storefront links opened from
 * WhatsApp keep the session.
 */
import type { NextRequest, NextResponse } from 'next/server';
import { env } from '@/env';
import type { IssuedTokens } from '@/contract/schemas';

export const COOKIE = { access: 'geta_at', refresh: 'geta_rt', session: 'geta_sid', csrf: 'geta_csrf', signedIn: 'geta_in' } as const;
/** Long sliding window for customers; the backend's refresh TTL is authoritative. */
const REFRESH_MAX_AGE = 60 * 60 * 24 * 90;

const secure = () => env().APP_URL.startsWith('https://') || env().NODE_ENV === 'production';
const base = () => ({ path: '/', sameSite: 'lax' as const, secure: secure(), ...(env().COOKIE_DOMAIN ? { domain: env().COOKIE_DOMAIN } : {}) });

export function setSessionCookies(res: NextResponse, t: IssuedTokens, persist = false) {
  // Web rule: the session outlives the browser only while a delivery is still coming (§C).
  // No maxAge = a session cookie, gone when the browser closes.
  const life = persist ? { maxAge: REFRESH_MAX_AGE } : {};
  res.cookies.set(COOKIE.access, t.accessToken, { ...base(), httpOnly: true, maxAge: Math.max(30, t.expiresIn - 15) });
  if (t.refreshToken) res.cookies.set(COOKIE.refresh, t.refreshToken, { ...base(), httpOnly: true, ...life });
  if (t.sessionId) res.cookies.set(COOKIE.session, t.sessionId, { ...base(), httpOnly: true, ...life });
  // Not a secret: lets server components and the client know a session exists, so pages can render the right shell.
  res.cookies.set(COOKIE.signedIn, '1', { ...base(), httpOnly: false, ...life });
}

/** Re-stamps how long the current session lives, without rotating any token. */
export function restampSessionCookies(res: NextResponse, req: NextRequest, persist: boolean) {
  const life = persist ? { maxAge: REFRESH_MAX_AGE } : {};
  const rt = req.cookies.get(COOKIE.refresh)?.value;
  const sid = req.cookies.get(COOKIE.session)?.value;
  if (rt) res.cookies.set(COOKIE.refresh, rt, { ...base(), httpOnly: true, ...life });
  if (sid) res.cookies.set(COOKIE.session, sid, { ...base(), httpOnly: true, ...life });
  res.cookies.set(COOKIE.signedIn, '1', { ...base(), httpOnly: false, ...life });
}

/** Is anything still coming? Only that earns a session that survives the browser. */
export async function hasOngoingDelivery(accessToken: string | undefined | null): Promise<boolean> {
  if (!accessToken) return false;
  const res = await upstream('/customer/orders?status=active&limit=1', { token: accessToken }).catch(() => null);
  if (!res?.ok) return false;
  const body = (await res.json().catch(() => null)) as { items?: unknown[] } | null;
  return Array.isArray(body?.items) && body.items.length > 0;
}

export function clearSessionCookies(res: NextResponse) {
  for (const name of [COOKIE.access, COOKIE.refresh, COOKIE.session, COOKIE.signedIn]) res.cookies.set(name, '', { ...base(), maxAge: 0 });
}

/** Origin check plus double-submit token, for every mutation through our route handlers. */
export function csrfOk(req: NextRequest): boolean {
  if (req.method === 'GET' || req.method === 'HEAD') return true;
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  const allowed = new Set([new URL(env().APP_URL).host, host].filter(Boolean));
  if (origin) {
    try {
      if (!allowed.has(new URL(origin).host)) return false;
    } catch {
      return false;
    }
  }
  const cookie = req.cookies.get(COOKIE.csrf)?.value;
  const header = req.headers.get('x-csrf-token');
  return !!cookie && cookie === header;
}

export function apiUrl(path: string) {
  return env().API_BASE_URL.replace(/\/$/, '') + path;
}

export async function upstream(path: string, init: RequestInit & { token?: string | undefined; requestId?: string } = {}) {
  const headers = new Headers(init.headers);
  headers.set('accept', 'application/json');
  headers.set('x-geta-channel', 'web');
  if (init.token) headers.set('authorization', `Bearer ${init.token}`);
  if (init.requestId) headers.set('x-request-id', init.requestId);
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const { token: _t, requestId: _r, ...rest } = init;
  return fetch(apiUrl(path), { ...rest, headers, cache: 'no-store' });
}

export function problemJson(status: number, code: string, detail?: string, requestId?: string) {
  return new Response(JSON.stringify({ status, code, detail: detail ?? code, title: code, ...(requestId ? { requestId } : {}) }), {
    status,
    headers: { 'content-type': 'application/problem+json' },
  });
}

/** A short device label for the sessions list: "Chrome on macOS". */
export function deviceLabel(ua: string | null): string {
  if (!ua) return 'Web browser';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /iPhone|iPad/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Mac OS X/.test(ua)
        ? 'macOS'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Linux/.test(ua)
            ? 'Linux'
            : '';
  return `${browser}${os ? ' on ' + os : ''}`;
}
