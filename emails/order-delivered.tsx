import { Button, H, Layout, P, v } from './lib/ui';

export default function OrderDelivered() {
  return (
    <Layout preview={`Delivered. How was ${v('storeName')}?`}>
      <H>Your order was delivered</H>
      <P>
        Order {v('orderNumber')} from {v('storeName')} was delivered at {v('deliveredAt')}, Sri Lanka time. Enjoy!
      </P>
      <P>How did it go? A quick rating of the store and the delivery helps other customers and helps {v('storeName')} improve.</P>
      <Button href={`${v('appUrl')}/orders/${v('orderId')}`}>Rate your order</Button>
    </Layout>
  );
}
