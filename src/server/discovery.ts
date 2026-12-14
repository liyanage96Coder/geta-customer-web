/** Where server-rendered discovery is centred: the coarse geta_loc cookie, or central Colombo. */
import 'server-only';
import { cookies } from 'next/headers';
import { LOC_COOKIE, parseLocCookie, type LocPoint } from '@/lib/location';

export const COLOMBO: LocPoint = { lat: 6.9022, lng: 79.8612, label: 'Colombo' };

export async function discoveryPoint(): Promise<{ point: LocPoint; located: boolean }> {
  const c = await cookies();
  const p = parseLocCookie(c.get(LOC_COOKIE)?.value);
  return p ? { point: p, located: true } : { point: COLOMBO, located: false };
}
