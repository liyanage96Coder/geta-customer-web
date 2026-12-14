/**
 * JSON with exact money. Any key ending in `Minor` is parsed as `bigint` from its source text,
 * so values beyond 2^53 survive. Serialising writes bigints back as raw JSON integers.
 */
type ReviverContext = { source?: string };

const isMoneyKey = (k: string) => k.endsWith('Minor');

export function parseJson<T = unknown>(text: string): T {
  if (!text) return undefined as T;
  return JSON.parse(text, function (this: unknown, key: string, value: unknown, ctx?: ReviverContext) {
    if (isMoneyKey(key) && typeof value === 'number') {
      const src = ctx?.source;
      return src && /^-?\d+$/.test(src) ? BigInt(src) : BigInt(Math.trunc(value));
    }
    if (isMoneyKey(key) && typeof value === 'string' && /^-?\d+$/.test(value)) return BigInt(value);
    return value;
  } as (key: string, value: unknown) => unknown) as T;
}

type RawJSON = { rawJSON?: (s: string) => unknown };

export function stringifyJson(value: unknown): string {
  const J = JSON as unknown as RawJSON;
  const raw = typeof J.rawJSON === 'function';
  const out = JSON.stringify(value, (_k, v: unknown) => {
    if (typeof v === 'bigint') return raw ? J.rawJSON!(v.toString()) : `__big__${v.toString()}__`;
    return v;
  });
  return raw ? out : out.replace(/"__big__(-?\d+)__"/g, '$1');
}
