import { describe, expect, it } from 'vitest';
import { ApiError, fieldErrors, knownProblemCodes, problemMessage } from '@/lib/problems';
import { problemCodes } from '@/contract/routes';

describe('problem copy', () => {
  it('has friendly copy for every contract problem code', () => {
    for (const code of Object.keys(problemCodes)) expect(knownProblemCodes, code).toContain(code);
  });
  it('shows the minimum without subtracting', () => {
    expect(problemMessage({ code: 'minimum_order', details: { minimumMinor: 150000n, subtotalMinor: 78000n } })).toBe('This store’s minimum is Rs 1,500.');
  });
  it('paused store', () => {
    expect(problemMessage({ code: 'outlet_closed', details: { reason: 'outlet_paused' } })).toMatch(/isn’t taking/);
  });
  it('unknown codes fall back', () => {
    expect(problemMessage({ code: 'nope' })).toMatch(/went wrong/);
  });
  it('field errors', () => {
    const e = new ApiError({ status: 400, code: 'validation_failed', details: { fields: { name: 'Required' } } });
    expect(fieldErrors(e)).toEqual({ name: 'Required' });
  });
});
