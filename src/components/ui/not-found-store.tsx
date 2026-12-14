import Link from 'next/link';

/** The real 404 for any URL that isn't a store (or whose kind doesn't match the store). */
export function NotFoundStore() {
  return (
    <div className="wrap">
      <div className="card">
        <div className="empty">
          <b>No store at that address</b>
          <span>
            That link doesn’t belong to a store. Every store on Geta lives at <span className="code">geta.com/market/…</span> or{' '}
            <span className="code">geta.com/restaurant/…</span>.
          </span>
          <div className="row wr" style={{ justifyContent: 'center', marginTop: 6 }}>
            <Link className="btn p" href="/">
              Browse Geta
            </Link>
            <Link className="btn" href="/search">
              Search
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
