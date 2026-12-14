import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy', alternates: { canonical: '/legal/privacy' } };

export default function Privacy() {
  return (
    <div className="wrap" style={{ maxWidth: 760 }}>
      <div className="sec">
        <h1>Privacy</h1>
        <p className="mu">What this website keeps, and where.</p>
      </div>
      <div className="card sm" style={{ display: 'grid', gap: 10 }}>
        <p>
          <b>Your account.</b> Your mobile number is your account. Your name, addresses, orders and bookings are kept by Geta so they appear on every device you
          sign in on.
        </p>
        <p>
          <b>On this device.</b> This browser keeps your baskets, the address you set before signing in, a rough location (to about 100 m) so pages show the
          right delivery fees, and your light or dark theme. Signing out clears your session; baskets stay until you empty them.
        </p>
        <p>
          <b>Cards.</b> Card numbers are typed on the payment provider’s page. Geta and this website never see or store them; only the card brand and last four
          digits are shown.
        </p>
        <p>
          <b>Cookies.</b> We use only the cookies that keep you signed in, protect forms from forgery and remember your rough location. No advertising cookies.
        </p>
        <p className="mu">The full privacy notice is published by Geta.</p>
      </div>
    </div>
  );
}
