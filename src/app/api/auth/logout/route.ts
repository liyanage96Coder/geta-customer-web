import { NextResponse, type NextRequest } from 'next/server';
import { clearSessionCookies, COOKIE, csrfOk, problemJson, upstream } from '@/server/session';

/** Sign-out calls the backend (revokes this device's refresh family) and clears the cookies. */
export async function POST(req: NextRequest) {
  if (!csrfOk(req)) return problemJson(403, 'forbidden', 'CSRF check failed');
  const rt = req.cookies.get(COOKIE.refresh)?.value;
  await upstream('/auth/logout', { method: 'POST', body: JSON.stringify(rt ? { refreshToken: rt } : {}) }).catch(() => null);
  const out = new NextResponse(null, { status: 204 });
  clearSessionCookies(out);
  return out;
}
