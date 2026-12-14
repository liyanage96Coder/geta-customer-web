import { NextResponse, type NextRequest } from 'next/server';
import { csrfOk, problemJson, upstream } from '@/server/session';

export async function POST(req: NextRequest) {
  if (!csrfOk(req)) return problemJson(403, 'forbidden', 'CSRF check failed');
  const { phone } = (await req.json().catch(() => ({}))) as { phone?: string };
  const res = await upstream('/auth/otp/request', { method: 'POST', body: JSON.stringify({ phone: phone ?? '', audience: 'customer' }) }).catch(() => null);
  if (!res) return problemJson(503, 'network');
  return new NextResponse(await res.text(), { status: res.status, headers: { 'content-type': res.headers.get('content-type') ?? 'application/json' } });
}
