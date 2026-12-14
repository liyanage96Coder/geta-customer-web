/**
 * Every customer notification Geta sends, by registry key (§13). The backend owns sending;
 * this app authors the templates and exports them for `platform.notification_templates`.
 *
 * Samples are built with the same formatters the web app uses, so previews show exactly the
 * strings the backend must supply: money as formatLKR() ("Rs 1,250"), times in Asia/Colombo.
 */
import type { ComponentType } from 'react';
import { formatLKR } from '../src/lib/money';
import { clockColombo, dayLabel } from '../src/lib/time';
import type { Ctx } from './lib/mustache';
import CustomerNewDeviceSignin from './customer-new-device-signin';
import CustomerPhoneChanged from './customer-phone-changed';
import CustomerWelcome from './customer-welcome';
import OrderCancelled from './order-cancelled';
import OrderDelivered from './order-delivered';
import OrderReceipt from './order-receipt';
import OrderRefunded from './order-refunded';
import OrderRejectedByStore from './order-rejected-by-store';
import PaymentFailed from './payment-failed';
import ReservationCancelled from './reservation-cancelled';
import ReservationConfirmed from './reservation-confirmed';

export type Channel = 'email' | 'sms' | 'push';

export type TemplateDef = {
  key: string;
  version: number;
  description: string;
  email?: { subject: string; component: ComponentType };
  sms?: boolean;
  push?: boolean;
  /** Named samples: the first is the default preview; the rest cover the other branches. */
  samples: Record<string, Ctx>;
};

// A fixed instant so previews and snapshots are stable: Tue 25 Nov 2025, 7:42 pm Colombo.
const AT = new Date('2025-11-25T14:12:00Z');
const at = (min = 0) => `${clockColombo(new Date(AT.getTime() + min * 60_000))}, ${dayLabel('2025-11-25', new Date('2025-01-01T00:00:00Z'))}`;

const base: Ctx = { appUrl: 'https://geta.com', appHost: 'geta.com', firstName: 'Nimali', supportPhone: '+94 11 200 0000' };
const order: Ctx = { ...base, orderId: '7b0c2f4e-3d1a-4e7e-9f1a-2c3b4d5e6f70', orderNumber: 'GT-48213', storeName: 'Cafe Shaze' };
const rs = (rupees: number) => formatLKR(BigInt(rupees) * 100n);

export const TEMPLATES: TemplateDef[] = [
  {
    key: 'customer.otp',
    version: 1,
    description: 'The 6-digit sign-in code. The last line lets browsers and phones fill the code in (WebOTP / SMS Retriever).',
    sms: true,
    samples: { default: { ...base, code: '482913', expiresMinutes: 5 } },
  },
  {
    key: 'customer.welcome',
    version: 1,
    description: 'After a new customer confirms their number.',
    email: { subject: 'Welcome to Geta, {{firstName}}', component: CustomerWelcome },
    samples: { default: { ...base, phone: '+94 77 123 4567' } },
  },
  {
    key: 'customer.phone_changed',
    version: 1,
    description: 'Sent to the old and the new number by SMS, and by email.',
    email: { subject: 'Your Geta number was changed', component: CustomerPhoneChanged },
    sms: true,
    samples: { default: { ...base, oldPhone: '+94 77 123 4567', newPhone: '+94 77 999 8888', newPhoneMasked: '+94 77 *** 8888', changedAt: at() } },
  },
  {
    key: 'customer.new_device_signin',
    version: 1,
    description: 'A device signed in for the first time. Links to the account page, never a one-click signed link.',
    email: { subject: 'New sign-in to your Geta account', component: CustomerNewDeviceSignin },
    push: true,
    samples: { default: { ...base, device: 'Chrome on Windows', signedInAt: at() } },
  },
  {
    key: 'order.receipt',
    version: 1,
    description: 'Every paid or cash order once the store accepts it. Every figure comes from the order as the API priced it.',
    email: { subject: 'Your Geta receipt · {{orderNumber}}', component: OrderReceipt },
    samples: {
      default: {
        ...order,
        placedAt: at(),
        lines: [
          { qty: '2', name: 'Lamprais', options: 'Extra egg', lineTotal: rs(3700) },
          { qty: '1', name: 'Iced Milo', options: '', lineTotal: rs(650) },
        ],
        subtotal: rs(4350),
        offers: [{ label: '10% off Lamprais', amount: formatLKR(37000n, { discount: true }) }],
        isDelivery: true,
        tracked: true,
        deliveryFee: rs(250),
        deliveredBy: 'Geta Delivery',
        addressLine: 'Home · 42 Flower Road, Colombo 7',
        total: rs(4230),
        paymentLabel: 'Visa ending 4242',
      },
      inHouse: {
        ...order,
        storeName: 'Keells Thimbirigasyaya',
        placedAt: at(),
        lines: [{ qty: '1.5 kg', name: 'Red rice', options: '', lineTotal: rs(540) }],
        subtotal: rs(540),
        offers: [],
        isDelivery: true,
        tracked: false,
        deliveryFee: rs(200),
        deliveredBy: 'Keells Thimbirigasyaya',
        addressLine: 'Home · 42 Flower Road, Colombo 7',
        total: rs(740),
        paymentLabel: 'Cash on delivery',
      },
      pickup: {
        ...order,
        placedAt: at(),
        lines: [{ qty: '1', name: 'Chicken kottu', options: 'Spicy', lineTotal: rs(1450) }],
        subtotal: rs(1450),
        offers: [],
        isDelivery: false,
        total: rs(1450),
        paymentLabel: 'Mastercard ending 4444',
      },
    },
  },
  {
    key: 'order.accepted',
    version: 1,
    description: 'The store accepted the order. SMS is optional per customer setting.',
    push: true,
    sms: true,
    samples: { default: { ...order, etaMinutes: 35 } },
  },
  {
    key: 'order.out_for_delivery',
    version: 1,
    description: 'Geta Delivery names the rider; in-house delivery names the store and never links to a live map.',
    push: true,
    samples: { default: { ...order, tracked: true, riderName: 'Kasun' }, inHouse: { ...order, storeName: 'Keells Thimbirigasyaya', tracked: false } },
  },
  {
    key: 'order.ready_for_pickup',
    version: 1,
    description: 'A pickup order is ready. The code comes from the API.',
    push: true,
    sms: true,
    samples: { default: { ...order, code: '7314' } },
  },
  {
    key: 'order.delivered',
    version: 1,
    description: 'Delivered, with a prompt to rate the store and rider. There is no tipping on Geta.',
    email: { subject: 'Delivered: your order from {{storeName}}', component: OrderDelivered },
    push: true,
    samples: { default: { ...order, deliveredAt: at(38) } },
  },
  {
    key: 'order.rejected_by_store',
    version: 1,
    description: 'The store declined. The refund line follows what the API says was charged.',
    email: { subject: '{{storeName}} could not take your order', component: OrderRejectedByStore },
    push: true,
    samples: {
      default: { ...order, reason: 'Kitchen is closing early today', refundAmount: rs(4230), paymentLabel: 'Visa ending 4242' },
      notCharged: { ...order, reason: 'Out of stock', refundAmount: '', paymentLabel: 'Cash on delivery' },
    },
  },
  {
    key: 'order.cancelled',
    version: 1,
    description: 'Cancelled by the customer, the store or Geta support.',
    email: { subject: 'Order {{orderNumber}} was cancelled', component: OrderCancelled },
    push: true,
    samples: {
      default: { ...order, byCustomer: true, cancelledAt: at(2), refundAmount: rs(4230), paymentLabel: 'Visa ending 4242' },
      byStore: { ...order, byCustomer: false, cancelledBy: 'Cafe Shaze', cancelledAt: at(5), refundAmount: '', paymentLabel: 'Cash on delivery' },
    },
  },
  {
    key: 'order.refunded',
    version: 1,
    description: 'A refund finished.',
    email: { subject: 'Your refund of {{refundAmount}} is done', component: OrderRefunded },
    samples: { default: { ...order, refundAmount: rs(4230), paymentLabel: 'Visa ending 4242', refundedAt: at(60) } },
  },
  {
    key: 'reservation.confirmed',
    version: 1,
    description: 'A booking is confirmed. A paid advance is always called non-refundable.',
    email: { subject: 'Booked: table for {{partySize}} at {{storeName}}', component: ReservationConfirmed },
    sms: true,
    samples: {
      default: {
        ...base,
        storeName: 'Ministry of Crab',
        code: '5820',
        day: 'Fri 28 Nov',
        time: '7:30 pm',
        partySize: 4,
        tableLabel: 'Table 12, terrace',
        advancePaid: true,
        advanceAmount: rs(2000),
        paymentLabel: 'Visa ending 4242',
      },
      noAdvance: {
        ...base,
        storeName: 'Cafe Shaze',
        code: '1946',
        day: 'Tomorrow',
        time: '1:00 pm',
        partySize: 2,
        tableLabel: 'Any table',
        advancePaid: false,
      },
    },
  },
  {
    key: 'reservation.reminder',
    version: 1,
    description: 'Sent the day before and 2 hours before. {{when}} is "tomorrow" or "in 2 hours".',
    push: true,
    sms: true,
    samples: {
      default: { ...base, storeName: 'Ministry of Crab', when: 'tomorrow', time: '7:30 pm', partySize: 4, code: '5820' },
      soon: { ...base, storeName: 'Ministry of Crab', when: 'in 2 hours', time: '7:30 pm', partySize: 4, code: '5820' },
    },
  },
  {
    key: 'reservation.cancelled',
    version: 1,
    description: 'A booking was cancelled. What happens to an advance is decided by the API, never by the template.',
    email: { subject: 'Your booking at {{storeName}} was cancelled', component: ReservationCancelled },
    sms: true,
    samples: {
      default: {
        ...base,
        storeName: 'Ministry of Crab',
        storeSlug: 'ministry-of-crab',
        day: 'Fri 28 Nov',
        time: '7:30 pm',
        partySize: 4,
        byCustomer: true,
        advanceKept: true,
        advanceRefunded: false,
        advanceAmount: rs(2000),
      },
      byStoreRefunded: {
        ...base,
        storeName: 'Ministry of Crab',
        storeSlug: 'ministry-of-crab',
        day: 'Fri 28 Nov',
        time: '7:30 pm',
        partySize: 4,
        byCustomer: false,
        advanceKept: false,
        advanceRefunded: true,
        advanceAmount: rs(2000),
        paymentLabel: 'Visa ending 4242',
      },
    },
  },
  {
    key: 'payment.failed',
    version: 1,
    description: 'A card payment failed. The link opens the order, where the customer can retry; it carries no token.',
    email: { subject: 'Your payment to {{storeName}} did not go through', component: PaymentFailed },
    push: true,
    samples: { default: { ...order, total: rs(4230), paymentLabel: 'Visa ending 4242', reason: 'Declined by your bank' } },
  },
];

export const channelsOf = (t: TemplateDef): Channel[] => [
  ...(t.email ? (['email'] as const) : []),
  ...(t.sms ? (['sms'] as const) : []),
  ...(t.push ? (['push'] as const) : []),
];

/** Where a plain-text template lives: notifications/<key>.<channel>.en.txt */
export const textPath = (key: string, channel: 'sms' | 'push') => `notifications/${key}.${channel}.en.txt`;
