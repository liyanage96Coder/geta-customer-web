import { Button, H, Layout, P, v } from './lib/ui';

export default function CustomerPhoneChanged() {
  return (
    <Layout preview="Your Geta account now uses a new mobile number.">
      <H>Your Geta number was changed</H>
      <P>
        Hi {v('firstName')}, the mobile number on your Geta account changed from <b>{v('oldPhone')}</b> to <b>{v('newPhone')}</b> on {v('changedAt')}, Sri Lanka
        time.
      </P>
      <P>From now on, sign in with the new number. Your orders, bookings, addresses and saved cards are unchanged.</P>
      <P muted>If you did not make this change, sign out everywhere from your account and call Geta support on {v('supportPhone')}.</P>
      <Button href={`${v('appUrl')}/account`}>Review your account</Button>
    </Layout>
  );
}
