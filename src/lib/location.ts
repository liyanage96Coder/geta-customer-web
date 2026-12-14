/**
 * Where discovery is centred. Signed in: the default saved address. Guest: an address held on
 * this device until sign-in (§6 allows it), then saved to the account. A coarse copy
 * (~100 m, label only) goes in the `geta_loc` cookie so server-rendered pages can show the
 * right delivery lines on first paint.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface GuestAddress {
  label: string;
  line1: string;
  area: string;
  lat: number;
  lng: number;
  deliveryNotes: string;
}
export interface LocPoint {
  lat: number;
  lng: number;
  label: string;
  area?: string | null;
  addressId?: string | null;
}

interface LocState {
  guest: GuestAddress | null;
  point: LocPoint | null;
  setGuest: (a: GuestAddress | null) => void;
  setPoint: (p: LocPoint | null) => void;
}

export const LOC_COOKIE = 'geta_loc';

export function writeLocCookie(p: LocPoint | null) {
  if (typeof document === 'undefined') return;
  if (!p) {
    document.cookie = `${LOC_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
    return;
  }
  const v = encodeURIComponent(`${p.lat.toFixed(3)},${p.lng.toFixed(3)},${p.label.slice(0, 20)}`);
  document.cookie = `${LOC_COOKIE}=${v}; Path=/; Max-Age=${60 * 60 * 24 * 180}; SameSite=Lax`;
}

export function parseLocCookie(v: string | undefined | null): LocPoint | null {
  if (!v) return null;
  const [lat, lng, ...label] = decodeURIComponent(v).split(',');
  const la = Number(lat);
  const ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln)) return null;
  return { lat: la, lng: ln, label: label.join(',') || 'Your address' };
}

export const useLocation = create<LocState>()(
  persist(
    (set) => ({
      guest: null,
      point: null,
      setGuest: (guest) => set({ guest }),
      setPoint: (point) => {
        writeLocCookie(point);
        set({ point });
      },
    }),
    { name: 'geta.location.v1', storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);
