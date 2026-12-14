/**
 * Exchanges the refresh cookie for a new pair. Single use on the backend, so the client calls
 * this under a cross-tab lock (src/lib/api/refresh.ts). In-process single flight guards bursts
 * that reach this instance with the same token.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { IssuedTokens } from '@/contract/schemas';
import { parseJson } from '@/lib/api/json';
import { clearSessionCookies, COOKIE, csrfOk, hasOngoingDelivery, problemJson, setSessionCookies, upstream } from '@/server/session';

const inflight = new Map<string, Promise<{ ok: boolean; status: number; text: string }>>();

export async function POST(req: NextRequest) {
  if (!csrfOk(req)) return problemJson(403, 'forbidden', 'CSRF check failed');
  const rt = req.cookies.get(COOKIE.refresh)?.value;
  if (!rt) {
    const r = problemJson(401, 'token_invalid', 'Sign in again.');
    const out = new NextResponse(r.body, r);
    clearSessionCookies(out);
    return out;
  }
  let p = inflight.get(rt);
  if (!p) {
    p = upstream('/auth/refresh', { method: 'POST', body: JSON.stringify({ refreshToken: rt }) })
      .then(async (res) => ({ ok: res.ok, status: res.status, text: await res.text() }))
      .catch(() => ({ ok: false, status: 503, text: JSON.stringify({ status: 503, code: 'network' }) }))
      .finally(() => setTimeout(() => inflight.delete(rt), 5000));
    inflight.set(rt, p);
  }
  const r = await p;
  if (!r.ok) {
    const out = new NextResponse(r.text, { status: r.status === 503 ? 503 : 401, headers: { 'content-type': 'application/problem+json' } });
    if (r.status !== 503) clearSessionCookies(out);
    return out;
  }
  const tokens = IssuedTokens.parse(parseJson(r.text));
  // Re-decide the session's lifetime on every refresh: a delivery that finished since the
  // last one demotes the cookies back to the browser session.
  const persist = await hasOngoingDelivery(tokens.accessToken);
  const out = NextResponse.json({ ok: true });
  setSessionCookies(out, tokens, persist);
  return out;
}
