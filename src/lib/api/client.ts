/**
 * The browser's typed API client. Every call is named by its route in the contract registry,
 * goes through /api/proxy (the browser never sees a token), parses money as bigint, and is
 * validated against the contract schema. Problems become `ApiError`.
 */
import type { z } from 'zod';
import { routes, type RouteDef, type RouteId, type ResponseOf } from '@/contract/routes';
import { ApiError } from '@/lib/problems';
import { csrfHeaders } from './csrf';
import { parseJson, stringifyJson } from './json';
import { refreshSession } from './refresh';
import { authEvents } from './events';

export interface CallOptions {
  params?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  idempotencyKey?: string;
  signal?: AbortSignal;
}

export function buildPath(def: RouteDef, o: CallOptions = {}) {
  let p = def.path.replace(/\{(\w+)\}/g, (_m, k: string) => {
    const v = o.params?.[k];
    if (v === undefined) throw new Error(`Missing path param ${k} for ${def.id}`);
    return encodeURIComponent(v);
  });
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(o.query ?? {})) if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  const s = qs.toString();
  if (s) p += '?' + s;
  return p;
}

export async function toApiError(res: Response): Promise<ApiError> {
  const text = await res.text().catch(() => '');
  let body: Record<string, unknown> = {};
  try {
    body = (parseJson(text) as Record<string, unknown>) ?? {};
  } catch {
    /* not JSON */
  }
  return new ApiError({
    status: res.status,
    code: typeof body.code === 'string' ? body.code : res.status >= 500 ? 'internal' : 'unknown',
    detail: typeof body.detail === 'string' ? body.detail : undefined,
    requestId: (typeof body.requestId === 'string' ? body.requestId : undefined) ?? res.headers.get('x-request-id') ?? undefined,
    details: (body.details as Record<string, unknown> | undefined) ?? undefined,
  });
}

export function validate<T>(schema: z.ZodType<T> | undefined, data: unknown, id: string): T {
  if (!schema) return data as T;
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  if (process.env.NODE_ENV !== 'production') throw new Error(`Response for ${id} broke the contract: ${r.error.message}`);
  console.warn('[api] contract mismatch', id, r.error.issues.slice(0, 3));
  return data as T;
}

export type Fetcher = (input: string, init: RequestInit) => Promise<Response>;
let fetcher: Fetcher = (i, init) => fetch(i, init);
/** Tests point the client at MSW or a mock server. */
export function setFetcher(f: Fetcher) {
  fetcher = f;
}
let base = '/api/proxy';
export function setBase(b: string) {
  base = b;
}

export async function call<K extends RouteId>(id: K, o: CallOptions = {}): Promise<ResponseOf<K>> {
  const def = routes[id] as RouteDef;
  if (def.idempotent && !o.idempotencyKey) throw new Error(`${id} needs an Idempotency-Key`);
  const url = base + buildPath(def, o);
  const init = (): RequestInit => ({
    method: def.method,
    credentials: 'same-origin',
    headers: {
      accept: 'application/json',
      ...(o.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(def.method !== 'GET' ? csrfHeaders() : {}),
      ...(o.idempotencyKey ? { 'idempotency-key': o.idempotencyKey } : {}),
    },
    ...(o.body !== undefined ? { body: stringifyJson(o.body) } : {}),
    ...(o.signal ? { signal: o.signal } : {}),
  });
  let res: Response;
  try {
    res = await fetcher(url, init());
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError({ status: 0, code: 'network' });
  }
  if (res.status === 401 && def.auth !== 'public') {
    const ok = await refreshSession();
    if (ok) res = await fetcher(url, init());
    if (!ok || res.status === 401) {
      authEvents.emit('signed-out', { reason: 'expired' });
      throw await toApiError(res);
    }
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as ResponseOf<K>;
  const text = await res.text();
  return validate(def.response as z.ZodType<ResponseOf<K>> | undefined, parseJson(text), id);
}

/** A fresh key per user intent (one checkout, one booking). Reuse it on retries of the same intent. */
export const newIdempotencyKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
