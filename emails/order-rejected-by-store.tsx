import { Box, Button, H, Layout, Line, P, RefundNote, v } from './lib/ui';

export default function OrderRejectedByStore() {
  return (
    <Layout preview={`${v('storeName')} could not take your order.`}>
      <H>{v('storeName')} could not take your order</H>
      <P>
        Sorry, {v('firstName')}. Order {v('orderNumber')} was declined by the store.
      </P>
      <Box>
        <Line label="Reason" value={v('reason')} />
      </Box>
      <RefundNote />
      <Button href={v('appUrl')}>Find another store</Button>
    </Layout>
  );
}
