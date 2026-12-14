'use client';
/**
 * Change the mobile number: send a code to the new number, then confirm it.
 * The code is never shown in the UI (in mock mode it is always 123456 and logged server-side only).
 */
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Sheet } from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import { call, newIdempotencyKey } from '@/lib/api/client';
import { fieldErrors, isApiError, problemMessage } from '@/lib/problems';
import { qk } from '@/lib/query-keys';
import { displayPhone } from '@/components/auth/sign-in-sheet';

const e164 = (local: string) => '+94' + local.replace(/\D/g, '').replace(/^94/, '').replace(/^0/, '');

export function PhoneChangeSheet({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const requestKey = useRef(newIdempotencyKey());
  const verifyKey = useRef(newIdempotencyKey());

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await call('phoneChangeRequest', { body: { phone: e164(phone) }, idempotencyKey: requestKey.current });
      requestKey.current = newIdempotencyKey();
      setStep('otp');
      setCode('');
      setResendIn(r.resendAfterSeconds ?? 30);
    } catch (e) {
      setError(isApiError(e) ? (fieldErrors(e).phone ?? problemMessage(e)) : problemMessage(null));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setError(null);
    try {
      await call('phoneChangeVerify', { body: { phone: e164(phone), code }, idempotencyKey: verifyKey.current });
      await qc.invalidateQueries({ queryKey: qk.profile });
      toast('Mobile number updated.');
      onDone();
    } catch (e) {
      verifyKey.current = newIdempotencyKey();
      setError(isApiError(e) ? problemMessage(e) : problemMessage(null));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && onDone()} title={step === 'phone' ? 'Change mobile number' : 'Enter the code'}>
      {step === 'phone' ? (
        <form
          className="sec"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <p className="mu" style={{ margin: 0 }}>
            Your number is your Geta account. We send a code to the new number to confirm it.
          </p>
          <label className="f">
            New mobile number
            <div className="row" style={{ flexWrap: 'nowrap' }}>
              <span className="btn" aria-hidden="true" style={{ pointerEvents: 'none' }}>
                +94
              </span>
              <input
                className="in"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="77 123 4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                aria-invalid={!!error}
                autoFocus
                required
              />
            </div>
          </label>
          {error ? (
            <p className="ferr" role="alert">
              {error}
            </p>
          ) : null}
          <button className="btn p big w" disabled={busy || phone.replace(/\D/g, '').length < 9} data-testid="phone-send">
            Send me a code
          </button>
        </form>
      ) : (
        <form
          className="sec"
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
        >
          <p className="mu" style={{ margin: 0 }}>
            We sent a 6-digit code to <b style={{ color: 'var(--ink)' }}>{displayPhone(phone)}</b>.
          </p>
          <label className="f">
            6-digit code
            <input
              className="in"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              aria-invalid={!!error}
              autoFocus
            />
          </label>
          {error ? (
            <p className="ferr" role="alert">
              {error}
            </p>
          ) : null}
          <button className="btn p big w" disabled={busy || code.length !== 6} data-testid="phone-verify">
            Confirm new number
          </button>
          <div className="row">
            <button type="button" className="btn s g0" onClick={() => setStep('phone')}>
              Use a different number
            </button>
            <button type="button" className="btn s g0" disabled={resendIn > 0 || busy} onClick={() => void send()}>
              {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
            </button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
