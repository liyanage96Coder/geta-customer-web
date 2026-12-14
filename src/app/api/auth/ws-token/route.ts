import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE } from '@/server/session';

/**
 * The token for the STOMP CONNECT frame. The backend authenticates sockets with the (15-minute)
 * access token, so this hands it to the tab that is opening the socket, never to other origins.
 * 401 tells the client to refresh first. Guests get `{ token: null }` (public topics only).
 */
export function GET(req: NextRequest) {
  const at = req.cookies.get(COOKIE.access)?.value;
  const rt = req.cookies.get(COOKIE.refresh)?.value;
  if (!at && rt) return NextResponse.json({ status: 401, code: 'token_invalid' }, { status: 401 });
  return NextResponse.json({ token: at ?? null }, { headers: { 'cache-control': 'no-store' } });
}
