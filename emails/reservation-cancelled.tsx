import { Button, Each, H, Layout, P, Unless, v } from './lib/ui';

export default function ReservationCancelled() {
  return (
    <Layout preview={`Your booking at ${v('storeName')} was cancelled.`}>
      <H>Your booking was cancelled</H>
      <Each name="byCustomer">
        <P>
          You cancelled your table for {v('partySize')} at {v('storeName')} on {v('day')} at {v('time')}, Sri Lanka time.
        </P>
      </Each>
      <Unless name="byCustomer">
        <P>
          {v('storeName')} cancelled your table for {v('partySize')} on {v('day')} at {v('time')}, Sri Lanka time.
        </P>
      </Unless>
      <Each name="advanceRefunded">
        <P>
          Your advance of <b>{v('advanceAmount')}</b> is being refunded to {v('paymentLabel')}.
        </P>
      </Each>
      <Each name="advanceKept">
        <P>
          Your advance of <b>{v('advanceAmount')}</b> was non-refundable and is not returned.
        </P>
      </Each>
      <Button href={`${v('appUrl')}/restaurant/${v('storeSlug')}?tab=reserve`}>Book again</Button>
    </Layout>
  );
}
