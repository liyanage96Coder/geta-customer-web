/**
 * The browser's only door to the backend. Attaches the access token from the httpOnly cookie,
 * checks CSRF on mutations, and only forwards paths in the contract's route registry.
 * A 401 is passed back as-is: the client runs the single-flight, cross-tab refresh and retries.
 */
import { randomUUID } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { routes, type RouteDef } from '@/contract/routes';
import { COOKIE, csrfOk, problemJson, upstream } from '@/server/session';
import { log } from '@/server/log';

const patterns = Object.values(routes as Record<string, RouteDef>)
  .filter((r) => !r.path.startsWith('/auth/'))
  .map((r) => ({ method: r.method, re: new RegExp('^' + r.path.replace(/\{\w+\}/g, '[^/]+') + '$'), auth: r.auth }));

async function forward(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const p = '/' + path.map(encodeURIComponent).join('/');
  const match = patterns.find((x) => x.method === req.method && x.re.test(p));
  const requestId = req.headers.get('x-request-id') ?? randomUUID();
  if (!match) return problemJson(404, 'not_found', 'Unknown API path', requestId);
  if (!csrfOk(req)) return problemJson(403, 'forbidden', 'CSRF check failed', requestId);
  const token = req.cookies.get(COOKIE.access)?.value;
  if (match.auth !== 'public' && !token) return problemJson(401, 'token_invalid', 'Sign in again.', requestId);

  const headers: Record<string, string> = {};
  const idem = req.headers.get('idempotency-key');
  if (idem) headers['idempotency-key'] = idem;
  const body = req.method === 'GET' || req.method === 'DELETE' ? await req.text().then((t) => t || undefined) : await req.text();
  const started = Date.now();
  let res: Response;
  try {
    res = await upstream(p + req.nextUrl.search, { method: req.method, headers, ...(body ? { body } : {}), token, requestId });
  } catch (e) {
    log('error', 'upstream unreachable', { path: p, requestId, error: (e as Error).message });
    return problemJson(503, 'network', 'The Geta service is unreachable.', requestId);
  }
  const text = await res.text();
  const upstreamId = res.headers.get('x-request-id') ?? requestId;
  log(res.status >= 500 ? 'error' : 'debug', 'proxy', {
    method: req.method,
    route: match.re.source,
    status: res.status,
    ms: Date.now() - started,
    requestId,
    upstreamRequestId: upstreamId,
  });
  const out = new Headers({
    'content-type': res.headers.get('content-type') ?? 'application/json',
    'x-request-id': upstreamId,
    'cache-control': 'private, no-store',
  });
  const replay = res.headers.get('idempotent-replay');
  if (replay) out.set('idempotent-replay', replay);
  return new Response(res.status === 204 ? null : text, { status: res.status, headers: out });
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
