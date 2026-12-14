'use client';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { call } from '@/lib/api/client';
import { useAuth } from '@/lib/auth-store';
import { toQuoteLines, type Basket } from '@/lib/basket/store';
import { qk } from '@/lib/query-keys';

export interface QuoteInput {
  orderType: 'delivery' | 'pickup';
  addressId?: string | null | undefined;
  codes?: string[];
}

function useDebounced<T>(v: T, ms: number) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

/** Every figure a basket or checkout shows comes from this: POST /customer/quotes. */
export function useQuote(basket: Basket | undefined, input: QuoteInput, enabled = true) {
  const signedIn = useAuth((s) => s.signedIn);
  const body = basket
    ? {
        outletId: basket.outletId,
        orderType: input.orderType,
        ...(input.orderType === 'delivery' && input.addressId ? { addressId: input.addressId } : {}),
        lines: toQuoteLines(basket),
        ...(input.codes?.length ? { promoCode: input.codes[0], promoCodes: input.codes } : {}),
      }
    : null;
  const key = useDebounced(body ? JSON.stringify(body) : '', 250);
  return useQuery({
    queryKey: qk.quote(basket?.outletId ?? '', key),
    queryFn: () => call('quote', { body: JSON.parse(key) as unknown }),
    enabled: enabled && signedIn && !!key && !!basket && (input.orderType === 'pickup' || !!input.addressId),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
    retry: false,
  });
}
