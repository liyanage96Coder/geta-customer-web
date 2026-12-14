/**
 * Server-side (RSC) reads of public data, anonymous and cacheable. Signed-in data is never
 * fetched here, so it can never be cached publicly.
 */
import 'server-only';
import type { z } from 'zod';
import { routes, type RouteDef, type RouteId, type ResponseOf } from '@/contract/routes';
import { buildPath, toApiError, validate, type CallOptions } from '@/lib/api/client';
import { parseJson } from '@/lib/api/json';
import { apiUrl } from './session';

export async function serverGet<K extends RouteId>(id: K, o: CallOptions & { revalidate?: number; tags?: string[] } = {}): Promise<ResponseOf<K>> {
  const def = routes[id] as RouteDef;
  if (def.auth !== 'public') throw new Error(`serverGet is for public routes only (${id})`);
  const res = await fetch(apiUrl(buildPath(def, o)), {
    headers: { accept: 'application/json', 'x-geta-channel': 'web' },
    next: { revalidate: o.revalidate ?? 30, ...(o.tags ? { tags: o.tags } : {}) },
  });
  if (!res.ok) throw await toApiError(res);
  return validate(def.response as z.ZodType<ResponseOf<K>> | undefined, parseJson(await res.text()), id);
}

/** null on 404, throws otherwise. */
export async function serverGetOrNull<K extends RouteId>(id: K, o: CallOptions & { revalidate?: number } = {}): Promise<ResponseOf<K> | null> {
  try {
    return await serverGet(id, o);
  } catch (e) {
    if ((e as { status?: number }).status === 404) return null;
    throw e;
  }
}
