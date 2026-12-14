import { NextResponse, type NextRequest } from 'next/server';
import { clearSessionCookies, COOKIE, csrfOk, problemJson, upstream } from '@/server/session';

/** Revokes every session on every device; the others get `session.revoked` over STOMP. */
export async function POST(req: NextRequest) {
  if (!csrfOk(req)) return problemJson(403, 'forbidden', 'CSRF check failed');
  const at = req.cookies.get(COOKIE.access)?.value;
  if (!at) return problemJson(401, 'token_invalid');
  const res = await upstream('/auth/logout-all', { method: 'POST', token: at }).catch(() => null);
  if (res && res.status === 401) return new NextResponse(await res.text(), { status: 401, headers: { 'content-type': 'application/problem+json' } });
  const out = new NextResponse(null, { status: 204 });
  clearSessionCookies(out);
  return out;
}
