'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter} from 'next/navigation';
import {  useState } from 'react';
import type { Address } from '@/contract/schemas';
import { displayPhone } from '@/components/auth/sign-in-sheet';
import { Icon } from '@/components/ui/icon';
import { Sheet } from '@/components/ui/sheet';
import { Empty, ErrorState, Skeleton } from '@/components/ui/states';
import { toast, toastError } from '@/components/ui/toast';
import { call, } from '@/lib/api/client';
import { useAuth } from '@/lib/auth-store';
import { signOut, signOutEverywhere } from '@/lib/auth-actions';
import { useAddresses, useProfile, useSessions, useSummary } from '@/lib/hooks';
import { formatLKR } from '@/lib/money';
import { fieldErrors, isApiError, problemMessage } from '@/lib/problems';
import { qk } from '@/lib/query-keys';
import { ago } from '@/lib/time';
import { useUI } from '@/lib/ui-store';
import { PhoneChangeSheet } from './phone-change-sheet';
import { BookingsSheet } from './bookings-sheet';

export function AccountView() {
  const signedIn = useAuth((s) => s.signedIn);
  const openOverlay = useUI((s) => s.open);
  const router = useRouter();
  if (!signedIn)
    return (
      <Empty
        title="Your Geta account"
        action={
          <button className="btn p" onClick={() => openOverlay({ type: 'signin', then: '/account' })}>
            Sign up or sign in
          </button>
        }
      >
        Sign up with your mobile number. That’s all it takes.
      </Empty>
    );
  return (
    <>
      <h1>Your account</h1>
      <div className="c2">
        <div className="sec">
          <ProfileCard />
          <AddressesCard />
          <DevicesCard />
        </div>
        <div className="sec">
          <SummaryCard />
          <section className="card" aria-labelledby="a-about">
            <h3 id="a-about">About Geta</h3>
            <p className="mu sm" style={{ margin: '0 0 10px' }}>
              Stores on Geta pay a flat monthly subscription, not a commission on what you buy. That’s why there’s no service fee on your basket.
            </p>
            <p className="mu sm" style={{ margin: 0 }}>
              When a store uses Geta riders, delivery is priced by distance and the fee goes to your rider in full. When a store delivers itself, it charges its
              own flat fee.
            </p>
          </section>
          <button
            className="btn w dn"
            data-testid="sign-out"
            onClick={async () => {
              try {
                await signOut();
                router.push('/');
                toast('Signed out.');
              } catch (e) {
                toastError(e);
              }
            }}
          >
            <Icon name="out" /> Sign out
          </button>
        </div>
      </div>
    </>
  );
}

function ProfileCard() {
  const p = useProfile();
  const qc = useQueryClient();
  const [name, setName] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [phoneSheet, setPhoneSheet] = useState(false);
  const save = useMutation({
    mutationFn: () =>
      call('updateProfile', { body: { fullName: (name ?? p.data?.fullName ?? '').trim(), email: (email ?? p.data?.email ?? '').trim() || undefined } }),
    onSuccess: (d) => {
      qc.setQueryData(qk.profile, d);
      setName(null);
      setEmail(null);
      setErrors({});
      toast('Saved.');
    },
    onError: (e) => (isApiError(e) && e.code === 'validation_failed' ? setErrors(fieldErrors(e)) : toastError(e)),
  });
  if (p.isLoading) return <Skeleton h={220} />;
  if (p.isError || !p.data) return <ErrorState detail="We couldn’t load your profile." retry={() => void p.refetch()} />;
  const local = p.data.phone.replace(/^\+94/, '');
  return (
    <section className="card" aria-labelledby="a-prof">
      <h3 id="a-prof">Profile</h3>
      <form
        className="sec"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="fr">
          <label className="f">
            Name
            <input
              className="in"
              value={name ?? p.data.fullName ?? ''}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={120}
              autoComplete="name"
              aria-invalid={!!errors.fullName}
            />
            {errors.fullName ? <span className="ferr">{errors.fullName}</span> : null}
          </label>
          <label className="f">
            Email (for receipts)
            <input
              className="in"
              type="email"
              value={email ?? p.data.email ?? ''}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="optional"
              autoComplete="email"
              aria-invalid={!!errors.email}
            />
            {errors.email ? <span className="ferr">{errors.email}</span> : null}
          </label>
        </div>
        <div className="f">
          <span>Mobile number</span>
          <div className="row">
            <input className="in" value={displayPhone(local)} disabled aria-label="Mobile number" />
            {p.data.phoneVerified ? (
              <span className="pill ok">
                <Icon name="check" size="s" /> Verified
              </span>
            ) : null}
            <button type="button" className="btn s" onClick={() => setPhoneSheet(true)}>
              Change
            </button>
          </div>
          <span className="mu xs" style={{ fontWeight: 500 }}>
            Your number is your Geta ID. Changing it needs a code sent to the new number.
          </span>
        </div>
        <div className="row">
          <button className="btn p" disabled={save.isPending || (name === null && email === null)}>
            Save
          </button>
        </div>
      </form>
      {phoneSheet ? <PhoneChangeSheet onDone={() => setPhoneSheet(false)} /> : null}
    </section>
  );
}

function AddressesCard() {
  const a = useAddresses();
  const qc = useQueryClient();
  const openOverlay = useUI((s) => s.open);
  const [editing, setEditing] = useState<Address | null>(null);
  const [deleting, setDeleting] = useState<Address | null>(null);
  const makeDefault = useMutation({
    mutationFn: (id: string) => call('updateAddress', { params: { id }, body: { isDefault: true } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: qk.addresses }),
    onError: (e) => toastError(e),
  });
  const del = useMutation({
    mutationFn: (id: string) => call('deleteAddress', { params: { id } }),
    onSuccess: () => {
      setDeleting(null);
      toast('Address removed.');
      void qc.invalidateQueries({ queryKey: qk.addresses });
    },
    onError: (e) => toastError(e),
  });
  return (
    <section className="card" aria-labelledby="a-addr">
      <h3 id="a-addr">Addresses</h3>
      {a.isLoading ? (
        <Skeleton h={100} />
      ) : a.data?.length ? (
        a.data.map((x) => (
          <div key={x.id} className="tl" data-testid="address-row">
            <Icon name={x.label === 'Work' ? 'store' : 'home'} />
            <div style={{ flex: 1 }}>
              <b>
                {x.label ?? 'Address'} {x.isDefault ? <span className="pill or">Default</span> : null}
              </b>
              <small>{[x.line1, x.area, x.city].filter(Boolean).join(', ')}</small>
            </div>
            {x.isDefault ? null : (
              <button className="btn s" onClick={() => makeDefault.mutate(x.id)} disabled={makeDefault.isPending}>
                Use
              </button>
            )}
            <button className="btn s g0" onClick={() => setEditing(x)} aria-label={`Edit ${x.label ?? 'address'}`}>
              Edit
            </button>
            <button className="btn s g0 dn" onClick={() => setDeleting(x)} aria-label={`Remove ${x.label ?? 'address'}`}>
              <Icon name="trash" size="s" />
            </button>
          </div>
        ))
      ) : (
        <div className="empty">
          <b>No addresses</b>
          <span>Add one to see delivery times and fees.</span>
        </div>
      )}
      <button className="btn s" style={{ marginTop: 12 }} onClick={() => openOverlay({ type: 'address-new' })}>
        <Icon name="plus" size="s" /> Add address
      </button>
      {editing ? <EditAddressSheet a={editing} onDone={() => setEditing(null)} /> : null}
      <Sheet
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Remove this address?"
        footer={
          <div className="row" style={{ width: '100%' }}>
            <button className="btn" onClick={() => setDeleting(null)}>
              Keep it
            </button>
            <span className="sp" />
            <button className="btn dn" onClick={() => deleting && del.mutate(deleting.id)} disabled={del.isPending}>
              Remove
            </button>
          </div>
        }
      >
        <p className="mu" style={{ margin: 0 }}>
          {deleting?.label ?? 'This address'} will be removed from your account on every device. Past orders keep their address.
        </p>
      </Sheet>
    </section>
  );
}

function EditAddressSheet({ a, onDone }: { a: Address; onDone: () => void }) {
  const qc = useQueryClient();
  const [label, setLabel] = useState(a.label ?? '');
  const [line1, setLine1] = useState(a.line1 ?? '');
  const [notes, setNotes] = useState(a.deliveryNotes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: () =>
      call('updateAddress', {
        params: { id: a.id },
        body: { label: label.trim() || undefined, line1: line1.trim() || undefined, deliveryNotes: notes.trim() },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.addresses });
      toast('Address saved.');
      onDone();
    },
    onError: (e) => (isApiError(e) && e.code === 'validation_failed' ? setErrors(fieldErrors(e)) : toastError(e)),
  });
  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onDone()}
      title="Edit address"
      footer={
        <button className="btn p blk" onClick={() => save.mutate()} disabled={save.isPending}>
          Save
        </button>
      }
    >
      <label className="f">
        Label
        <input className="in" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} />
      </label>
      <label className="f">
        Street address
        <input className="in" value={line1} onChange={(e) => setLine1(e.target.value)} maxLength={200} aria-invalid={!!errors.line1} />
        {errors.line1 ? <span className="ferr">{errors.line1}</span> : null}
      </label>
      <label className="f">
        Directions for the rider
        <textarea className="in" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Blue gate, second floor" />
      </label>
      <p className="mu xs" style={{ margin: 0 }}>
        To move the pin, add a new address and remove this one.
      </p>
    </Sheet>
  );
}

function DevicesCard() {
  const s = useSessions();
  const qc = useQueryClient();
  const router = useRouter();
  const [confirmAll, setConfirmAll] = useState(false);
  const revoke = useMutation({
    mutationFn: (id: string) => call('revokeSession', { params: { id } }),
    onSuccess: () => {
      toast('That device was signed out.');
      void qc.invalidateQueries({ queryKey: qk.sessions });
    },
    onError: (e) => toastError(e),
  });
  return (
    <section className="card" aria-labelledby="a-dev">
      <h3 id="a-dev">Signed-in devices</h3>
      {s.isLoading ? (
        <Skeleton h={80} />
      ) : s.isError ? (
        <p className="mu sm">{problemMessage(isApiError(s.error) ? s.error : null)}</p>
      ) : (
        s.data?.map((d) => (
          <div key={d.id} className="tl" data-testid="session-row">
            <Icon name={d.platform === 'web' ? 'store' : 'phone'} />
            <div style={{ flex: 1 }}>
              <b>
                {d.label} {d.current ? <span className="pill ok">This device</span> : null}
              </b>
              <small>
                {d.platform === 'web' ? 'Web' : d.platform === 'ios' ? 'iPhone app' : 'Android app'} · active {ago(d.lastSeenAt)}
              </small>
            </div>
            {d.current ? null : (
              <button className="btn s g0 dn" onClick={() => revoke.mutate(d.id)} disabled={revoke.isPending} aria-label={`Sign out ${d.label}`}>
                Sign out
              </button>
            )}
          </div>
        ))
      )}
      <button className="btn s dn" style={{ marginTop: 12 }} onClick={() => setConfirmAll(true)} data-testid="sign-out-everywhere">
        <Icon name="out" size="s" /> Sign out everywhere
      </button>
      <Sheet
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title="Sign out everywhere?"
        footer={
          <div className="row" style={{ width: '100%' }}>
            <button className="btn" onClick={() => setConfirmAll(false)}>
              Cancel
            </button>
            <span className="sp" />
            <button
              className="btn dn"
              data-testid="confirm-sign-out-everywhere"
              onClick={async () => {
                try {
                  await signOutEverywhere();
                  setConfirmAll(false);
                  router.push('/');
                  toast('Signed out on every device.');
                } catch (e) {
                  toastError(e);
                }
              }}
            >
              Sign out everywhere
            </button>
          </div>
        }
      >
        <p className="mu" style={{ margin: 0 }}>
          This signs you out on this browser, other browsers and the Geta app. Your baskets on each device stay where they are.
        </p>
      </Sheet>
    </section>
  );
}

function SummaryCard() {
  const [open, setOpen] = useState(false);
  const s = useSummary();
  return (
    <section className="card" aria-labelledby="a-sum">
      <h3 id="a-sum">Summary</h3>
      {s.data ? (
        <div className="tot">
          <div>
            <Link
              href="/orders"
              className="g sp"
              style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}
              aria-label="View all your orders"
              data-testid="summary-orders-link"
            >
              Orders placed
            </Link>
            <span className="n">{s.data.ordersPlaced}</span>
          </div>
          <div>
            <span className="g sp">Spent with stores</span>
            <span className="n">{formatLKR(s.data.spentMinor)}</span>
          </div>
          <div>
            <span className="g sp">Saved with offers</span>
            <span className="n ord">{formatLKR(s.data.savedMinor)}</span>
          </div>
          <div>
            {s.data.tableBookings > 0 ? (
              <button
                type="button"
                className="g sp"
                style={{
                  background: 'none',
                  border: 0,
                  padding: 0,
                  cursor: 'pointer',
                  font: 'inherit',
                  color: 'inherit',
                  textAlign: 'left',
                  textDecoration: 'underline',
                  textUnderlineOffset: 3,
                }}
                onClick={() => setOpen(true)}
                data-testid="summary-bookings-link"
              >
                Table bookings
              </button>
            ) : (
              <span className="g sp">Table bookings</span>
            )}
            <span className="n">{s.data.tableBookings}</span>
          </div>
        </div>
      ) : (
        <Skeleton h={120} />
      )}
      {open ? <BookingsSheet onClose={() => setOpen(false)} /> : null}
    </section>
  );
}
