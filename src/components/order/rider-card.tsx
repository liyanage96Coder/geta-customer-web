'use client';
import { Icon, StarRow } from '@/components/ui/icon';
import type { OrderDetail } from '@/contract/schemas';

type Rider = NonNullable<NonNullable<OrderDetail['delivery']>['rider']>;

const initials = (n: string) =>
  n.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();

/** Who is bringing the order: name, vehicle, rating and a number to call. */
export function RiderCard({ rider }: { rider: Rider }) {
  const tel = rider.phone?.replace(/\s/g, '');
  return (
    <section className="card" aria-label="Your rider" data-testid="rider-card">
      <div className="tl">
        <span className="av" aria-hidden="true">
          {initials(rider.name)}
        </span>
        <div style={{ flex: 1 }}>
          <b>{rider.name}</b>
          <small>
            Geta rider · {rider.vehicle ?? 'Motorbike'}
            {rider.ratingAvg ? (
              <>
                {' '}
                · <StarRow rating={rider.ratingAvg} />
              </>
            ) : null}
          </small>
        </div>
      </div>
      {tel ? (
        <div className="row wr" style={{ marginTop: 12 }}>
          <div>
            <div className="mu xs">Contact number</div>
            <b>{rider.phone}</b>
          </div>
          <span className="sp" />
          <a className="btn p s" href={`tel:${tel}`}>
            <Icon name="phone" size="s" /> Call rider
          </a>
        </div>
      ) : (
        <p className="mu sm" style={{ margin: '12px 0 0' }}>
          The rider’s number isn’t available yet.
        </p>
      )}
    </section>
  );
}