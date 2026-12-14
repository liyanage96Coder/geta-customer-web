'use client';
/**
 * Address entry: label, street (Places Autocomplete), a pin to confirm on the map, area and
 * directions for the rider. Without a Maps key it falls back to a plain form with the area's
 * approximate location, so local testing still works.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { Sheet } from '@/components/ui/sheet';
import { toast, toastError } from '@/components/ui/toast';
import { useConfig } from '@/components/providers/config';
import { call } from '@/lib/api/client';
import { useAuth } from '@/lib/auth-store';
import { useAddresses } from '@/lib/hooks';
import { useLocation } from '@/lib/location';
import { fieldErrors, isApiError } from '@/lib/problems';
import { qk } from '@/lib/query-keys';
import { useUI } from '@/lib/ui-store';
import { PinPicker } from './pin-picker';
import { radioArrows } from '@/lib/radio-keys';

/** Area centroids, only used when there is no Maps key (the fallback form). */
export const AREA_POINTS: Record<string, [number, number]> = {
  Nugegoda: [6.8649, 79.8997],
  Mirihana: [6.872, 79.907],
  Pannipitiya: [6.8466, 79.9481],
  Boralesgamuwa: [6.8414, 79.9015],
  Kirulapone: [6.879, 79.877],
  Wellawatte: [6.8746, 79.8607],
  Battaramulla: [6.899, 79.918],
  Rajagiriya: [6.9097, 79.895],
  Maharagama: [6.848, 79.9265],
  Kotte: [6.8905, 79.902],
  Nawala: [6.8935, 79.888],
  Dehiwala: [6.8511, 79.865],
  Kollupitiya: [6.91, 79.851],
  Thimbirigasyaya: [6.895, 79.868],
};

export function NewAddressSheet({ onDone }: { onDone: () => void }) {
  const { mapsKey } = useConfig();
  const signedIn = useAuth((s) => s.signedIn);
  const setGuest = useLocation((s) => s.setGuest);
  const setPoint = useLocation((s) => s.setPoint);
  const qc = useQueryClient();
  const [label, setLabel] = useState('Home');
  const [line1, setLine1] = useState('');
  const [area, setArea] = useState('Nugegoda');
  const [notes, setNotes] = useState('');
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: async () => {
      const point = pin ?? (mapsKey ? null : { lat: AREA_POINTS[area]![0], lng: AREA_POINTS[area]![1] });
      if (!point) throw Object.assign(new Error('pin'), { fields: { lat: 'Drop the pin on your door' } });
      if (!signedIn) {
        setGuest({ label, line1, area, lat: point.lat, lng: point.lng, deliveryNotes: notes });
        setPoint({ lat: point.lat, lng: point.lng, label, area, addressId: null });
        return;
      }
      const a = await call('addAddress', {
        body: { label, line1, area, city: 'Colombo', lat: point.lat, lng: point.lng, ...(notes ? { deliveryNotes: notes } : {}), isDefault: true },
      });
      setPoint({ lat: a.lat, lng: a.lng, label: a.label ?? label, area: a.area, addressId: a.id });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.addresses });
      await qc.invalidateQueries({ queryKey: ['outlets'] });
      await qc.invalidateQueries({ queryKey: ['quote'] });
      toast('Address saved. Fees and times now use it.');
      onDone();
    },
    onError: (e: unknown) => {
      const f = (e as { fields?: Record<string, string> }).fields ?? (isApiError(e) ? fieldErrors(e) : {});
      if (Object.keys(f).length) setErrors(f);
      else toastError(e);
    },
  });

  return (
    <Sheet open onOpenChange={(o) => !o && onDone()} title="Where are we delivering?">
      <form
        className="sec"
        onSubmit={(e) => {
          e.preventDefault();
          setErrors({});
          save.mutate();
        }}
      >
        <div className="f" role="radiogroup" onKeyDown={radioArrows} aria-label="Label">
          Label
          <div className="chips">
            {['Home', 'Work', 'Other'].map((l) => (
              <button key={l} type="button" role="radio" aria-checked={label === l} className="chip" onClick={() => setLabel(l)}>
                {l}
              </button>
            ))}
          </div>
        </div>
        {mapsKey ? (
          <PinPicker
            apiKey={mapsKey}
            onPlace={(p) => {
              setLine1(p.line1);
              if (p.area) setArea(p.area);
              setPin({ lat: p.lat, lng: p.lng });
            }}
            onPin={setPin}
            pin={pin}
            line1={line1}
            setLine1={setLine1}
          />
        ) : (
          <label className="f">
            Street and number
            <input
              className="in"
              value={line1}
              onChange={(e) => setLine1(e.target.value)}
              placeholder="24/3 Pagoda Rd"
              required
              autoComplete="address-line1"
              aria-invalid={!!errors.line1}
            />
          </label>
        )}
        {errors.line1 ? <span className="ferr">{errors.line1}</span> : null}
        {errors.lat ? (
          <span className="ferr" role="alert">
            {errors.lat}
          </span>
        ) : null}
        <label className="f">
          Area
          <select className="in" value={area} onChange={(e) => setArea(e.target.value)}>
            {Object.keys(AREA_POINTS).map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        {!mapsKey ? (
          <p className="mu xs" style={{ margin: '-8px 0 0' }}>
            Map unavailable. We&rsquo;ll use the area&rsquo;s location until you confirm a pin.
          </p>
        ) : null}
        <label className="f">
          Directions for the rider
          <textarea className="in" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Blue gate, second floor. Ring the bell." />
        </label>
        <button className="btn p big w" disabled={save.isPending || !line1.trim()}>
          Save address
        </button>
      </form>
      <p className="mu xs" style={{ margin: 0 }}>
        Your address sets your distance from each store, which is what the Geta delivery fee is worked out from.
      </p>
    </Sheet>
  );
}

export function PickAddressSheet({ onDone }: { onDone: () => void }) {
  const addresses = useAddresses();
  const qc = useQueryClient();
  const open = useUI((s) => s.open);
  const setPoint = useLocation((s) => s.setPoint);
  const choose = useMutation({
    mutationFn: (id: string) => call('updateAddress', { params: { id }, body: { isDefault: true } }),
    onSuccess: async (a) => {
      setPoint({ lat: a.lat, lng: a.lng, label: a.label ?? 'Home', area: a.area, addressId: a.id });
      await qc.invalidateQueries({ queryKey: qk.addresses });
      await qc.invalidateQueries({ queryKey: ['outlets'] });
      await qc.invalidateQueries({ queryKey: ['quote'] });
      onDone();
    },
    onError: (e) => toastError(e),
  });
  return (
    <Sheet open onOpenChange={(o) => !o && onDone()} title="Deliver to">
      <div role="radiogroup" aria-label="Saved addresses" style={{ display: 'grid', gap: 8 }}>
        {(addresses.data ?? []).map((a) => (
          <label key={a.id} className={`opt ${a.isDefault ? 'on' : ''}`}>
            <input type="radio" name="ad" checked={a.isDefault} onChange={() => choose.mutate(a.id)} disabled={choose.isPending} />
            <span>
              <b>{a.label}</b>
              <small>
                {a.line1}
                {a.area ? `, ${a.area}` : ''}
              </small>
            </span>
          </label>
        ))}
      </div>
      <button type="button" className="btn w" onClick={() => open({ type: 'address-new' })}>
        <Icon name="plus" size="s" /> Add a new address
      </button>
    </Sheet>
  );
}
