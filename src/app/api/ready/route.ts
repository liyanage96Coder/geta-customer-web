import { env } from '@/env';
import { apiUrl } from '@/server/session';

export const dynamic = 'force-dynamic';

/** Readiness: the backend is reachable. Skipped in mock mode. */
export async function GET() {
  if (env().NEXT_PUBLIC_API_MODE === 'mock') return Response.json({ status: 'ok', mode: 'mock' });
  try {
    const res = await fetch(apiUrl('/offers'), { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    return Response.json({ status: res.ok ? 'ok' : 'degraded', api: res.status }, { status: res.ok ? 200 : 503 });
  } catch {
    return Response.json({ status: 'down', api: 'unreachable' }, { status: 503 });
  }
}
