import { describe, expect, it } from 'vitest';
import { gatewayProvider, mockProvider } from '@/lib/payments/provider';

describe('payment providers', () => {
  it('mock only follows its own hosted page', () => {
    expect(mockProvider.allows('http://localhost:8080/__mock/pay/pay_abc')).toBe(true);
    expect(mockProvider.allows('https://evil.example/steal')).toBe(false);
    expect(mockProvider.allows('javascript:alert(1)')).toBe(false);
  });
  it('gateway only follows HTTPS pages on listed hosts', () => {
    const g = gatewayProvider(['pay.gateway.lk']);
    expect(g.allows('https://pay.gateway.lk/session/1')).toBe(true);
    expect(g.allows('http://pay.gateway.lk/session/1')).toBe(false);
    expect(g.allows('https://other.lk/x')).toBe(false);
  });
  it('reads the return outcome', () => {
    expect(mockProvider.readReturn(new URLSearchParams('payment=success'))).toEqual({ kind: 'payment', ok: true });
    expect(mockProvider.readReturn(new URLSearchParams('card=failed'))).toEqual({ kind: 'card', ok: false });
    expect(mockProvider.readReturn(new URLSearchParams('x=1'))).toBeNull();
  });
});
