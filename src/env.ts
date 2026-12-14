/**
 * Environment contract, validated with Zod at boot (instrumentation.ts) and on first use.
 * Fails fast with a readable list of problems. Only NEXT_PUBLIC_* values may reach the browser;
 * the public subset is passed to the client at runtime via `publicConfig()` so one image serves
 * staging and production.
 */
import { z } from 'zod';

const bool = z
  .enum(['true', 'false'])
  .default('false')
  .transform((v) => v === 'true');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    APP_URL: z.string().url().default('http://localhost:3000'),
    API_BASE_URL: z.string().url().default('http://localhost:8080/api/v1'),
    WS_URL: z.string().default('ws://localhost:8080/ws'),
    NEXT_PUBLIC_API_MODE: z.enum(['live', 'mock']).default('live'),
    ALLOW_DEMO: bool,
    SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters').default('dev-only-session-secret-change-me-0000000'),
    COOKIE_DOMAIN: z.string().optional(),
    NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY: z.string().optional(),
    NEXT_PUBLIC_GOOGLE_MAP_ID_LIGHT: z.string().optional(),
    NEXT_PUBLIC_GOOGLE_MAP_ID_DARK: z.string().optional(),
    GOOGLE_MAPS_SERVER_KEY: z.string().optional(),
    PAYMENT_PROVIDER: z.enum(['mock', 'gateway']).default('mock'),
    NEXT_PUBLIC_PAYMENT_HOSTS: z.string().optional(),
    NEXT_PUBLIC_SITE_URL: z.string().url().default('http://localhost:3000'),
    SENTRY_DSN: z.string().optional(),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  })
  .superRefine((e, ctx) => {
    if (e.NODE_ENV === 'production' && e.NEXT_PUBLIC_API_MODE === 'mock' && !e.ALLOW_DEMO) {
      ctx.addIssue({ code: 'custom', path: ['NEXT_PUBLIC_API_MODE'], message: 'mock mode is refused in production unless ALLOW_DEMO=true' });
    }
    if (e.NODE_ENV === 'production' && !e.ALLOW_DEMO && e.SESSION_SECRET.startsWith('dev-only')) {
      ctx.addIssue({ code: 'custom', path: ['SESSION_SECRET'], message: 'set a real SESSION_SECRET in production (Secret Manager)' });
    }
  });

export type Env = z.infer<typeof schema>;
let cached: Env | null = null;

export function parseEnv(source: Record<string, string | undefined> = process.env): Env {
  const clean = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== undefined && v !== ''));
  const r = schema.safeParse(clean);
  if (!r.success) {
    const lines = r.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment:\n${lines}`);
  }
  return r.data;
}

export function env(): Env {
  cached ??= parseEnv();
  return cached;
}

export interface PublicConfig {
  apiMode: 'live' | 'mock';
  wsUrl: string | null;
  mapsKey: string | null;
  mapIdLight: string | null;
  mapIdDark: string | null;
  siteUrl: string;
  paymentProvider: 'mock' | 'gateway';
  paymentHosts: string[];
}

export function publicConfig(): PublicConfig {
  const e = env();
  return {
    apiMode: e.NEXT_PUBLIC_API_MODE,
    wsUrl: e.NEXT_PUBLIC_API_MODE === 'mock' ? null : e.WS_URL,
    mapsKey: e.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY ?? null,
    mapIdLight: e.NEXT_PUBLIC_GOOGLE_MAP_ID_LIGHT ?? null,
    mapIdDark: e.NEXT_PUBLIC_GOOGLE_MAP_ID_DARK ?? null,
    siteUrl: e.NEXT_PUBLIC_SITE_URL,
    paymentProvider: e.PAYMENT_PROVIDER,
    paymentHosts: (e.NEXT_PUBLIC_PAYMENT_HOSTS ?? '')
      .split(',')
      .map((h) => h.trim())
      .filter(Boolean),
  };
}
