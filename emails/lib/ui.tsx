/**
 * Shared Geta email chrome. Templates render with literal {{placeholders}}; the backend fills them.
 * Colours match the web tokens (docs/DESIGN.md). Email clients need inline styles and tables.
 */
import { Body, Button as EButton, Container, Head, Heading, Hr, Html, Link, Preview, Section, Text } from '@react-email/components';
import type { CSSProperties, ReactNode } from 'react';

export const C = {
  bg: '#f8f6f3',
  card: '#ffffff',
  ink: '#1c1a17',
  muted: '#6e6860',
  line: '#ece7e1',
  accent: '#ff6a13',
  strong: '#cc4b07',
  accentInk: '#b84305',
  soft: '#fff1e7',
};
const font = "'Plus Jakarta Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** A placeholder: v('storeName') → {{storeName}} */
export const v = (name: string) => `{{${name}}}`;

/** {{#name}}children{{/name}}: a list or a condition, kept as text for the registry. */
export const Each = ({ name, children }: { name: string; children: ReactNode }) => (
  <>
    {`{{#${name}}}`}
    {children}
    {`{{/${name}}}`}
  </>
);
/** {{^name}}children{{/name}}: shown when the value is empty or false. */
export const Unless = ({ name, children }: { name: string; children: ReactNode }) => (
  <>
    {`{{^${name}}}`}
    {children}
    {`{{/${name}}}`}
  </>
);

export function Layout({ preview, children }: { preview: string; children: ReactNode }) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ background: C.bg, margin: 0, padding: '24px 0', fontFamily: font, color: C.ink }}>
        <Container style={{ maxWidth: 560, margin: '0 auto', padding: '0 12px' }}>
          <Text style={{ fontSize: 26, fontWeight: 800, color: C.accent, letterSpacing: '-0.5px', margin: '0 0 14px' }}>geta</Text>
          <Section style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: '24px 24px 8px' }}>{children}</Section>
          <Text style={{ fontSize: 12, lineHeight: '18px', color: C.muted, margin: '16px 4px 0' }}>
            Geta, Colombo, Sri Lanka. Stores on Geta pay a flat monthly subscription, never a commission, so there is no service fee on your basket. All times
            are Sri Lanka time (SLST, UTC+5:30).
          </Text>
          <Text style={{ fontSize: 12, lineHeight: '18px', color: C.muted, margin: '6px 4px 0' }}>
            You get this email because you have a Geta account. Manage it at{' '}
            <Link href={`${v('appUrl')}/account`} style={{ color: C.accentInk }}>{`${v('appHost')}/account`}</Link>.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export const H = ({ children }: { children: ReactNode }) => (
  <Heading as="h1" style={{ fontSize: 22, lineHeight: '28px', fontWeight: 800, margin: '0 0 12px' }}>
    {children}
  </Heading>
);

export const P = ({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: CSSProperties }) => (
  <Text style={{ fontSize: 15, lineHeight: '23px', margin: '0 0 14px', color: muted ? C.muted : C.ink, ...style }}>{children}</Text>
);

export const Button = ({ href, children }: { href: string; children: ReactNode }) => (
  <Section style={{ margin: '6px 0 20px' }}>
    <EButton href={href} style={{ background: C.strong, color: '#ffffff', fontWeight: 700, fontSize: 15, borderRadius: 12, padding: '12px 20px' }}>
      {children}
    </EButton>
  </Section>
);

/** A bordered fact box: codes, totals, booking details. */
export const Box = ({ children }: { children: ReactNode }) => (
  <Section style={{ background: C.bg, border: `1px solid ${C.line}`, borderRadius: 12, padding: '12px 16px', margin: '0 0 16px' }}>{children}</Section>
);

/** One "label .... value" line. */
export const Line = ({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) => (
  <table
    className="kv"
    role="presentation"
    width="100%"
    cellPadding={0}
    cellSpacing={0}
    style={{ fontSize: 14, lineHeight: '22px', fontWeight: strong ? 800 : 400 }}
  >
    <tbody>
      <tr>
        <td style={{ padding: '3px 0', color: strong ? C.ink : C.muted }}>{label}</td>
        <td style={{ padding: '3px 0', textAlign: 'right', color: C.ink }}>{value}</td>
      </tr>
    </tbody>
  </table>
);

export const Code = ({ children }: { children: ReactNode }) => (
  <Text style={{ fontSize: 30, fontWeight: 800, letterSpacing: '6px', margin: '4px 0', color: C.ink }}>{children}</Text>
);

export const Rule = () => <Hr style={{ borderColor: C.line, margin: '8px 0' }} />;

/** The refund sentence shared by rejected and cancelled orders. The backend decides; we only word it. */
export const RefundNote = () => (
  <>
    <Each name="refundAmount">
      <P>
        We have started a refund of <b>{v('refundAmount')}</b> to {v('paymentLabel')}. We will email you again when it is done.
      </P>
    </Each>
    <Unless name="refundAmount">
      <P>You were not charged for this order.</P>
    </Unless>
  </>
);
