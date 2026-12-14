/**
 * The payment seam. The gateway (PayHere, a bank IPG, Stripe…) is not chosen yet, so the app
 * only ever talks to this interface. Card numbers are typed on the provider's own page: the API
 * returns a `redirectUrl`, the browser goes there, and the provider sends the customer back with
 * `?payment=success|failed` (orders, advances) or `?card=saved|failed` (saving a card).
 * Swap `gatewayProvider` for the real adapter once the gateway is decided; no other code changes.
 */
export type ReturnOutcome = { kind: 'payment' | 'card'; ok: boolean } | null;

export interface PaymentProvider {
  readonly id: 'mock' | 'gateway';
  /** Is this redirect a page we are willing to send the customer to? */
  allows(url: string): boolean;
  /** Send the customer to the provider's page (3-D Secure, new card, advance). */
  redirect(url: string): void;
  /** Read the outcome the provider appended to our return URL. */
  readReturn(params: URLSearchParams): ReturnOutcome;
}

function parse(url: string): URL | null {
  try {
    return new URL(url, typeof window === 'undefined' ? 'http://localhost' : window.location.href);
  } catch {
    return null;
  }
}

const readReturn = (p: URLSearchParams): ReturnOutcome => {
  const pay = p.get('payment');
  if (pay === 'success' || pay === 'failed') return { kind: 'payment', ok: pay === 'success' };
  const card = p.get('card');
  if (card === 'saved' || card === 'failed') return { kind: 'card', ok: card === 'saved' };
  return null;
};

/** Dev and demo: the mock backend's hosted page at /__mock/pay/{ref}. */
export const mockProvider: PaymentProvider = {
  id: 'mock',
  allows: (url) => {
    const u = parse(url);
    return !!u && (u.protocol === 'http:' || u.protocol === 'https:') && u.pathname.startsWith('/__mock/pay/');
  },
  redirect(url) {
    if (!this.allows(url)) throw new Error('Refusing to redirect to an unexpected payment page.');
    window.location.assign(url);
  },
  readReturn,
};

/**
 * Stub for the real gateway. Only HTTPS pages on the hosts listed in
 * NEXT_PUBLIC_PAYMENT_HOSTS (comma-separated) are allowed. Hosted page vs redirect is still an
 * open question (DECISIONS.md); either way the browser only follows the API's redirectUrl.
 */
export function gatewayProvider(hosts: string[]): PaymentProvider {
  return {
    id: 'gateway',
    allows: (url) => {
      const u = parse(url);
      return !!u && u.protocol === 'https:' && hosts.includes(u.host);
    },
    redirect(url) {
      if (!this.allows(url)) throw new Error('Refusing to redirect to an unexpected payment page.');
      window.location.assign(url);
    },
    readReturn,
  };
}

export function paymentProvider(cfg: { paymentProvider: 'mock' | 'gateway'; paymentHosts?: string[] | undefined }): PaymentProvider {
  return cfg.paymentProvider === 'gateway' ? gatewayProvider(cfg.paymentHosts ?? []) : mockProvider;
}
