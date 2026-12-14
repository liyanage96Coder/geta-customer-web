import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPath, call, newIdempotencyKey, setBase, setFetcher, toApiError, validate } from '@/lib/api/client';
import { csrfHeaders, readCookie } from '@/lib/api/csrf';
import { authEvents } from '@/lib/api/events';
import { __resetRefreshState } from '@/lib/api/refresh';
import { routes, type RouteDef } from '@/contract/routes';
import { ApiError } from '@/lib/problems';
import { z } from 'zod';

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

describe('buildPath', () => {
  it('fills and encodes path params and drops empty query values', () => {
    const def = { ...(routes.order as RouteDef) };
    expect(buildPath(def, { params: { orderId: 'a b' }, query: { x: 1, y: '', z: null, w: undefined, ok: true } })).toBe(
      `${def.path.replace('{orderId}', 'a%20b')}?x=1&ok=true`,
    );
  });
  it('refuses a missing param', () => {
    expect(() => buildPath(routes.order as RouteDef)).toThrow(/Missing path param orderId/);
  });
});

describe('toApiError', () => {
  it('reads a problem body', async () => {
    const e = await toApiError(json(409, { code: 'quote_expired', detail: 'Prices changed', requestId: 'r1', details: { a: 1 } }));
    expect(e).toMatchObject({ status: 409, code: 'quote_expired', detail: 'Prices changed', requestId: 'r1' });
  });
  it('falls back for non-JSON bodies', async () => {
    const e = await toApiError(new Response('<html>', { status: 502, headers: { 'x-request-id': 'r2' } }));
    expect(e).toMatchObject({ status: 502, code: 'internal', requestId: 'r2' });
    expect((await toApiError(new Response('', { status: 418 }))).code).toBe('unknown');
  });
});

describe('validate', () => {
  it('passes through without a schema and throws on a broken contract outside production', () => {
    expect(validate(undefined, { a: 1 }, 'x')).toEqual({ a: 1 });
    expect(() => validate(z.object({ a: z.string() }), { a: 1 }, 'x')).toThrow(/broke the contract/);
  });
  it('only warns in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(validate(z.object({ a: z.string() }), { a: 1 }, 'x')).toEqual({ a: 1 });
    expect(warn).toHaveBeenCalled();
    vi.unstubAllEnvs();
    warn.mockRestore();
  });
});

describe('call', () => {
  const calls: { url: string; init: RequestInit }[] = [];
  let replies: (Response | Error)[] = [];
  beforeEach(() => {
    calls.length = 0;
    replies = [];
    __resetRefreshState();
    setBase('/api/proxy');
    setFetcher(async (url, init) => {
      calls.push({ url, init });
      const r = replies.shift();
      if (!r) throw new Error('no reply queued');
      if (r instanceof Error) throw r;
      return r;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('GETs through the proxy and parses money as bigint', async () => {
    replies.push(json(200, { live: true, balanceMinor: 125000 }));
    const r = await call('wallet');
    expect(calls[0]!.url).toBe('/api/proxy' + routes.wallet.path);
    expect(calls[0]!.init.method).toBe('GET');
    expect(r.balanceMinor).toBe(125000n);
  });

  it('demands an Idempotency-Key on idempotent routes and sends it', async () => {
    await expect(call('phoneChangeRequest', { body: { phone: '+94770000000' } })).rejects.toThrow(/Idempotency-Key/);
    replies.push(json(202, { status: 'sent', expiresInSeconds: 300, resendAfterSeconds: 30 }));
    const r = await call('phoneChangeRequest', { body: { phone: '+94770000000' }, idempotencyKey: 'k1' });
    expect(r.status).toBe('sent');
    const h = calls[0]!.init.headers as Record<string, string>;
    expect(h['idempotency-key']).toBe('k1');
    expect(h['content-type']).toBe('application/json');
  });

  it('returns undefined for 204', async () => {
    replies.push(new Response(null, { status: 204 }));
    expect(await call('revokeSession', { params: { id: 's1' } })).toBeUndefined();
  });

  it('turns a network failure into ApiError(network) and rethrows aborts', async () => {
    replies.push(new TypeError('fetch failed'));
    await expect(call('offers')).rejects.toMatchObject({ code: 'network', status: 0 });
    const abort = new Error('aborted');
    abort.name = 'AbortError';
    replies.push(abort);
    await expect(call('offers')).rejects.toBe(abort);
  });

  it('refreshes once on 401 and retries', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 204 })),
    );
    replies.push(json(401, { code: 'unauthorized' }), new Response(null, { status: 204 }));
    expect(await call('revokeSession', { params: { id: 's1' } })).toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  it('signs out when the refresh fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 401 })),
    );
    const seen: string[] = [];
    const off = authEvents.on('signed-out', (e) => seen.push(e.reason));
    replies.push(json(401, { code: 'unauthorized' }));
    await expect(call('revokeSession', { params: { id: 's1' } })).rejects.toBeInstanceOf(ApiError);
    expect(seen).toEqual(['expired']);
    off();
  });

  it('throws problems as ApiError', async () => {
    replies.push(json(422, { code: 'validation_failed', details: { fields: { phone: 'bad' } } }));
    await expect(call('phoneChangeRequest', { body: { phone: 'x' }, idempotencyKey: 'k' })).rejects.toMatchObject({ code: 'validation_failed' });
  });
});

describe('csrf and keys', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('reads the double-submit cookie when there is a document', () => {
    expect(readCookie('geta_csrf')).toBeNull();
    expect(csrfHeaders()).toEqual({});
    vi.stubGlobal('document', { cookie: 'a=1; geta_csrf=t%2Bk' });
    expect(csrfHeaders()).toEqual({ 'x-csrf-token': 't+k' });
  });
  it('makes unique idempotency keys', () => {
    expect(newIdempotencyKey()).not.toBe(newIdempotencyKey());
  });
});
