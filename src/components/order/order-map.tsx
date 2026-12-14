'use client';
/**
 * The live map for Geta deliveries (tracked: true). Never rendered for in-house deliveries.
 * Uses Google Maps when a browser key and map id are configured; otherwise a schematic route
 * drawn from the same coordinates, so dev and demo work offline.
 */
import { AdvancedMarker, APIProvider, Map } from '@vis.gl/react-google-maps';
import { useConfig } from '@/components/providers/config';

type P = { lat: number; lng: number };

export function OrderMap({ store, drop, rider }: { store: P | null; drop: P | null; rider: P | null }) {
  const cfg = useConfig();
  const pts = [store, drop, rider].filter(Boolean) as P[];
  if (!pts.length) return null;
  if (cfg.mapsKey && cfg.mapIdLight) {
    const c = pts.reduce((a, p) => ({ lat: a.lat + p.lat / pts.length, lng: a.lng + p.lng / pts.length }), { lat: 0, lng: 0 });
    return (
      <div className="map" data-testid="order-map">
        <APIProvider apiKey={cfg.mapsKey}>
          <Map
            mapId={cfg.mapIdLight}
            defaultCenter={c}
            defaultZoom={13}
            disableDefaultUI
            gestureHandling="cooperative"
            style={{ width: '100%', height: '100%' }}
          >
            {store ? <AdvancedMarker position={store} title="Store" /> : null}
            {drop ? <AdvancedMarker position={drop} title="You" /> : null}
            {rider ? <AdvancedMarker position={rider} title="Rider" /> : null}
          </Map>
        </APIProvider>
      </div>
    );
  }
  // Schematic fallback: project the points into a 100×56 box.
  const lats = pts.map((p) => p.lat);
  const lngs = pts.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const span = Math.max(maxLat - minLat, maxLng - minLng, 0.005);
  const xy = (p: P) => ({ x: 14 + ((p.lng - minLng) / span) * 72, y: 46 - ((p.lat - minLat) / span) * 36 });
  const s = store ? xy(store) : null;
  const d = drop ? xy(drop) : null;
  const r = rider ? xy(rider) : null;
  return (
    <div className="map" data-testid="order-map">
      <svg
        className="route"
        viewBox="0 0 100 56"
        role="img"
        aria-label={rider ? 'Map: your rider’s position between the store and you' : 'Map: route from the store to you'}
      >
        <rect width="100" height="56" style={{ fill: 'var(--panel)' }} />
        <path d="M0 17 L100 21 M0 39 L100 35 M30 0 L26 56 M64 0 L70 56" style={{ fill: 'none', stroke: 'var(--bg)', strokeWidth: 2.4 }} />
        {s && d ? <line x1={s.x} y1={s.y} x2={d.x} y2={d.y} style={{ stroke: 'var(--accent)', strokeWidth: 0.5, strokeDasharray: '1.2 1' }} /> : null}
        {s ? (
          <g>
            <rect x={s.x - 2.4} y={s.y - 2.4} width="4.8" height="4.8" rx="1.2" style={{ fill: 'var(--ink)' }} />
            <text x={s.x} y={s.y + 5.6} textAnchor="middle" style={{ fill: 'var(--ink)', fontSize: 2.4, fontWeight: 800 }}>
              Store
            </text>
          </g>
        ) : null}
        {d ? (
          <g>
            <circle cx={d.x} cy={d.y} r="2.2" style={{ fill: 'none', stroke: 'var(--accent-ink)', strokeWidth: 0.7 }} />
            <text x={d.x} y={d.y + 5.6} textAnchor="middle" style={{ fill: 'var(--ink)', fontSize: 2.4, fontWeight: 800 }}>
              You
            </text>
          </g>
        ) : null}
        {r ? (
          <circle
            data-testid="rider-dot"
            cx={r.x}
            cy={r.y}
            r="2.4"
            style={{ fill: 'var(--accent)', stroke: 'var(--bg)', strokeWidth: 0.7, transition: 'cx 1.5s linear, cy 1.5s linear' }}
          />
        ) : null}
      </svg>
    </div>
  );
}
