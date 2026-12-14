/**
 * Words and the 5-step stepper for an order, rendered from the API's status and history.
 * This is presentation only: which moves are *allowed* (cancel, rate) comes from the API's
 * `allowedActions`, never from a client-side state machine.
 */
import type { OrderStatus } from '@/contract/schemas';

export interface StatusCtx {
  status: OrderStatus | string;
  type: string;
  kind?: 'market' | 'restaurant' | undefined;
  tracked?: boolean | undefined;
  riderAssigned?: boolean;
   cancelReason?: string | null | undefined;
}

export const LIVE_STATUSES = ['pending_payment', 'placed', 'accepted', 'ready', 'out_for_delivery'];
export const isLive = (s: string) => LIVE_STATUSES.includes(s);

export function statusText(c: StatusCtx): string {
  switch (c.status) {
    case 'pending_payment':
      return 'Waiting for payment';
    case 'placed':
      return 'Sent to the store';
    case 'accepted':
      return c.kind === 'market' ? 'Being packed' : 'In the kitchen';
    case 'ready':
      return c.type === 'pickup'
        ? 'Ready to collect'
        : c.tracked
          ? c.riderAssigned
            ? 'Rider on the way to the store'
            : 'Ready, waiting for a rider'
          : 'Ready to go out';
    case 'out_for_delivery':
      return 'On the way to you';
    case 'delivered':
      return 'Delivered';
    case 'completed':
      return 'Collected';
    case 'cancelled':
      return c.cancelReason === 'payment_not_completed' ? 'Cancelled — payment wasn’t completed' : 'Cancelled';
    case 'rejected':
      return 'Declined by the store';
    case 'failed':
      return 'Delivery didn’t complete';
    default:
      return String(c.status).replace(/_/g, ' ');
  }
}

export interface Step {
  key: string;
  label: string;
  icon: 'pkg' | 'bag' | 'check' | 'bike' | 'home';
  state: 'done' | 'current' | 'todo';
}

const ORDER = ['placed', 'accepted', 'ready', 'out_for_delivery', 'done'] as const;

/** The 5 visual steps. `reached` comes from the API's history, so a skipped step still reads as done. */
export function stepsFor(c: StatusCtx & { history?: { toStatus: string }[] | undefined }, compact = false): Step[] {
  const pickup = c.type === 'pickup';
  const labels = compact
    ? ['Sent', c.kind === 'market' ? 'Packing' : 'Cooking', 'Ready', pickup ? 'Collect' : 'On the way', 'Done']
    : ['Sent to store', c.kind === 'market' ? 'Packing' : 'In the kitchen', 'Ready', pickup ? 'Collect it' : 'On the way', pickup ? 'Collected' : 'Delivered'];
  const icons: Step['icon'][] = ['pkg', 'bag', 'check', 'bike', 'home'];
  const s = String(c.status);
  const terminalOk = s === 'delivered' || s === 'completed';
  let idx: number;
  if (terminalOk) idx = 5;
  else if (s === 'pending_payment') idx = 0;
  else if (pickup && s === 'ready')
    idx = 3; // "Collect it" is the live step for a ready pickup
  else idx = Math.max(0, ORDER.indexOf(s as (typeof ORDER)[number]));
  const reached = new Set((c.history ?? []).map((h) => h.toStatus));
  return labels.map((label, i) => ({
    key: ORDER[i]!,
    label,
    icon: icons[i]!,
    state: i < idx || (i < 4 && reached.has(ORDER[i]!) && i < idx) ? 'done' : i === idx ? 'current' : 'todo',
  }));
}

/** 0..1 progress for the strip, from the step index (presentation only). */
export function progressOf(c: StatusCtx): number {
  const steps = stepsFor(c);
  const done = steps.filter((x) => x.state === 'done').length;
  return Math.min(1, (done + (steps.some((x) => x.state === 'current') ? 0.5 : 0)) / steps.length);
}
