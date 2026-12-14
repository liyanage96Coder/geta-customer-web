'use client';
import { useState } from 'react';
import type { MenuItem, Outlet } from '@/contract/schemas';
import { Icon } from '@/components/ui/icon';
import { Sheet } from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import { MAX_QTY, useBaskets } from '@/lib/basket/store';
import { formatLKR } from '@/lib/money';
import { itemPreviewMinor } from '@/lib/preview';
import { openStateLabel, servedLabel } from '@/lib/time';
import { ItemImage } from './item-image';

import { variantName } from './variant-name';
export { variantName };

export function ItemSheet({ outlet, item, onDone }: { outlet: Outlet; item: MenuItem; onDone: () => void }) {
  const add = useBaskets((s) => s.add);
  const firstOk = Math.max(
    0,
    item.variants.findIndex((v) => v.available),
  );
  const [vi, setVi] = useState(firstOk);
  const [addons, setAddons] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [qty, setQty] = useState(1);
  const v = item.variants[vi]!;
  const market = outlet.storefrontKind === 'market';
  const served = servedLabel(item.availableFrom, item.availableUntil);
  const preview = itemPreviewMinor(
    v.priceMinor,
    item.addons.filter((a) => addons.includes(a.id)).map((a) => a.priceMinor),
    qty,
  );
  const canAdd = v.available && item.availableNow && outlet.canOrder;

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onDone()}
      title={item.name}
      icon={
        <span className="tile" style={{ width: 40, height: 40 }}>
          <ItemImage src={item.imageUrl} alt="" />
        </span>
      }
      footer={
        <>
          <div className="row">
            <span className="qty" role="group" aria-label="Quantity">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="One fewer">
                <Icon name="minus" size="s" />
              </button>
              <b aria-live="polite">{qty}</b>
              <button type="button" onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))} aria-label="One more">
                <Icon name="plus" size="s" />
              </button>
            </span>
            <span className="sp" />
            <span className="mu xs" title="A preview from this item's prices. Your basket total comes from the store's quote.">
              Preview
            </span>
          </div>
          <button
            type="button"
            className="btn p big w"
            disabled={!canAdd}
            onClick={() => {
              add(
                { outletId: outlet.id, outletName: outlet.name, slug: outlet.slug, kind: outlet.storefrontKind },
                {
                  variantId: v.id,
                  itemId: item.id,
                  name: item.name,
                  variantLabel: item.variants.length > 1 || market ? variantName(v) : null,
                  qty,
                  addonIds: addons,
                  addonNames: item.addons.filter((a) => addons.includes(a.id)).map((a) => a.name),
                  note,
                },
              );
              toast(`Added to your ${outlet.name} basket`);
              onDone();
            }}
          >
            <Icon name="cart" /> Add to basket · {formatLKR(preview)}
          </button>
        </>
      }
    >
      {item.imageUrl ? (
        <div className="ic2" style={{ padding: 0, border: 0, cursor: 'default' }}>
          <div className="gl" style={{ height: 160 }}>
            <ItemImage src={item.imageUrl} alt={item.name} />
          </div>
        </div>
      ) : null}
      {item.description ? (
        <p className="mu" style={{ margin: 0 }}>
          {item.description}
        </p>
      ) : null}
      {served ? (
        <div className="row sm mu">
          <Icon name="clock" size="s" /> {served}
        </div>
      ) : null}
      {!outlet.canOrder ? (
        <div className="hint">
          {outlet.unavailableReason === 'outside_hours'
            ? `${outlet.name} is closed right now. ${openStateLabel(outlet)}.`
            : `${outlet.name} isn’t taking Geta orders right now.`}
        </div>
      ) : null}
      {outlet.canOrder && !item.availableNow ? <div className="hint">Not served right now. {served}</div> : null}
      <fieldset className="f" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ marginBottom: 5 }}>{market ? 'Size' : 'Choose one'}</legend>
        <div style={{ display: 'grid', gap: 8 }}>
          {item.variants.map((x, i) => {
            const left = x.availableQty !== null ? Number(x.availableQty) : null;
            return (
              <label key={x.id} className={`opt ${vi === i ? 'on' : ''} ${x.available ? '' : 'off'}`}>
                <input type="radio" name="variant" checked={vi === i} disabled={!x.available} onChange={() => setVi(i)} />
                <span style={{ flex: 1 }}>
                  <b>{variantName(x)}</b>
                  {!x.available ? <small>Sold out</small> : left !== null && left < 6 ? <small>Only {left} left</small> : null}
                </span>
                <b className="n">{formatLKR(x.priceMinor)}</b>
              </label>
            );
          })}
        </div>
      </fieldset>
      {item.addons.length ? (
        <fieldset className="f" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ marginBottom: 5 }}>Add-ons</legend>
          <div style={{ display: 'grid', gap: 8 }}>
            {item.addons.map((a) => (
              <label key={a.id} className={`opt ${addons.includes(a.id) ? 'on' : ''}`}>
                <input
                  type="checkbox"
                  checked={addons.includes(a.id)}
                  onChange={(e) => setAddons((s) => (e.target.checked ? [...s, a.id] : s.filter((x) => x !== a.id)))}
                />
                <span style={{ flex: 1 }}>
                  <b>{a.name}</b>
                </span>
                <b className="n">{a.priceMinor ? '+' + formatLKR(a.priceMinor) : 'Free'}</b>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      <label className="f">
        Note for the {market ? 'picker' : 'kitchen'}
        <textarea
          className="in"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
          placeholder={market ? 'Pick the ripe ones please' : 'No onions, extra spicy'}
        />
      </label>
    </Sheet>
  );
}
