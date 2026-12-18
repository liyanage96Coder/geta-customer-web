'use client';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { useAuth } from '@/lib/auth-store';
import { basketCount, useBaskets } from '@/lib/basket/store';
import { useAddresses } from '@/lib/hooks';
import { useLocation } from '@/lib/location';
import { useUI } from '@/lib/ui-store';
import { useHydrated } from '@/lib/use-client';

export function Header({ initialLabel }: { initialLabel: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const signedIn = useAuth((s) => s.signedIn);
  const count = useBaskets((s) => basketCount(s.baskets));
  const hydrated = useHydrated();
  const point = useLocation((s) => s.point);
  const guest = useLocation((s) => s.guest);
  const setPoint = useLocation((s) => s.setPoint);
  const addresses = useAddresses();
  const open = useUI((s) => s.open);
  const openDrawer = useUI((s) => s.openDrawer);
  const urlQ = pathname === '/search' ? (params.get('q') ?? '') : null;
  const [q, setQ] = useState(urlQ ?? '');
  const [seenQ, setSeenQ] = useState(urlQ);
  if (urlQ !== seenQ) {
    // Follow the URL when it changes (back/forward on /search), without an effect.
    setSeenQ(urlQ);
    if (urlQ !== null) setQ(urlQ);
  }

  // Signed in: the default saved address centres discovery (server is the source of truth).
  useEffect(() => {
    if (!signedIn || !addresses.data) return;
    const def = addresses.data.find((a) => a.isDefault) ?? addresses.data[0];
    if (def && (point?.addressId !== def.id || point.lat !== def.lat))
      setPoint({ lat: def.lat, lng: def.lng, label: def.label ?? 'Home', area: def.area, addressId: def.id });
  }, [signedIn, addresses.data, point, setPoint]);
  useEffect(() => {
    if (!signedIn && guest && !point) setPoint({ lat: guest.lat, lng: guest.lng, label: guest.label, area: guest.area, addressId: null });
  }, [signedIn, guest, point, setPoint]);

  const label = hydrated ? (point?.label ?? null) : initialLabel;

  return (
    <header className="site-header">
      <div className="hd">
        <Link className="logo" href="/">
          <i aria-hidden="true">g</i>geta<span className="sr-only"> home</span>
        </Link>
        <button
          type="button"
          className="loc"
          onClick={() => {
            if (!signedIn) {
              open({ type: 'signin', reason: 'Sign in or sign up to set your delivery address' });
              return;
            }
            open(addresses.data?.length ? { type: 'address' } : { type: 'address-new' });
          }}
        >
          <Icon name="pin" />
          <span>
            <small>Deliver to</small> <b>{label ?? 'Set your address'}</b>
            <span className="sr-only">{label ? ', change address' : ''}</span>
          </span>
        </button>
        <form
          className="srch"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const v = q.trim();
            router.push(v ? `/search?q=${encodeURIComponent(v)}` : '/search');
          }}
        >
          <Icon name="search" />
          <input
            name="q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search stores, dishes and groceries"
            aria-label="Search Geta"
            autoComplete="off"
          />
        </form>
        <Link className="btn g0" href="/offers" aria-label="Offers">
          <Icon name="tag" />
          <span className="hid">Offers</span>
        </Link>
        {signedIn ? (
          <Link className="btn g0" href="/orders" aria-label="Your orders">
            <Icon name="pkg" />
            <span className="hid">Orders</span>
          </Link>
        ) : null}
        <button
          type="button"
          className="btn g0 cartb"
          onClick={() => openDrawer()}
          aria-label={`Basket${hydrated && count ? `, ${count} item${count === 1 ? '' : 's'}` : ', empty'}`}
        >
          <Icon name="cart" />
          {hydrated && count ? (
            <span className="ct" aria-hidden="true">
              {count}
            </span>
          ) : null}
        </button>
        {signedIn ? (
          <Link className="btn g0" href="/account" aria-label="Your account">
            <Icon name="user" />
          </Link>
        ) : (
          <button type="button" className="btn p" onClick={() => open({ type: 'signin' })}>
            Log in / Sign up
          </button>
        )}
      </div>
    </header>
  );
}
