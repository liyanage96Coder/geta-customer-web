/**
 * Problem codes → customer copy, in one place. Field errors map onto form fields.
 * Error toasts show the backend's correlation id as a copyable "reference". Never a stack trace.
 */
import { formatLKR } from './money';

export interface ProblemLike {
  status: number;
  code: string;
  detail?: string | undefined;
  requestId?: string | undefined;
  details?: Record<string, unknown> | undefined;
}

export class ApiError extends Error implements ProblemLike {
  status: number;
  code: string;
  detail?: string;
  requestId?: string;
  details?: Record<string, unknown>;
  constructor(p: ProblemLike) {
    super(p.detail ?? p.code);
    this.name = 'ApiError';
    this.status = p.status;
    this.code = p.code;
    if (p.detail !== undefined) this.detail = p.detail;
    if (p.requestId !== undefined) this.requestId = p.requestId;
    if (p.details !== undefined) this.details = p.details;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

const COPY: Record<string, string> = {
  validation_failed: 'Some details are missing or wrong.',
  otp_invalid: 'That code isn’t right. Check the SMS and try again.',
  otp_expired: 'That code has expired. We can send you a new one.',
  otp_exhausted: 'Too many tries with that code. Ask for a new one.',
  otp_rate_limited: 'You’ve asked for a lot of codes. Wait a few minutes, then try again.',
  phone_invalid: 'That doesn’t look like a Sri Lankan mobile number.',
  account_disabled: 'This account can’t sign in. Contact Geta support.',
  account_locked: 'This account is locked for now. Try again later.',
  token_invalid: 'Please sign in again.',
  token_stale: 'You were signed out. Please sign in again.',
  refresh_replayed: 'For your security we signed you out. Please sign in again.',
  forbidden: 'You can’t do that.',
  not_found: 'We couldn’t find that.',
  quote_expired: 'Prices or availability changed. Check your basket and confirm again.',
  quote_consumed: 'This basket has already been ordered, maybe from another device. Check your orders.',
  quote_tampered: 'We couldn’t verify the basket. Please start checkout again.',
  outlet_closed: 'This store isn’t taking orders right now.',
  outlet_unavailable: 'This store isn’t taking this kind of order right now.',
  item_unavailable: 'Something in your basket is no longer available.',
  out_of_stock: 'Something in your basket has sold out.',
  minimum_order: 'Your basket is below this store’s minimum.',
  outside_delivery_area: 'This store doesn’t deliver to that address. Try collection or another address.',
  illegal_transition: 'That can’t be done at this stage of the order.',
  version_conflict: 'This changed on another device. We’ve refreshed it.',
  promo_invalid: 'That offer code isn’t valid here.',
  promo_expired: 'That offer has ended.',
  promo_exhausted: 'That offer has been fully used.',
  promo_not_eligible: 'Your basket doesn’t qualify for that offer yet.',
  payment_failed: 'The payment didn’t go through. Try again or use another card.',
  payment_already_settled: 'This has already been paid.',
  cod_not_available: 'Cash on delivery isn’t available for this order.',
  table_unavailable: 'That table or time was just taken. Pick another.',
  idempotency_mismatch: 'Something changed while sending. Please try again.',
  rate_limited: 'Too many requests. Wait a moment and try again.',
  conflict: 'That has already been done.',
  network: 'You seem to be offline. Check your connection and try again.',
  internal: 'Something went wrong at our end. Please try again.',
};

/** Friendly copy for a problem, with figures from `details` where the code carries them. */
export function problemMessage(p: Pick<ProblemLike, 'code' | 'details'> | null | undefined): string {
  if (!p) return COPY.internal!;
  if (p.code === 'minimum_order' && p.details) {
    const min = p.details.minimumMinor;
    if (typeof min === 'bigint') return `This store’s minimum is ${formatLKR(min)}.`;
  }
  if (p.code === 'outlet_closed' && p.details?.reason === 'outlet_paused') return 'This store isn’t taking Geta orders right now.';
  return COPY[p.code] ?? COPY.internal!;
}

/** Field errors from a validation problem, keyed by field name. */
export function fieldErrors(p: ProblemLike | null | undefined): Record<string, string> {
  const fields = p?.details?.fields;
  if (!fields || typeof fields !== 'object') return {};
  return Object.fromEntries(Object.entries(fields as Record<string, unknown>).map(([k, v]) => [k, String(v)]));
}

export const knownProblemCodes = Object.keys(COPY);
