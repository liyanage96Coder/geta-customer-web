import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import { parseEnv } from '@/env';
import { apiUrl, clearSessionCookies, COOKIE, csrfOk, deviceLabel, problemJson, setSessionCookies, upstream } from '@/server/session';
import { log } from '@/server/log';
import { serverGet, serverGetOrNull } from '@/server/api';

const req = (method: string, headers: Record<string, string> = {}, cookie?: string) =>
  new NextRequest('http://localhost:3000/api/proxy/x', { method, headers: { ...headers, ...(cookie ? { cookie } : {}) } });

describe('env', () => {
  it('has safe local defaults', () => {
    const e = parseEnv({});
    expect(e.NEXT_PUBLIC_API_MODE).toBe('live');
    expect(e.ALLOW_DEMO).toBe(false);
  });
  it('refuses mock mode and the dev secret in production', () => {
    expect(() => parseEnv({ NODE_ENV: 'production', NEXT_PUBLIC_API_MODE: 'mock' })).toThrow(/mock mode is refused/);
    expect(() => parseEnv({ NODE_ENV: 'production', SESSION_SECRET: 'dev-only-session-secret-change-me-0000000' })).toThrow(/real SESSION_SECRET/);
    expect(parseEnv({ NODE_ENV: 'production', NEXT_PUBLIC_API_MODE: 'mock', ALLOW_DEMO: 'true' }).ALLOW_DEMO).toBe(true);
    expect(() => parseEnv({ APP_URL: 'not a url' })).toThrow(/APP_URL/);
  });
});

describe('session cookies', () => {
  it('sets httpOnly token cookies and a readable signed-in flag', () => {
    const res = NextResponse.json({});
    setSessionCookies(res, { accessToken: 'a', refreshToken: 'r', sessionId: 's', expiresIn: 900, tokenType: 'Bearer' } as never);
    const at = res.cookies.get(COOKIE.access)!;
    expect(at.httpOnly).toBe(true);
    expect(at.sameSite).toBe('lax');
    expect(at.maxAge).toBe(885);
    expect(res.cookies.get(COOKIE.refresh)!.httpOnly).toBe(true);
    expect(res.cookies.get(COOKIE.signedIn)!.httpOnly).toBe(false);
    clearSessionCookies(res);
    expect(res.cookies.get(COOKIE.access)!.maxAge).toBe(0);
  });
});

describe('csrfOk', () => {
  it('lets reads through', () => expect(csrfOk(req('GET'))).toBe(true));
  it('needs a matching double-submit token', () => {
    expect(csrfOk(req('POST', { 'x-csrf-token': 't' }, 'geta_csrf=t'))).toBe(true);
    expect(csrfOk(req('POST', { 'x-csrf-token': 'u' }, 'geta_csrf=t'))).toBe(false);
    expect(csrfOk(req('POST', {}, 'geta_csrf=t'))).toBe(false);
  });
  it('rejects a foreign or broken origin', () => {
    expect(csrfOk(req('POST', { origin: 'https://evil.example', 'x-csrf-token': 't' }, 'geta_csrf=t'))).toBe(false);
    expect(csrfOk(req('POST', { origin: 'nonsense', 'x-csrf-token': 't' }, 'geta_csrf=t'))).toBe(false);
    expect(csrfOk(req('POST', { origin: 'http://localhost:3000', 'x-csrf-token': 't' }, 'geta_csrf=t'))).toBe(true);
  });
});

describe('upstream and helpers', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('adds the bearer, channel and request id, never caching', async () => {
    const f = vi.fn(async (_u: string, _i: RequestInit) => new Response('{}'));
    vi.stubGlobal('fetch', f);
    await upstream('/me', { method: 'POST', body: '{}', token: 'tok', requestId: 'rid' });
    const [url, init] = f.mock.calls[0]!;
    expect(url).toBe(apiUrl('/me'));
    const h = init.headers as Headers;
    expect(h.get('authorization')).toBe('Bearer tok');
    expect(h.get('x-geta-channel')).toBe('web');
    expect(h.get('x-request-id')).toBe('rid');
    expect(h.get('content-type')).toBe('application/json');
    expect(init.cache).toBe('no-store');
  });
  it('writes problem+json', async () => {
    const r = problemJson(403, 'csrf', undefined, 'r1');
    expect(r.status).toBe(403);
    expect(await r.json()).toMatchObject({ code: 'csrf', detail: 'csrf', requestId: 'r1' });
  });
  it('labels devices without storing the user agent', () => {
    expect(deviceLabel(null)).toBe('Web browser');
    expect(deviceLabel('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit Chrome/130 Safari/537')).toBe('Chrome on macOS');
    expect(deviceLabel('Mozilla/5.0 (Windows NT 10.0) Edg/130')).toBe('Edge on Windows');
    expect(deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 18) Safari/604')).toBe('Safari on iOS');
    expect(deviceLabel('Mozilla/5.0 (Linux; Android 14) Firefox/130')).toBe('Firefox on Android');
    expect(deviceLabel('Mozilla/5.0 (X11; Linux x86_64) Chrome/130')).toBe('Chrome on Linux');
    expect(deviceLabel('curl/8')).toBe('Browser');
  });
});

describe('serverGet', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('is for public routes only', async () => {
    await expect(serverGet('profile')).rejects.toThrow(/public routes only/);
  });
  it('maps 404 to null and rethrows other problems', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ code: 'not_found' }), { status: 404 })),
    );
    expect(await serverGetOrNull('outlet', { params: { slugOrId: 'nope' } })).toBeNull();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 500 })),
    );
    await expect(serverGetOrNull('outlet', { params: { slugOrId: 'x' } })).rejects.toMatchObject({ status: 500 });
  });
});

describe('log', () => {
  it('writes one JSON line and redacts PII by key', () => {
    const out = vi.spyOn(console, 'log').mockImplementation(() => {});
    log('info', 'otp sent', { phone: '+94771234567', nested: { fullName: 'Nimali', status: 202 }, list: [{ email: 'a@b' }], amountMinor: 5n });
    const line = JSON.parse(out.mock.calls[0]![0] as string);
    expect(line).toMatchObject({
      severity: 'INFO',
      message: 'otp sent',
      phone: '[redacted]',
      nested: { fullName: '[redacted]', status: 202 },
      list: [{ email: '[redacted]' }],
      amountMinor: '5',
    });
    log('debug', 'hidden');
    expect(out).toHaveBeenCalledTimes(1);
    out.mockRestore();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    log('error', 'boom');
    expect(err).toHaveBeenCalledTimes(1);
    err.mockRestore();
  });
});

describe('telemetry', () => {
  it('reduces paths to routes and drops ids and slugs', async () => {
    const { routeOf } = await import('@/app/api/telemetry/route');
    expect(routeOf('/restaurant/cafe-shaze?item=x')).toBe('/restaurant/[slug]');
    expect(routeOf('/orders/7b0c2f4e-3d1a-4e7e-9f1a-2c3b4d5e6f70')).toBe('/orders/[id]');
    expect(routeOf('/')).toBe('/');
  });
  it('logs vitals and errors without PII, and rejects junk', async () => {
    const { POST } = await import('@/app/api/telemetry/route');
    const out = vi.spyOn(console, 'log').mockImplementation(() => {});
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const post = (b: unknown, headers: Record<string, string> = {}) =>
      POST(
        new Request('http://localhost:3000/api/telemetry', {
          method: 'POST',
          body: typeof b === 'string' ? b : JSON.stringify(b),
          headers: { host: 'localhost:3000', ...headers },
        }),
      );
    expect((await post({ type: 'vital', name: 'LCP', value: 812.4, path: '/orders/abc' })).status).toBe(204);
    expect(JSON.parse(out.mock.calls[0]![0] as string)).toMatchObject({ message: 'web-vital', metric: 'LCP', route: '/orders/[id]' });
    expect((await post({ type: 'error', message: 'Failed for +94 77 123 4567 / a@b.lk', path: '/' })).status).toBe(204);
    const line = JSON.parse(err.mock.calls[0]![0] as string);
    expect(line.message).toBe('Failed for [number] / [email]');
    expect(line['@type']).toMatch(/ReportedErrorEvent/);
    expect((await post('not json')).status).toBe(400);
    expect((await post({ type: 'nope' })).status).toBe(400);
    expect((await post('x'.repeat(9000))).status).toBe(413);
    expect((await post({ type: 'vital', name: 'LCP', value: 1, path: '/' }, { origin: 'https://evil.example' })).status).toBe(403);
    out.mockRestore();
    err.mockRestore();
  });
});
