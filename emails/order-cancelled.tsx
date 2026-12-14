import { Button, Each, H, Layout, P, RefundNote, Unless, v } from './lib/ui';

export default function OrderCancelled() {
  return (
    <Layout preview={`Order ${v('orderNumber')} was cancelled.`}>
      <H>Order {v('orderNumber')} was cancelled</H>
      <Each name="byCustomer">
        <P>
          You cancelled your order from {v('storeName')} at {v('cancelledAt')}, Sri Lanka time.
        </P>
      </Each>
      <Unless name="byCustomer">
        <P>
          Your order from {v('storeName')} was cancelled by {v('cancelledBy')} at {v('cancelledAt')}, Sri Lanka time.
        </P>
      </Unless>
      <RefundNote />
      <Button href={`${v('appUrl')}/orders/${v('orderId')}`}>View the order</Button>
    </Layout>
  );
}
