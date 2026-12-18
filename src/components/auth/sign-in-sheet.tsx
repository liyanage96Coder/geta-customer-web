'use client';
/**
 * Phone OTP sign-up / sign-in. The number is the account; there is no password anywhere.
 * mobile (+94) → 6-digit SMS code → name (new customers) → address → back to what they were doing.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Sheet } from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import { call } from '@/lib/api/client';
import { csrfHeaders } from '@/lib/api/csrf';
import { parseJson } from '@/lib/api/json';
import { useAuth } from '@/lib/auth-store';
import { useLocation } from '@/lib/location';
import { ApiError, fieldErrors, problemMessage } from '@/lib/problems';
import { useUI } from '@/lib/ui-store';
import { qk } from '@/lib/query-keys';

type Step = 'phone' | 'otp' | 'name';

async function post(path: string, body: unknown) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...csrfHeaders() },
    body: JSON.stringify(body),
    credentials: 'same-origin',
  });
  const text = await res.text();
  const data = text ? (parseJson(text) as Record<string, unknown>) : {};
  if (!res.ok)
    throw new ApiError({
      status: res.status,
      code: String(data.code ?? 'internal'),
      requestId: data.requestId as string | undefined,
      details: data.details as Record<string, unknown> | undefined,
    });
  return data;
}

export const displayPhone = (local: string) => {
  const d = local.replace(/\D/g, '').replace(/^94/, '').replace(/^0/, '');
  return `+94 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5)}`.trim();
};

export function SignInSheet({ then, onDone }: { then?: string | undefined; onDone: () => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const setAuth = useAuth((s) => s.set);
  const guest = useLocation((s) => s.guest);
  const setGuest = useLocation((s) => s.setGuest);
  const openOverlay = useUI((s) => s.open);
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const sendCode = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await post('/api/auth/otp-request', { phone: '+94' + phone.replace(/\D/g, '').replace(/^94/, '').replace(/^0/, '') });
      setStep('otp');
      setDigits(['', '', '', '', '', '']);
      setResendIn(Number(r.resendAfterSeconds ?? 30));
      setTimeout(() => boxes.current[0]?.focus(), 30);
    } catch (e) {
      setError(e instanceof ApiError ? (fieldErrors(e).phone ?? problemMessage(e)) : problemMessage(null));
    } finally {
      setBusy(false);
    }
  };

  const finish = async (isNew: boolean) => {
    // A guest's address moves into the account now (§5.2).
    if (guest) {
      try {
        await call('addAddress', {
          body: {
            label: guest.label,
            line1: guest.line1,
            area: guest.area,
            lat: guest.lat,
            lng: guest.lng,
            deliveryNotes: guest.deliveryNotes || undefined,
            isDefault: true,
          },
        });
        setGuest(null);
      } catch {
        /* keep the guest copy; the customer can save it again */
      }
    }
    await qc.invalidateQueries();
    if (isNew) {
      setStep('name');
      return;
    }
    toast('Signed in. Welcome back.');
    done();
  };

  const done = async () => {
    onDone();
    const addresses = await qc.fetchQuery({ queryKey: ['addresses'], queryFn: () => call('addresses') }).catch(() => []);
    if (!addresses.length) openOverlay({ type: 'address-new' });
    if (then) router.push(then);
  };

  const verify = async (code: string) => {
    setBusy(true);
    setError(null);
    try {
      const r = await post('/api/auth/otp-verify', { phone: '+94' + phone.replace(/\D/g, '').replace(/^94/, '').replace(/^0/, ''), code });
      setAuth({ signedIn: true, sessionId: (r.sessionId as string | null) ?? null });
      // Sign-up or sign-in: the backend flags a first sign-in, and an unnamed profile is the
      // fallback, so someone who closed this sheet is asked again rather than left nameless.
      let isNew = Boolean(r.isNewCustomer);
      if (!isNew) {
        // Only a profile we actually read, with no name on it, sends them to the name step.
        // If it can't be read, trust the backend's flag rather than asking a returning
        // customer for their name again.
        const p = await qc.fetchQuery({ queryKey: qk.profile, queryFn: () => call('profile') }).catch(() => null);
        if (p) isNew = !p.fullName?.trim();
      }
      await finish(isNew);
    } catch (e) {
      setError(e instanceof ApiError ? problemMessage(e) : problemMessage(null));
      setDigits(['', '', '', '', '', '']);
      setTimeout(() => boxes.current[0]?.focus(), 30);
    } finally {
      setBusy(false);
    }
  };

  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, '');
    if (d.length > 1) return paste(d, i);
    const next = [...digits];
    next[i] = d;
    setDigits(next);
    if (d && i < 5) boxes.current[i + 1]?.focus();
    if (next.every(Boolean)) void verify(next.join(''));
  };
  const paste = (text: string, from = 0) => {
    const d = text
      .replace(/\D/g, '')
      .slice(0, 6 - from)
      .split('');
    const next = [...digits];
    d.forEach((c, k) => (next[from + k] = c));
    setDigits(next);
    boxes.current[Math.min(5, from + d.length)]?.focus();
    if (next.every(Boolean)) void verify(next.join(''));
  };
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) boxes.current[i - 1]?.focus();
    if (e.key === 'ArrowLeft' && i > 0) boxes.current[i - 1]?.focus();
    if (e.key === 'ArrowRight' && i < 5) boxes.current[i + 1]?.focus();
  };

  if (step === 'name') {
    const first = firstName.trim();
    const last = lastName.trim();
    return (
      <Sheet open onOpenChange={(o) => !o && void done()} title="Nearly done">
        <p className="mu" style={{ margin: 0 }}>
          Number confirmed. What should stores and riders call you?
        </p>
        <form
          className="sec"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              // The API stores one name. First and last are asked for separately and joined
              // here; see the note on splitting the column if they must be distinct fields.
              await call('updateProfile', { body: { fullName: `${first} ${last}`, email: email.trim() } });
              await qc.invalidateQueries({ queryKey: qk.profile });
              toast(`Welcome to Geta, ${first}.`);
              await done();
            } catch (err) {
              setError(err instanceof ApiError ? (fieldErrors(err).email ?? problemMessage(err)) : problemMessage(null));
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="fr">
            <label className="f">
              First name
              <input className="in" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Nimali" required autoComplete="given-name" autoFocus />
            </label>
            <label className="f">
              Last name
              <input className="in" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Fernando" required autoComplete="family-name" />
            </label>
          </div>
          <label className="f">
            Email
            <input className="in" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.lk" required autoComplete="email" />
          </label>
          {error ? (
            <p className="ferr" role="alert">
              {error}
            </p>
          ) : null}
          <button className="btn p big w" disabled={busy || !first || !last || !email.trim()}>
            Create my account
          </button>
        </form>
      </Sheet>
    );
  }
  
  if (step === 'otp') {
    return (
      <Sheet open onOpenChange={(o) => !o && onDone()} title="Enter the code">
        <p className="mu" style={{ margin: 0 }}>
          We sent a 6-digit code to <b style={{ color: 'var(--ink)' }}>{displayPhone(phone)}</b>.{' '}
          <button type="button" className="btn s g0" onClick={() => setStep('phone')}>
            Change number
          </button>
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (digits.every(Boolean)) void verify(digits.join(''));
          }}
        >
          <fieldset className="otp" style={{ border: 0, padding: 0, margin: 0 }} aria-describedby={error ? 'otp-err' : undefined}>
            <legend className="sr-only">6-digit code</legend>
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => {
                  boxes.current[i] = el;
                }}
                value={d}
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={i === 0 ? 6 : 1}
                autoComplete={i === 0 ? 'one-time-code' : 'off'}
                aria-label={`Digit ${i + 1}`}
                aria-invalid={!!error}
                onChange={(e) => setDigit(i, e.target.value)}
                onKeyDown={(e) => onKey(i, e)}
                onPaste={(e: ClipboardEvent<HTMLInputElement>) => {
                  e.preventDefault();
                  paste(e.clipboardData.getData('text'), i);
                }}
                disabled={busy}
              />
            ))}
          </fieldset>
          {error ? (
            <p id="otp-err" className="ferr" role="alert" style={{ textAlign: 'center' }}>
              {error}
            </p>
          ) : null}
          <button className="btn p big w" style={{ marginTop: 16 }} disabled={busy || !digits.every(Boolean)}>
            Confirm
          </button>
        </form>
        <div className="row">
          <button type="button" className="btn s g0" disabled={resendIn > 0 || busy} onClick={() => void sendCode()}>
            {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open onOpenChange={(o) => !o && onDone()} title="Sign in or sign up to Geta">
      <p className="mu" style={{ margin: 0 }}>
        Your mobile number is your Geta account. We send a one-time code to confirm it. No password to remember.
      </p>
      <form
        className="sec"
        onSubmit={(e) => {
          e.preventDefault();
          void sendCode();
        }}
      >
        <label className="f" htmlFor="ph">
          Mobile number
        </label>
        <div className="row" style={{ flexWrap: 'nowrap', marginTop: -9 }}>
          <span className="btn" aria-hidden="true" style={{ pointerEvents: 'none' }}>
            +94
          </span>
          <input
            id="ph"
            className="in"
            name="ph"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="77 123 4567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            aria-invalid={!!error}
            aria-describedby={error ? 'ph-err' : undefined}
            autoFocus
          />
        </div>
        {error ? (
          <p id="ph-err" className="ferr" role="alert">
            {error}
          </p>
        ) : null}
        <button className="btn p big w" disabled={busy || phone.replace(/\D/g, '').length < 9}>
          Send me a code
        </button>
      </form>
      <p className="mu xs" style={{ margin: 0 }}>
        By continuing you agree to Geta&rsquo;s terms. We only use your number for orders, deliveries and bookings.
      </p>
    </Sheet>
  );
}
