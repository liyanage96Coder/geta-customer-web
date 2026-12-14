import { NextResponse, type NextRequest } from 'next/server';
import { IssuedTokens } from '@/contract/schemas';
import { parseJson } from '@/lib/api/json';
import { csrfOk, deviceLabel, hasOngoingDelivery, problemJson, setSessionCookies, upstream } from '@/server/session';

export async function POST(req: NextRequest) {
  if (!csrfOk(req)) return problemJson(403, 'forbidden', 'CSRF check failed');
  const { phone, code } = (await req.json().catch(() => ({}))) as { phone?: string; code?: string };
  const res = await upstream('/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify({
      phone: phone ?? '',
      code: code ?? '',
      audience: 'customer',
      device: { platform: 'web', label: deviceLabel(req.headers.get('user-agent')) },
    }),
  }).catch(() => null);
  if (!res) return problemJson(503, 'network');
  const text = await res.text();
  if (!res.ok) return new NextResponse(text, { status: res.status, headers: { 'content-type': 'application/problem+json' } });
  const tokens = IssuedTokens.parse(parseJson(text));
  const out = NextResponse.json({ userId: tokens.userId, isNewCustomer: tokens.isNewCustomer ?? false, sessionId: tokens.sessionId ?? null });
  setSessionCookies(out, tokens, await hasOngoingDelivery(tokens.accessToken));
  return out;
}
