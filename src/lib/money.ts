/**
 * The one money formatter. Money is bigint minor units (LKR cents). No arithmetic happens
 * in the browser: this module only formats figures the API already computed.
 */
export type Minor = bigint;

const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** `Rs 1,250`, `Rs 1,250.50`, `−Rs 150` (with `{ discount: true }` or a negative value). */
export function formatLKR(value: bigint | null | undefined, opts: { discount?: boolean; free?: string } = {}): string {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'bigint') throw new TypeError('formatLKR expects a bigint (minor units)');
  if (value === 0n && opts.free) return opts.free;
  const negative = value < 0n || (opts.discount === true && value > 0n);
  const abs = value < 0n ? -value : value;
  const rupees = abs / 100n;
  const cents = abs % 100n;
  const body = 'Rs ' + group(rupees.toString()) + (cents === 0n ? '' : '.' + cents.toString().padStart(2, '0'));
  return negative ? '−' + body : body;
}

/** Parse a decimal-string or integer into minor units, for fixtures only (never for display maths). */
export function toMinor(rupees: number | string): bigint {
  const [whole, frac = ''] = String(rupees).split('.');
  return BigInt(whole ?? '0') * 100n + BigInt((frac + '00').slice(0, 2));
}

/** Format a numeric(12,3) quantity string: "2.000" → "2", "0.500" → "0.5". */
export function formatQty(qty: string): string {
  if (!qty.includes('.')) return qty;
  return qty.replace(/\.?0+$/, '');
}

/** Distance in metres (from the API) → "3.2 km". Display only. */
export function formatKm(metres: number | null | undefined): string {
  if (metres === null || metres === undefined) return '';
  return (Math.round(metres / 100) / 10).toFixed(1) + ' km';
}
