import { Box, Button, Code, Each, H, Layout, Line, P, v } from './lib/ui';

export default function ReservationConfirmed() {
  return (
    <Layout preview={`Table for ${v('partySize')} at ${v('storeName')}, ${v('day')} ${v('time')}.`}>
      <H>Your table is booked</H>
      <P>{v('storeName')} is expecting you. Show this code when you arrive.</P>
      <Box>
        <Code>{v('code')}</Code>
        <Line label="Day" value={v('day')} />
        <Line label="Time" value={`${v('time')} (Sri Lanka time)`} />
        <Line label="Party" value={`${v('partySize')} people`} />
        <Line label="Table" value={v('tableLabel')} />
        <Each name="advancePaid">
          <Line label="Advance paid" value={`${v('advanceAmount')} · ${v('paymentLabel')}`} />
        </Each>
      </Box>
      <Each name="advancePaid">
        <P>
          <b>The advance is non-refundable.</b>
        </P>
      </Each>
      <Button href={`${v('appUrl')}/orders`}>See your bookings</Button>
    </Layout>
  );
}
