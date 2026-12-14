'use client';
/**
 * A storefront: hero, tabs (Shop/Menu, Reserve a table, Info), category rail, in-store search
 * and the item grid. Server-rendered with initial data, then kept live by the store's public
 * topic (paused, sold out, offers) and REST refetches.
 */
import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Menu, Offer, Outlet } from '@/contract/schemas';
import { Icon, StarRow } from '@/components/ui/icon';
import { Empty } from '@/components/ui/states';
import { toast } from '@/components/ui/toast';
import { call } from '@/lib/api/client';
import { formatLKR } from '@/lib/money';
import { qk } from '@/lib/query-keys';
import { openStateLabel, todaysHours, wallClock12 } from '@/lib/time';
import { useUI } from '@/lib/ui-store';
import { useNow } from '@/lib/use-client';
import { deliveryLine, offerHeadline } from './cards';
import { ItemCard } from './item-card';
import { ItemImage } from './item-image';

type Tab = 'shop' | 'reserve' | 'info';
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function StoreView({
  initialOutlet,
  initialMenu,
  offers,
  located,
  siteHost,
  reserve,
}: {
  initialOutlet: Outlet;
  initialMenu: Menu;
  offers: Offer[];
  located: boolean;
  siteHost: string;
  reserve?: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const open = useUI((s) => s.open);
  const now = new Date(useNow(60_000));

  const outletQ = useQuery({
    queryKey: qk.outlet(initialOutlet.slug),
    queryFn: () => call('outlet', { params: { slugOrId: initialOutlet.slug } }),
    initialData: initialOutlet,
    staleTime: 30_000,
  });
  const menuQ = useQuery({
    queryKey: qk.menu(initialOutlet.id),
    queryFn: () => call('menu', { params: { outletId: initialOutlet.id } }),
    initialData: initialMenu,
    staleTime: 60_000,
  });
  const outlet = outletQ.data;
  const menu = menuQ.data;

  const tabParam = params.get('tab');
  const tab: Tab = tabParam === 'info' ? 'info' : tabParam === 'reserve' && outlet.hasReservations ? 'reserve' : 'shop';
  const setTab = (t: Tab) => {
    const sp = new URLSearchParams(params.toString());
    if (t === 'shop') sp.delete('tab');
    else sp.set('tab', t);
    sp.delete('item');
    router.replace(`${pathname}${sp.size ? `?${sp}` : ''}`, { scroll: false });
  };

  // A shared item link (?item=…) opens that item once.
  const opened = useRef(false);
  useEffect(() => {
    const id = params.get('item');
    if (!id || opened.current) return;
    opened.current = true;
    if (menu.categories.some((c) => c.items.some((i) => i.id === id))) open({ type: 'item', outletId: outlet.id, itemId: id });
  }, [params, menu, outlet.id, open]);

  const market = outlet.storefrontKind === 'market';
  const tabs: [Tab, string][] = [
    ['shop', market ? 'Shop' : 'Menu'],
    ...(outlet.hasReservations ? ([['reserve', 'Reserve a table']] as [Tab, string][]) : []),
    ['info', 'Info'],
  ];
  const liveOffers = offers.filter((o) => o.liveNow !== false);
  const line = deliveryLine(outlet.delivery, located);

  return (
    <>
      <div className="hero">
        <ItemImage src={outlet.coverUrl} alt="" eager />
      </div>
      <div className="hbd">
        <div className="hcard">
          <h1>
            {outlet.name}{' '}
            <span className={`pill ${outlet.canOrder ? 'ok' : 'bd'}`} data-testid="open-state">
              <span className="dot" aria-hidden="true" />
              {openStateLabel(outlet)}
            </span>
          </h1>
          <div className="meta">
            <span>
              <StarRow rating={outlet.ratingAvg} count={outlet.ratingCount} />
            </span>
            {outlet.addressLine ? (
              <span>
                <Icon name="pin" size="s" /> {outlet.addressLine}
              </span>
            ) : null}
            {outlet.etaMinutes ? (
              <span>
                <Icon name="clock" size="s" /> {outlet.etaMinutes.min}–{outlet.etaMinutes.max} min
              </span>
            ) : null}
            {line ? (
              <span>
                <Icon name="bike" size="s" /> {line}
              </span>
            ) : null}
            {outlet.minOrderMinor ? (
              <span>
                <Icon name="bag" size="s" /> {formatLKR(outlet.minOrderMinor)} minimum{outlet.minOrderAppliesTo === 'delivery' ? ' for delivery' : ''}
              </span>
            ) : null}
          </div>
          {outlet.hasReservations ? (
            <div className="row wr" style={{ marginTop: 12 }}>
              <button type="button" className="btn p" data-testid="reserve-cta" onClick={() => setTab('reserve')}>
                <Icon name="table" size="s" /> Make a reservation
              </button>
            </div>
          ) : null}
          {liveOffers.length ? (
            <div className="row wr">
              {liveOffers.map((o) => (
                <span key={o.id} className="pill or">
                  <Icon name="tag" size="s" />
                  {o.name || offerHeadline(o)}
                  {o.code ? (
                    <>
                      {' '}
                      · <b>{o.code}</b>
                    </>
                  ) : null}
                </span>
              ))}
            </div>
          ) : null}
          <div className="tabs" role="tablist" aria-label={`${outlet.name} sections`}>
            {tabs.map(([k, l]) => (
              <button key={k} type="button" role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls={`panel-${k}`} onClick={() => setTab(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="wrap">
        {!outlet.canOrder ? (
          <div className="card warnc" role="status" data-testid="store-unavailable">
            {outlet.unavailableReason === 'outside_hours' ? (
              <>
                <b>{outlet.name} is closed right now.</b>
                <div className="sm">
                  {openStateLabel(outlet)}. You can browse{market ? ' the shelves' : ' the menu'} and order once it opens.
                </div>
              </>
            ) : (
              <>
                <b>{outlet.name} isn’t taking Geta orders right now.</b>
                <div className="sm">You can still browse. The store turns ordering back on from its own console.</div>
              </>
            )}
          </div>
        ) : null}
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === 'shop' ? <ShopBody outlet={outlet} menu={menu} now={now} onOpen={(itemId) => open({ type: 'item', outletId: outlet.id, itemId })} /> : null}
          {tab === 'info' ? <InfoBody outlet={outlet} line={line} siteHost={siteHost} now={now} /> : null}
          {tab === 'reserve' ? reserve : null}
        </div>
      </div>
    </>
  );
}

function ShopBody({ outlet, menu, now, onOpen }: { outlet: Outlet; menu: Menu; now: Date; onOpen: (itemId: string) => void }) {
  const [cat, setCat] = useState<string>('All');
  const [q, setQ] = useState('');
  const cats = menu.categories.filter((c) => c.items.length);
  const total = cats.reduce((n, c) => n + c.items.length, 0);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return cats
      .filter((c) => cat === 'All' || c.name === cat)
      .flatMap((c) => c.items)
      .filter((i) => !needle || `${i.name} ${i.description ?? ''}`.toLowerCase().includes(needle));
  }, [cats, cat, q]);

  return (
    <div className="shop">
      <nav className="rail" aria-label="Categories">
        {[{ name: 'All', n: total }, ...cats.map((c) => ({ name: c.name, n: c.items.length }))].map((c) => (
          <button key={c.name} type="button" className={cat === c.name ? 'on' : ''} aria-pressed={cat === c.name} onClick={() => setCat(c.name)}>
            {c.name}
            <span>{c.n}</span>
          </button>
        ))}
      </nav>
      <div className="sec">
        <div className="row wr">
          <form className="srch" style={{ maxWidth: 300 }} role="search" onSubmit={(e) => e.preventDefault()}>
            <Icon name="search" size="s" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search in ${outlet.name}`} aria-label={`Search in ${outlet.name}`} />
          </form>
          <span className="sp" />
          <span className="mu sm" aria-live="polite">
            {list.length} item{list.length === 1 ? '' : 's'}
          </span>
        </div>
        {list.length ? (
          <div className="grid it">
            {list.map((i) => (
              <ItemCard key={i.id} item={i} now={now} onOpen={() => onOpen(i.id)} />
            ))}
          </div>
        ) : (
          <Empty title="Nothing here">Try another category or search.</Empty>
        )}
      </div>
    </div>
  );
}

function InfoBody({ outlet, line, siteHost, now }: { outlet: Outlet; line: string | null; siteHost: string; now: Date }) {
  const link = `${siteHost}/${outlet.storefrontKind}/${outlet.slug}`;
  const week = DAYS.map((d, dow) => ({ d, hours: outlet.hours.filter((h) => h.dow === dow) }));
  return (
    <div className="c2">
      <div className="card">
        <h3>About {outlet.name}</h3>
        {outlet.about ? (
          <p className="mu" style={{ margin: '0 0 14px' }}>
            {outlet.about}
          </p>
        ) : null}
        {outlet.addressLine ? (
          <div className="tl">
            <Icon name="pin" />
            <div>
              <b>{outlet.addressLine}</b>
              <small>{[outlet.area, outlet.city].filter(Boolean).join(', ')}</small>
            </div>
          </div>
        ) : null}
        {outlet.phone ? (
          <div className="tl">
            <Icon name="phone" />
            <div>
              <b>
                <a href={`tel:${outlet.phone.replace(/\s/g, '')}`}>{outlet.phone}</a>
              </b>
              <small>Store line</small>
            </div>
          </div>
        ) : null}
        <div className="tl">
          <Icon name="clock" />
          <div>
            <b>{todaysHours(outlet.hours, now)}</b>
            <small>Today · {openStateLabel(outlet)}</small>
          </div>
        </div>
        {line ? (
          <div className="tl">
            <Icon name="bike" />
            <div>
              <b>{line}</b>
              <small>{outlet.hasGetaDelivery ? 'Geta assigns the rider and the fee is by distance' : 'The store’s own riders deliver at a flat charge'}</small>
            </div>
          </div>
        ) : null}
        <details style={{ marginTop: 10 }}>
          <summary className="sm b" style={{ cursor: 'pointer' }}>
            Opening hours this week
          </summary>
          <table className="sm" style={{ marginTop: 8, borderSpacing: '12px 4px' }}>
            <tbody>
              {week.map((w) => (
                <tr key={w.d}>
                  <th scope="row" style={{ textAlign: 'left', fontWeight: 600 }}>
                    {w.d}
                  </th>
                  <td>{w.hours.length ? w.hours.map((h) => `${wallClock12(h.opensAt)} – ${wallClock12(h.closesAt)}`).join(', ') : 'Closed'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
      <div className="card">
        <h3>This store’s address on Geta</h3>
        <div className="code" style={{ display: 'block', padding: 11, fontSize: 13 }}>
          {link.replace(/^https?:\/\//, '')}
        </div>
        <button
          type="button"
          className="btn s"
          style={{ marginTop: 10 }}
          onClick={() => {
            void navigator.clipboard?.writeText(link).then(() => toast('Link copied.'));
          }}
        >
          <Icon name="copy" size="s" /> Copy link
        </button>
        <p className="mu sm" style={{ margin: '12px 0 0' }}>
          Share that link and it opens this storefront directly, no app needed.{' '}
          {outlet.storefrontKind === 'restaurant'
            ? 'Table bookings made here land in the store’s console as an app booking.'
            : 'Orders land on the store’s order board as soon as you pay.'}
        </p>
      </div>
    </div>
  );
}
