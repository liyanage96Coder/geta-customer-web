/**
 * Web Vitals and browser errors, sent with navigator.sendBeacon. Written as structured logs:
 * errors in the shape Cloud Error Reporting picks up, vitals as plain metrics. No PII: paths are
 * reduced to their route pattern, query strings and messages are trimmed, nothing about the user.
 */
import { z } from 'zod';
import { log } from '@/server/log';

const MAX_BODY = 8_000;
const Vital = z.object({
  type: z.literal('vital'),
  name: z.enum(['LCP', 'CLS', 'INP', 'FCP', 'TTFB', 'FID']),
  value: z.number(),
  rating: z.string().max(20).optional(),
  path: z.string().max(200),
});
const ClientError = z.object({
  type: z.literal('error'),
  message: z.string().max(500),
  stack: z.string().max(4000).optional(),
  path: z.string().max(200),
  digest: z.string().max(100).optional(),
});
const Body = z.discriminatedUnion('type', [Vital, ClientError]);

/** "/orders/7b0c…" → "/orders/[id]": ids and slugs never reach the logs. */
export function routeOf(path: string): string {
  const p = path.split('?')[0]!.split('#')[0]!;
  return (
    p
      .replace(/\/(market|restaurant)\/[^/]+/, '/$1/[slug]')
      .replace(/\/orders\/[^/]+/, '/orders/[id]')
      .replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, '[id]') || '/'
  );
}

const scrubText = (s: string) => s.replace(/\+?\d[\d\s-]{7,}\d/g, '[number]').replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]');

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (origin && host && new URL(origin).host !== host) return new Response(null, { status: 403 });
  const text = await req.text();
  if (text.length > MAX_BODY) return new Response(null, { status: 413 });
  let parsed;
  try {
    parsed = Body.safeParse(JSON.parse(text));
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!parsed.success) return new Response(null, { status: 400 });
  const b = parsed.data;
  if (b.type === 'vital') log('info', 'web-vital', { metric: b.name, value: Math.round(b.value * 1000) / 1000, rating: b.rating, route: routeOf(b.path) });
  else
    log('error', scrubText(b.message), {
      '@type': 'type.googleapis.com/google.devtools.clouderrorreporting.v1beta1.ReportedErrorEvent',
      source: 'browser',
      route: routeOf(b.path),
      digest: b.digest,
      stack_trace: b.stack ? scrubText(b.stack) : undefined,
    });
  return new Response(null, { status: 204 });
}
