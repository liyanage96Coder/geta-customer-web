import { Box, H, Layout, Line, P, v } from './lib/ui';

export default function OrderRefunded() {
  return (
    <Layout preview={`Your refund of ${v('refundAmount')} is done.`}>
      <H>Your refund is done</H>
      <P>
        We refunded <b>{v('refundAmount')}</b> for order {v('orderNumber')} from {v('storeName')}.
      </P>
      <Box>
        <Line label="Amount" value={v('refundAmount')} strong />
        <Line label="Refunded to" value={v('paymentLabel')} />
        <Line label="When" value={`${v('refundedAt')} (Sri Lanka time)`} />
      </Box>
      <P muted>Your bank decides when the money shows on your statement.</P>
    </Layout>
  );
}
