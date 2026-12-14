'use client';
/**
 * Places Autocomplete (New) with one session token per address entry, plus a draggable pin to
 * confirm the door. Only rendered when a browser Maps key is configured.
 */
import { AdvancedMarker, APIProvider, Map, useMapsLibrary } from '@vis.gl/react-google-maps';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useConfig } from '@/components/providers/config';

interface Props {
  apiKey: string;
  pin: { lat: number; lng: number } | null;
  onPin: (p: { lat: number; lng: number }) => void;
  onPlace: (p: { line1: string; area: string | null; lat: number; lng: number }) => void;
  line1: string;
  setLine1: (s: string) => void;
}

const COLOMBO = { lat: 6.8935, lng: 79.8737 };

export function PinPicker(p: Props) {
  const { mapIdLight, mapIdDark } = useConfig();
  const dark = typeof window !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark';
  const [failed, setFailed] = useState(false);
  return (
    <APIProvider apiKey={p.apiKey} libraries={['places', 'marker']} onError={() => setFailed(true)}>
      <Autocomplete {...p} />
      {failed ? (
        <p className="hint">Map unavailable. Type the address and pick the area below.</p>
      ) : (
        <div className="f">
          Confirm the pin on your door
          <div className="map" style={{ aspectRatio: '16/10' }}>
            <Map
              mapId={(dark ? mapIdDark : mapIdLight) ?? 'DEMO_MAP_ID'}
              defaultCenter={p.pin ?? COLOMBO}
              center={p.pin ?? undefined}
              defaultZoom={15}
              gestureHandling="greedy"
              disableDefaultUI
              onClick={(e) => e.detail.latLng && p.onPin(e.detail.latLng)}
            >
              {p.pin ? (
                <AdvancedMarker
                  position={p.pin}
                  draggable
                  onDragEnd={(e) => {
                    const ll = e.latLng;
                    if (ll) p.onPin({ lat: ll.lat(), lng: ll.lng() });
                  }}
                  title="Your door"
                />
              ) : null}
            </Map>
          </div>
        </div>
      )}
    </APIProvider>
  );
}

function Autocomplete({ onPlace, line1, setLine1 }: Props) {
  const places = useMapsLibrary('places');
  const token = useMemo(() => (places ? new places.AutocompleteSessionToken() : null), [places]);
  const [items, setItems] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!places || !token || line1.trim().length < 3 || !open) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      places.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: line1, sessionToken: token, includedRegionCodes: ['lk'], locationBias: COLOMBO })
        .then((r) => setItems(r.suggestions.slice(0, 5)))
        .catch(() => setItems([]));
    }, 250);
  }, [places, token, line1, open]);

  return (
    <div className="f" style={{ position: 'relative' }}>
      <label htmlFor="addr-line1">Street and number</label>
      <input
        id="addr-line1"
        className="in"
        value={line1}
        onChange={(e) => {
          setLine1(e.target.value);
          setOpen(true);
        }}
        placeholder="24/3 Pagoda Rd"
        autoComplete="off"
        role="combobox"
        aria-expanded={open && items.length > 0}
        aria-controls="addr-suggest"
        required
      />
      {open && items.length > 0 ? (
        <ul
          id="addr-suggest"
          role="listbox"
          className="card"
          style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 5, padding: 6, margin: 0, listStyle: 'none' }}
        >
          {items.map((s, i) => (
            <li key={i}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                className="btn g0 w"
                style={{ justifyContent: 'flex-start' }}
                onClick={async () => {
                  const place = s.placePrediction?.toPlace();
                  if (!place) return;
                  await place.fetchFields({ fields: ['location', 'addressComponents', 'displayName'] });
                  const loc = place.location;
                  const area = place.addressComponents?.find((c) => c.types.includes('sublocality') || c.types.includes('locality'))?.longText ?? null;
                  if (loc) onPlace({ line1: s.placePrediction?.mainText?.text ?? line1, area, lat: loc.lat(), lng: loc.lng() });
                  setOpen(false);
                }}
              >
                {s.placePrediction?.text.text}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
