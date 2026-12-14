import { Button, H, Layout, P, v } from './lib/ui';

export default function CustomerWelcome() {
  return (
    <Layout preview="Your number is your Geta account. No service fee, ever.">
      <H>Welcome to Geta, {v('firstName')}</H>
      <P>
        Your mobile number, <b>{v('phone')}</b>, is your Geta account. There is no password: we send a one-time code whenever you sign in on a new device.
      </P>
      <P>
        Order from markets and restaurants near you, track your delivery live, and book a table. Stores on Geta pay a flat monthly subscription, not a
        commission on what you buy, so there is <b>no service fee</b> on your basket.
      </P>
      <P muted>When a store uses Geta Delivery, the delivery fee goes to your rider in full. When a store delivers itself, it charges its own flat fee.</P>
      <Button href={v('appUrl')}>Start an order</Button>
    </Layout>
  );
}
