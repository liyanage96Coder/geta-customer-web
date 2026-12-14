/**
 * The one place that decides whether this browser has a session.
 *
 * Cookie presence is not evidence: a refresh family may have been revoked, the backend may
 * never have heard of this token, or a 90-day cookie may have outlived everything. So we ask
 * the API, clear the cookies when it says no, and re-stamp how long the session should
 * outlive the browser — only an ongoing delivery earns a persistent cookie.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { IssuedTokens } from '@/contract/schemas';
import { parseJson } from '@/lib/api/json';
import { clearSessionCookies, COOKIE, hasOngoingDelivery, restampSessionCookies, setSessionCookies, upstream } from '@/server/session';

const noStore = { 'cache-control': 'no-store' };
const out = (body: unknown) => NextResponse.json(body, { headers: noStore });

export async function GET(req: NextRequest) {
  const at = req.cookies.get(COOKIE.access)?.value;
  const rt = req.cookies.get(COOKIE.refresh)?.value;
  const sid = req.cookies.get(COOKIE.session)?.value ?? null;

  if (!at && !rt) return out({ signedIn: false, sessionId: null });

  let token: string | undefined = at;
  let fresh: IssuedTokens | null = null;

  if (token) {
    const me = await upstream('/me', { token }).catch(() => null);
    // The API is unreachable: say nothing rather than sign a good session out.
    if (!me) return out({ signedIn: true, sessionId: sid, unverified: true });
    if (!me.ok) token = undefined;
  }

  if (!token) {
    if (!rt) {
      const res = out({ signedIn: false, sessionId: null });
      clearSessionCookies(res);
      return res;
    }
    const r = await upstream('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: rt }) }).catch(() => null);
    if (!r) return out({ signedIn: true, sessionId: sid, unverified: true });
    if (!r.ok) {
      const res = out({ signedIn: false, sessionId: null });
      clearSessionCookies(res);
      return res;
    }
    fresh = IssuedTokens.parse(parseJson(await r.text()));
    token = fresh.accessToken;
  }

  const persist = await hasOngoingDelivery(token);
  const res = out({ signedIn: true, sessionId: fresh?.sessionId ?? sid, persist });
  if (fresh) setSessionCookies(res, fresh, persist);
  else restampSessionCookies(res, req, persist);
  return res;
}