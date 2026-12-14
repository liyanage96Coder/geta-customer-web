/** The prototype's icon set, as one component. Decorative by default (aria-hidden). */
const P = {
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4.2-4.2"/>',
  pin: '<path d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
  cart: '<path d="M3 4h2.2l2.3 11.2h10.2L20 7H6.2"/><circle cx="9.5" cy="19.5" r="1.6"/><circle cx="17.5" cy="19.5" r="1.6"/>',
  user: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  rt: '<path d="M9 5l7 7-7 7"/>',
  lt: '<path d="M15 5l-7 7 7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  tag: '<path d="M11 3h8v8l-9.5 9.5a2 2 0 0 1-2.8 0L3.5 16.3a2 2 0 0 1 0-2.8Z"/><circle cx="15.5" cy="7.5" r="1.4"/>',
  bike: '<circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M5.5 17.5 11 7h3M14 7l4.5 10.5M9 17.5h7"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  bag: '<path d="M5.5 8h13l1 12.5h-15Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  store: '<path d="M3 9l2-5h14l2 5M4 9h16v11.5H4ZM9.5 20.5V14h5v6.5"/>',
  fork: '<path d="M7 3v7a2.5 2.5 0 0 0 5 0V3M9.5 12.5V21M17 3c-1.6 1.6-2 3-2 5s.4 3 2 4.5V21"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3.5 2"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 14.5h4"/>',
  cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/>',
  table: '<path d="M3 9h18M5.5 9v10M18.5 9v10M12 9v4M7 4h10l4 5H3Z"/>',
  pkg: '<path d="M21 8 12 3 3 8l9 5 9-5Z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
  phone: '<path d="M6 3h4l2 5-2.5 1.5a11 11 0 0 0 5 5L16 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2Z"/>',
  out: '<path d="M15 17l5-5-5-5M20 12H9M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6"/>',
  trash: '<path d="M4 7h16M9 7V4.5h6V7M6 7l1 14h10l1-14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8h.01"/>',
  star: '<path d="M12 3.2 14.8 9l6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.9 9.2 9Z"/>',
  gift: '<rect x="3" y="8" width="18" height="12.5" rx="2"/><path d="M3 12.5h18M12 8v12.5M12 8S9.5 3.5 7 5s1 3 5 3 7.5-1.5 5-3-5 3-5 3Z"/>',
  home: '<path d="M4 11l8-7 8 7v9.5h-5.5V15h-5v5.5H4Z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  phoneDevice: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  wifi: '<path d="M2 8.5a15 15 0 0 1 20 0M5 12a10.5 10.5 0 0 1 14 0M8.5 15.5a5.5 5.5 0 0 1 7 0"/><circle cx="12" cy="19" r="1"/>',
} as const;
export const ICONS = P;
export type IconName = keyof typeof P;

export function Icon({ name, size, className = '', label }: { name: IconName; size?: 's' | 'l'; className?: string; label?: string }) {
  return (
    <svg
      className={`ic ${size ?? ''} ${className}`}
      viewBox="0 0 24 24"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true, focusable: false })}
      dangerouslySetInnerHTML={{ __html: P[name] }}
    />
  );
}

export function Star() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.2 14.8 9l6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.9 9.2 9Z" />
    </svg>
  );
}

export function StarRow({ rating, count }: { rating: string | null; count?: number | null }) {
  return (
    <span className="st">
      <Star />
      {rating ? Number(rating).toFixed(1) : 'New'}
      {count ? (
        <span className="mu" style={{ fontWeight: 500 }}>
          {' '}
          ({count.toLocaleString('en-US')})
        </span>
      ) : null}
      <span className="sr-only">{rating ? ` out of 5 stars from ${count ?? 0} reviews` : ' store, no ratings yet'}</span>
    </span>
  );
}
