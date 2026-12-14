import { beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetRefreshState, refreshSession } from '@/lib/api/refresh';

describe('refreshSession', () => {
  beforeEach(() => __resetRefreshState());
  it('spends the refresh token once for a burst of 401s', async () => {
    let resolve!: (r: Response) => void;
    const fn = vi.fn(() => new Promise<Response>((r) => (resolve = r)));
    const all = Promise.all([refreshSession(fn), refreshSession(fn), refreshSession(fn)]);
    resolve(new Response(null, { status: 204 }));
    expect(await all).toEqual([true, true, true]);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('reports failure and allows a later retry', async () => {
    const bad = vi.fn(async () => new Response(null, { status: 401 }));
    expect(await refreshSession(bad)).toBe(false);
    __resetRefreshState();
    const good = vi.fn(async () => new Response(null, { status: 204 }));
    expect(await refreshSession(good)).toBe(true);
  });
});
