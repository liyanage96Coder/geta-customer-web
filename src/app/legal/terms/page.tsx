import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Terms', alternates: { canonical: '/legal/terms' } };

/** Structure only: the wording must come from Geta (see DECISIONS.md). */
export default function Terms() {
  return (
    <div className="wrap" style={{ maxWidth: 760 }}>
      <div className="sec">
        <h1>Terms of use</h1>
        <p className="mu">These terms cover ordering, delivery, collection and table bookings on Geta.</p>
      </div>
      <div className="card sm" style={{ display: 'grid', gap: 10 }}>
        <p>
          <b>Who you buy from.</b> You buy from the store. Geta connects you with the store and, for Geta Delivery, a rider. Stores set their own prices, offers
          and opening hours.
        </p>
        <p>
          <b>Prices.</b> The total you confirm at checkout is what you pay. Geta adds no service fee and does not take tips.
        </p>
        <p>
          <b>Cancelling.</b> You can cancel an order until the store accepts it. Table booking advances are non-refundable.
        </p>
        <p className="mu">The full legal text is published by Geta.</p>
      </div>
    </div>
  );
}
