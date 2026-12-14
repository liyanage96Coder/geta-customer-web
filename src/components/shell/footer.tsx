import Link from 'next/link';
import { InstallButton } from './pwa';
import { ThemeToggle } from './theme-toggle';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="row wr">
        <b style={{ color: 'var(--ink)' }}>geta</b>
        <span>· no commission, ever. Stores keep what they sell.</span>
        <span className="sp" />
        <InstallButton />
        <ThemeToggle />
      </div>
      <nav aria-label="Legal">
        <Link href="/legal/terms">Terms</Link>
        <Link href="/legal/privacy">Privacy</Link>
        <Link href="/offers">Offers</Link>
        <Link href="/account">Your account</Link>
      </nav>
    </footer>
  );
}
