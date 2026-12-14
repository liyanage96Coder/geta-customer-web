import { describe, expect, it } from 'vitest';
import { isLive, progressOf, statusText, stepsFor } from '@/lib/order-status';
import { backoffDelay } from '@/lib/realtime/socket';

const states = (s: ReturnType<typeof stepsFor>) => s.map((x) => x.state[0]).join('');

describe('order stepper', () => {
  it('walks a delivery through five steps', () => {
    expect(states(stepsFor({ status: 'placed', type: 'delivery' }))).toBe('ctttt');
    expect(states(stepsFor({ status: 'accepted', type: 'delivery' }))).toBe('dcttt');
    expect(states(stepsFor({ status: 'out_for_delivery', type: 'delivery' }))).toBe('dddct');
    expect(states(stepsFor({ status: 'delivered', type: 'delivery' }))).toBe('ddddd');
  });
  it('a ready pickup is on "Collect it"', () => {
    const s = stepsFor({ status: 'ready', type: 'pickup', kind: 'restaurant' });
    expect(states(s)).toBe('dddct');
    expect(s[3]!.label).toBe('Collect it');
  });
  it('words follow kind and tracking', () => {
    expect(statusText({ status: 'accepted', type: 'delivery', kind: 'market' })).toBe('Being packed');
    expect(statusText({ status: 'accepted', type: 'delivery', kind: 'restaurant' })).toBe('In the kitchen');
    expect(statusText({ status: 'ready', type: 'delivery', tracked: false })).toBe('Ready to go out');
    expect(statusText({ status: 'ready', type: 'delivery', tracked: true, riderAssigned: true })).toBe('Rider on the way to the store');
  });
  it('live vs done', () => {
    expect(isLive('accepted')).toBe(true);
    expect(isLive('delivered')).toBe(false);
    expect(progressOf({ status: 'delivered', type: 'delivery' })).toBe(1);
  });
});

describe('socket backoff', () => {
  it('grows exponentially with jitter and caps at 30s', () => {
    expect(backoffDelay(0, () => 0)).toBe(250);
    expect(backoffDelay(0, () => 1)).toBe(500);
    expect(backoffDelay(3, () => 1)).toBe(4000);
    expect(backoffDelay(50, () => 1)).toBe(30000);
  });
});

describe('every status has words', () => {
  it('covers terminal and unknown states', async () => {
    const { statusText, progressOf } = await import('@/lib/order-status');
    const words = ['pending_payment', 'placed', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'rejected', 'failed', 'something_new'].map(
      (status) => statusText({ status, type: 'delivery' }),
    );
    expect(words).toEqual([
      'Waiting for payment',
      'Sent to the store',
      'On the way to you',
      'Delivered',
      'Collected',
      'Cancelled',
      'Declined by the store',
      'Delivery didn’t complete',
      'something new',
    ]);
    expect(statusText({ status: 'ready', type: 'delivery', tracked: true, riderAssigned: true })).toBe('Rider on the way to the store');
    expect(statusText({ status: 'ready', type: 'delivery', tracked: true })).toBe('Ready, waiting for a rider');
    expect(statusText({ status: 'ready', type: 'delivery', tracked: false })).toBe('Ready to go out');
    expect(progressOf({ status: 'delivered', type: 'delivery' })).toBe(1);
    expect(progressOf({ status: 'pending_payment', type: 'delivery' })).toBeCloseTo(0.1);
  });
});
