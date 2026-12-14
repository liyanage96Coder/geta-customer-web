import { describe, expect, it } from 'vitest';
import { formatKm, formatLKR, formatQty, toMinor } from '@/lib/money';
import { itemPreviewMinor } from '@/lib/preview';
import { parseJson, stringifyJson } from '@/lib/api/json';

describe('formatLKR', () => {
  it('groups thousands and hides zero cents', () => {
    expect(formatLKR(125000n)).toBe('Rs 1,250');
    expect(formatLKR(0n)).toBe('Rs 0');
    expect(formatLKR(123456789n)).toBe('Rs 1,234,567.89');
  });
  it('shows cents only when non-zero', () => {
    expect(formatLKR(125050n)).toBe('Rs 1,250.50');
    expect(formatLKR(105n)).toBe('Rs 1.05');
  });
  it('uses a true minus sign for discounts and negatives', () => {
    expect(formatLKR(15000n, { discount: true })).toBe('−Rs 150');
    expect(formatLKR(-15000n)).toBe('−Rs 150');
  });
  it('can say Free for zero', () => {
    expect(formatLKR(0n, { free: 'Free' })).toBe('Free');
  });
  it('handles values beyond Number precision', () => {
    expect(formatLKR(900719925474099312n)).toBe('Rs 9,007,199,254,740,993.12');
  });
  it('refuses numbers', () => {
    expect(() => formatLKR(1250 as unknown as bigint)).toThrow(TypeError);
  });
  it('returns empty for null', () => expect(formatLKR(null)).toBe(''));
});

describe('helpers', () => {
  it('toMinor', () => {
    expect(toMinor(1250)).toBe(125000n);
    expect(toMinor('12.5')).toBe(1250n);
  });
  it('formatQty and formatKm', () => {
    expect(formatQty('2.000')).toBe('2');
    expect(formatQty('0.500')).toBe('0.5');
    expect(formatKm(3249)).toBe('3.2 km');
    expect(formatKm(null)).toBe('');
  });
  it('item preview is the only browser arithmetic', () => {
    expect(itemPreviewMinor(85000n, [15000n, 5000n], 2)).toBe(210000n);
  });
});

describe('JSON money parsing', () => {
  it('turns *Minor keys into bigint, losslessly', () => {
    const o = parseJson('{"totalMinor":900719925474099312,"name":"x","count":3}') as Record<string, unknown>;
    expect(o.totalMinor).toBe(900719925474099312n);
    expect(o.count).toBe(3);
  });
  it('serialises bigint as a bare integer', () => {
    expect(stringifyJson({ priceMinor: 125000n })).toBe('{"priceMinor":125000}');
  });
});
