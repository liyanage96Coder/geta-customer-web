import { Box, Button, Each, H, Layout, Line, P, Rule, Unless, v } from './lib/ui';

export default function OrderReceipt() {
  return (
    <Layout preview={`Receipt for order ${v('orderNumber')} from ${v('storeName')}.`}>
      <H>Your receipt from {v('storeName')}</H>
      <P muted>
        Order {v('orderNumber')} · placed {v('placedAt')}, Sri Lanka time
      </P>
      <Box>
        <Each name="lines">
          <Line
            label={
              <>
                {v('qty')} × {v('name')}
                <Each name="options">
                  <br />
                  <span style={{ fontSize: 12 }}>{v('options')}</span>
                </Each>
              </>
            }
            value={v('lineTotal')}
          />
        </Each>
        <Rule />
        <Line label="Subtotal" value={v('subtotal')} />
        <Each name="offers">
          <Line label={v('label')} value={v('amount')} />
        </Each>
        <Each name="isDelivery">
          <Line label="Delivery" value={v('deliveryFee')} />
        </Each>
        <Line label="Service fee" value="None" />
        <Rule />
        <Line label="Total" value={v('total')} strong />
      </Box>
      <Box>
        <Line label="Paid with" value={v('paymentLabel')} />
        <Each name="isDelivery">
          <Line label="Delivered to" value={v('addressLine')} />
          <Line label="Delivery by" value={v('deliveredBy')} />
        </Each>
        <Unless name="isDelivery">
          <Line label="Pickup at" value={v('storeName')} />
        </Unless>
      </Box>
      <Each name="isDelivery">
        <Each name="tracked">
          <P muted>The delivery fee goes to your Geta Delivery rider in full.</P>
        </Each>
        <Unless name="tracked">
          <P muted>{v('storeName')} delivers this order itself and sets its own delivery fee.</P>
        </Unless>
      </Each>
      <Button href={`${v('appUrl')}/orders/${v('orderId')}`}>View your order</Button>
    </Layout>
  );
}
