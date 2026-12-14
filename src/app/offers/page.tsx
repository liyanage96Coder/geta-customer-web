import type { Metadata } from 'next';
import { serverGet } from '@/server/api';
import { discoveryPoint } from '@/server/discovery';
import { OfferCard } from '@/components/store/cards';
import { Icon } from '@/components/ui/icon';
import { Empty } from '@/components/ui/states';

export const metadata: Metadata = {
  title: 'Offers',
  description: 'Offers from stores on Geta. Every offer is set by the store itself.',
  alternates: { canonical: '/offers' },
};

export default async function Offers() {
  const { point } = await discoveryPoint();
  const offers = await serverGet('offers', { query: { lat: point.lat, lng: point.lng }, revalidate: 60 });
  return (
    <div className="wrap">
      <div className="sec">
        <h1>Offers</h1>
        <p className="mu" style={{ margin: 0, maxWidth: '60ch' }}>
          Every offer here is set by the store itself. Geta takes no cut of a store’s sales, so a discount comes off the store’s own margin, not out of a
          rider’s fee.
        </p>
      </div>
      {offers.length ? (
        <div className="orow">
          {offers.map((o) => (
            <OfferCard key={o.id} o={o} />
          ))}
        </div>
      ) : (
        <Empty title="No offers right now">Stores add offers from their own console. Check back soon.</Empty>
      )}
      <div className="card">
        <h3>
          <Icon name="info" /> How offers apply
        </h3>
        <div className="sm mu" style={{ display: 'grid', gap: 7 }}>
          <div>
            Offers marked <span className="pill ok">Automatic</span> come off your basket as soon as it qualifies.
          </div>
          <div>Offers with a code need the code typed at checkout.</div>
          <div>Several offers can stack on one basket, and the total discount never exceeds your basket.</div>
        </div>
      </div>
    </div>
  );
}
