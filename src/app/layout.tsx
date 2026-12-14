import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { cookies, headers } from 'next/headers';
import { Suspense } from 'react';
import { publicConfig } from '@/env';
import { AppProviders } from '@/components/providers/app-providers';
import { Header } from '@/components/shell/header';
import { LiveStrip } from '@/components/shell/live-strip';
import { Footer } from '@/components/shell/footer';
import { Telemetry } from '@/components/shell/telemetry';
import { parseLocCookie, LOC_COOKIE } from '@/lib/location';
import { COOKIE } from '@/server/session';
import './globals.css';
import Script from 'next/script';

const jakarta = localFont({
  // Latin only: one preloaded file. Customer copy is English; Sinhala and Tamil need their own fonts anyway.
  src: [{ path: './fonts/plus-jakarta-sans-latin-wght-normal.woff2', weight: '200 800', style: 'normal' }],
  variable: '--font-jakarta',
  display: 'swap',
});

const site = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'Geta: order from stores near you', template: '%s · Geta' },
  description: 'Groceries, food and table bookings from stores near you in Sri Lanka. No commission, ever: stores keep what they sell.',
  applicationName: 'Geta',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icons/icon.svg', apple: '/icons/apple-touch-icon.png' },
  openGraph: { siteName: 'Geta', type: 'website', locale: 'en_LK' },
  twitter: { card: 'summary_large_image' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#141210' },
  ],
  width: 'device-width',
  initialScale: 1,
};



// Applied before paint so a saved theme never flashes. Theme is device-only (§6).
const themeScript = `try{var t=localStorage.getItem('geta.theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t)}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [c, h] = await Promise.all([cookies(), headers()]);
  const nonce = h.get('x-nonce') ?? undefined;
  const signedIn = !!c.get(COOKIE.refresh)?.value;
  const sessionId = signedIn ? (c.get(COOKIE.session)?.value ?? null) : null;
  const loc = parseLocCookie(c.get(LOC_COOKIE)?.value);

  return (
    <html lang="en-LK" className={jakarta.variable} suppressHydrationWarning>
      <head>
        <Script id="geta-theme-init" strategy="beforeInteractive" nonce={nonce}>
          {themeScript}
        </Script>
      </head>
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <AppProviders config={publicConfig()} signedIn={signedIn} sessionId={sessionId}>
          <Suspense fallback={<header className="site-header" />}>
            <Header initialLabel={loc?.label ?? null} />
          </Suspense>
          <LiveStrip />
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <Footer />
          <Telemetry />
        </AppProviders>
      </body>
    </html>
  );
}
