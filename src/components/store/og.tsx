/** Open Graph card for a store link shared on WhatsApp, Facebook, etc. Rendered by next/og. */
import { ImageResponse } from 'next/og';
import type { Kind } from '@/lib/paths';
import { serverGetOrNull } from '@/server/api';

export const ogSize = { width: 1200, height: 630 };

export async function storeOgImage(kind: Kind, slug: string) {
  const o = await serverGetOrNull('outlet', { params: { slugOrId: slug }, revalidate: 300 });
  const ok = o && o.storefrontKind === kind;
  const name = ok ? o.name : 'Geta';
  const sub = ok ? [o.area, o.city].filter(Boolean).join(', ') : 'Groceries, food and table bookings near you';
  const line = ok
    ? kind === 'market'
      ? 'Order groceries on Geta'
      : o.hasReservations
        ? 'Order food or book a table on Geta'
        : 'Order food on Geta'
    : 'No commission, ever.';
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 72,
        background: '#fff8f3',
        color: '#1b1714',
        fontFamily: 'sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <div
          style={{
            width: 72,
            height: 72,
            borderRadius: 18,
            background: '#ff6a13',
            color: '#fff',
            fontSize: 50,
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          g
        </div>
        <div style={{ fontSize: 44, fontWeight: 800 }}>geta</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 76, fontWeight: 800, letterSpacing: -2 }}>{name}</div>
        {sub ? <div style={{ fontSize: 36, color: '#6e6860' }}>{sub}</div> : null}
      </div>
      <div style={{ fontSize: 32, color: '#c2410c', fontWeight: 700 }}>{line}</div>
    </div>,
    ogSize,
  );
}
