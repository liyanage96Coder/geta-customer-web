/**
 * Per-request security: a fresh CSP nonce (which makes HTML dynamic, so pages are not
 * CDN-cached; see docs/DESIGN.md), the readable geta_csrf double-submit cookie, and in mock
 * mode the /__mock pages served from the in-process mock.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/env';

function origin(u: string) {
  try {
    const x = new URL(u);
    return `${x.protocol}//${x.host}`;
  } catch {
    return '';
  }
}

export function csp(nonce: string) {
  const e = env();
  const dev = e.NODE_ENV === 'development';
  const ws = e.NEXT_PUBLIC_API_MODE === 'live' ? origin(e.WS_URL) : '';
  const api = e.NEXT_PUBLIC_API_MODE === 'live' ? origin(e.API_BASE_URL) : ''; // images from the mock server / CDN
  const maps = 'https://maps.googleapis.com https://maps.gstatic.com https://places.googleapis.com';
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", // Radix and Maps set inline styles
    `img-src 'self' blob: data: https: ${api}`.trim(),
    "font-src 'self' https://fonts.gstatic.com",
    `connect-src 'self' ${ws} ${maps}${dev ? ' ws://localhost:* ws://127.0.0.1:*' : ''}`.replace(/\s+/g, ' ').trim(),
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(e.APP_URL.startsWith('https:') ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

export function proxy(req: NextRequest) {
  const e = env();
  const { pathname } = req.nextUrl;

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = csp(nonce);
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('content-security-policy', policy);

  if (!req.cookies.get('geta_csrf')?.value) {
    const token = Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString('base64url');
    res.cookies.set('geta_csrf', token, {
      path: '/',
      sameSite: 'lax',
      secure: e.APP_URL.startsWith('https:'),
      httpOnly: false,
      ...(e.COOKIE_DOMAIN ? { domain: e.COOKIE_DOMAIN } : {}),
    });
  }
  return res;
}

export const config = {
  matcher: [
    {
      source: '/((?!_next/static|_next/image|images/|fonts/|favicon|icons/|manifest.webmanifest|sw.js|robots.txt|sitemap.xml).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
