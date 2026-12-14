import { Box, Button, H, Layout, Line, P, v } from './lib/ui';

export default function PaymentFailed() {
  return (
    <Layout preview={`Your payment to ${v('storeName')} did not go through.`}>
      <H>Your payment did not go through</H>
      <P>
        We could not take payment for order {v('orderNumber')} from {v('storeName')}. The store has not started on it yet.
      </P>
      <Box>
        <Line label="Amount" value={v('total')} />
        <Line label="Card" value={v('paymentLabel')} />
        <Line label="Reason" value={v('reason')} />
      </Box>
      <P muted>No money was taken. You can try again with the same card, another card, or another way to pay.</P>
      <Button href={`${v('appUrl')}/orders/${v('orderId')}`}>Try again</Button>
    </Layout>
  );
}
