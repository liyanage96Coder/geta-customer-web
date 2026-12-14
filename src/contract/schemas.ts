/**
 * The wire contract between the Geta customer clients (web now, Flutter later) and the backend.
 *
 * One source of truth: these Zod schemas generate `openapi/geta.json` (scripts/gen-openapi.ts),
 * validate every mock-server response, back the contract tests, and feed docs/CLIENT_CONTRACT.md.
 *
 * Field names follow the real Spring Boot backend (camelCase, money as `*Minor` integers in LKR cents).
 * Anything the backend does not have yet is marked `gap()` in its description and is logged in
 * DECISIONS.md under "Contract gaps". Gap fields are optional so the client degrades gracefully
 * against today's backend.
 *
 * Money is parsed into `bigint` on the client (src/lib/api/json.ts). Never `Number`.
 */
import { z } from 'zod';

export const GAP = '[GAP] ';
/** Marks a field or endpoint the real backend does not provide yet. */
export const gap = (text: string) => GAP + text;

export const money = z.bigint().meta({ description: 'Integer minor units (LKR cents). int64 on the wire.' });
export const uuid = z.string().min(1);
export const isoTime = z.string().meta({ description: 'ISO-8601 timestamp with offset (UTC from the backend).' });
export const localTime = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/)
  .meta({ description: 'Asia/Colombo wall-clock time HH:MM[:SS].' });
export const i18n = z.record(z.string(), z.string()).nullable().optional();

export const page = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), limit: z.number().int(), offset: z.number().int(), hasMore: z.boolean() });

// ---------------------------------------------------------------- problems

export const Problem = z.object({
  type: z.string().optional(),
  title: z.string().optional(),
  status: z.number().int(),
  detail: z.string().optional(),
  code: z.string(),
  requestId: z.string().optional(),
  details: z.record(z.string(), z.unknown()).optional(),
});
export type Problem = z.infer<typeof Problem>;

// ---------------------------------------------------------------- auth

export const OtpRequestBody = z.object({ phone: z.string().max(32), audience: z.literal('customer') });
export const OtpSent = z.object({
  status: z.string(),
  expiresInSeconds: z.number().int(),
  resendAfterSeconds: z
    .number()
    .int()
    .optional()
    .meta({ description: gap('Seconds before a resend is allowed.') }),
});
export const OtpVerifyBody = z.object({
  phone: z.string().max(32),
  code: z.string().regex(/^\d{4,8}$/),
  audience: z.literal('customer'),
  device: z
    .object({ platform: z.enum(['web', 'ios', 'android']), label: z.string().max(80) })
    .optional()
    .meta({ description: gap('Names the session in the signed-in devices list.') }),
});
export const IssuedTokens = z.object({
  accessToken: z.string(),
  refreshToken: z.string().nullable(),
  tokenType: z.string(),
  expiresIn: z.number().int(),
  audience: z.string(),
  userId: uuid,
  permissions: z.array(z.string()),
  isNewCustomer: z.boolean().nullish().meta({ description: 'True on the sign-in that created the customer, so the client asks for a name.' }),
  sessionId: z.string().nullish().meta({ description: 'This device’s session id (refresh-token family). Null for the till.' }),
});
export type IssuedTokens = z.infer<typeof IssuedTokens>;
export const RefreshBody = z.object({ refreshToken: z.string() });
export const LogoutBody = z.object({ refreshToken: z.string().optional() });

export const Me = z.object({
  userId: uuid,
  audience: z.string(),
  permissions: z.array(z.string()),
  email: z.string().nullable(),
  phoneLast2: z.string().nullable(),
  locale: z.string().nullable(),
});

export const PhoneChangeRequestBody = z.object({ phone: z.string().max(32) });
export const PhoneChangeVerifyBody = z.object({ phone: z.string().max(32), code: z.string().regex(/^\d{4,8}$/) });

export const Session = z.object({
  id: z.string(),
  platform: z.enum(['web', 'ios', 'android']),
  label: z.string(),
  createdAt: isoTime,
  lastSeenAt: isoTime,
  current: z.boolean(),
});
export type Session = z.infer<typeof Session>;

export const DeviceBody = z.object({
  platform: z.enum(['web', 'ios', 'android']),
  pushToken: z.string().max(4096),
  appVersion: z.string().max(40).optional(),
});

// ---------------------------------------------------------------- storefront

export const StorefrontKind = z.enum(['market', 'restaurant']);
export type StorefrontKind = z.infer<typeof StorefrontKind>;
export const UnavailableReason = z
  .enum(['outside_hours', 'outlet_paused', 'outlet_inactive', 'outlet_not_found', 'merchant_paused', 'merchant_banned', 'merchant_closed'])
  .or(z.string());

export const OfferType = z.enum(['percent', 'fixed', 'bogo', 'free_delivery']);
export const Offer = z.object({
  id: uuid,
  outletId: uuid.nullable(),
  name: z.string(),
  code: z.string().nullable(),
  type: OfferType,
  percentBps: z.number().int().nullable().optional(),
  amountMinor: money.nullable().optional(),
  scope: z.string().nullable().optional(),
  minSubtotalMinor: money.nullable().optional(),
  newCustomersOnly: z.boolean().nullable().optional(),
  startsAt: isoTime.nullable().optional(),
  endsAt: isoTime.nullable().optional(),
  dailyFrom: localTime.nullable().optional(),
  dailyTo: localTime.nullable().optional(),
  fundedBy: z.string().nullable().optional(),
  outletName: z
    .string()
    .optional()
    .meta({ description: gap('Store name, so /offers can render without N extra calls.') }),
  outletSlug: z
    .string()
    .optional()
    .meta({ description: gap('Store slug for the link.') }),
  storefrontKind: StorefrontKind.optional().meta({ description: gap('Store kind for the link prefix.') }),
  outletArea: z
    .string()
    .optional()
    .meta({ description: gap('Store area.') }),
  liveNow: z
    .boolean()
    .optional()
    .meta({ description: gap('Inside its daily window right now (Colombo).') }),
});
export type Offer = z.infer<typeof Offer>;

export const DeliveryLine = z
  .object({
    mode: z.enum(['geta', 'inhouse']),
    feeMinor: money,
    distanceKm: z.string().optional().meta({ description: 'numeric(…,1) as a string, e.g. "3.2". Geta mode.' }),
    radiusKm: z.string().optional().meta({ description: 'In-house radius, e.g. "5".' }),
  })
  .meta({ description: gap('The store card’s delivery line, quoted by the backend for the given lat/lng.') });

export const OutletCard = z.object({
  id: uuid,
  name: z.string(),
  nameI18n: i18n,
  slug: z.string(),
  storefrontKind: StorefrontKind,
  merchantType: z.string(),
  area: z.string().nullable(),
  city: z.string().nullable(),
  ratingAvg: z
    .union([z.string(), z.number()])
    .nullable()
    .transform((value) => (value === null ? null : String(value)))
    .meta({ description: 'Numeric rating normalized to a string, e.g. "4.6"' }),
  ratingCount: z.number().int(),
  prepMinutes: z.number().int().nullable(),
  minOrderMinor: money.nullable(),
  acceptsPickup: z.boolean(),
  acceptsDineIn: z.boolean(),
  getaDeliveryEnabled: z.boolean(),
  inhouseDeliveryFeeMinor: money.nullable(),
  logoUrl: z.string().nullable(),
  coverUrl: z.string().nullable(),
  distanceM: z.number().int().nullable(),
  canOrder: z.boolean(),
  unavailableReason: UnavailableReason.nullable(),
  opensAt: isoTime
    .nullable()
    .optional()
    .meta({ description: gap('Next opening time when closed.') }),
  etaMinutes: z
    .object({ min: z.number().int(), max: z.number().int() })
    .nullable()
    .optional()
    .meta({ description: gap('ETA range for the given lat/lng.') }),
  delivery: DeliveryLine.nullable().optional(),
  topOffer: Offer.pick({ id: true, name: true, code: true, type: true })
    .nullable()
    .optional()
    .meta({ description: gap('Best live offer for the card.') }),
  featured: z
    .boolean()
    .optional()
    .meta({ description: gap('Priority placement. Undecided whether it is shown.') }),
});
export type OutletCard = z.infer<typeof OutletCard>;

export const OutletHours = z.object({ dow: z.number().int().min(0).max(6), opensAt: localTime, closesAt: localTime });

export const Outlet = OutletCard.omit({ distanceM: true, delivery: true, etaMinutes: true, topOffer: true }).extend({
  merchantId: uuid,
  tradeName: z.string().nullable(),
  phone: z.string().nullable(),
  addressLine: z.string().nullable(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  about: z.string().nullable(),
  minOrderAppliesTo: z.string().nullable(),
  deliveryRadiusKm: z
    .union([z.string(), z.number()])
    .nullable()
    .transform((value) => (value === null ? null : String(value))),
  pricesIncludeTax: z.boolean(),
  hasGetaDelivery: z.boolean(),
  hasInhouseDelivery: z.boolean(),
  hasPickup: z.boolean(),
  hasDineIn: z.boolean(),
  hasReservations: z.boolean(),
  hours: z.array(OutletHours),
  deliveryModes: z.array(z.enum(['geta', 'inhouse'])),
  distanceM: z.number().int().nullable().optional(),
  delivery: DeliveryLine.nullable().optional(),
  etaMinutes: z.object({ min: z.number().int(), max: z.number().int() }).nullable().optional(),
});
export type Outlet = z.infer<typeof Outlet>;

export const Addon = z.object({ id: uuid, name: z.string(), nameI18n: i18n, priceMinor: money });
export const Variant = z.object({
  id: uuid,
  label: z.string().nullable(),
  packSize: z.string().nullable().meta({ description: 'numeric(12,3) as a string' }),
  packUnit: z.string().nullable(),
  priceMinor: money,
  available: z.boolean(),
  availableQty: z
    .union([z.string(), z.number()])
    .nullable()
    .transform((value) => (value === null ? null : String(value)))
    .meta({
      description: 'numeric(12,3) normalized to a string; null when stock is not tracked',
    }),
});
export type Variant = z.infer<typeof Variant>;
export const MenuItem = z.object({
  id: uuid,
  kind: z.string(),
  name: z.string(),
  nameI18n: i18n,
  description: z.string().nullable(),
  soldBy: z.string().nullable(),
  imageUrl: z.string().nullable(),
  availableNow: z.boolean(),
  availableFrom: localTime.nullable(),
  availableUntil: localTime.nullable(),
  variants: z.array(Variant),
  addons: z.array(Addon),
});
export type MenuItem = z.infer<typeof MenuItem>;
export const Category = z.object({ id: uuid.nullable(), name: z.string(), nameI18n: i18n, items: z.array(MenuItem) });
export const Menu = z.object({ outlet: Outlet, categories: z.array(Category) });
export type Menu = z.infer<typeof Menu>;

export const SearchHit = z.object({
  outletId: uuid,
  outletSlug: z.string(),
  outletName: z.string(),
  storefrontKind: StorefrontKind,
  itemId: uuid.nullable(),
  itemName: z.string().nullable(),
  distanceM: z.number().int().nullable(),
  canOrder: z.boolean(),
  fromPriceMinor: money
    .nullable()
    .optional()
    .meta({ description: gap('Lowest variant price for item hits.') }),
  imageUrl: z
    .string()
    .nullable()
    .optional()
    .meta({ description: gap('Item image.') }),
});
export type SearchHit = z.infer<typeof SearchHit>;

// ---------------------------------------------------------------- reservations

export const AvailabilityTable = z.object({ id: uuid, label: z.string(), seats: z.number().int(), floor: z.string() });
export const Availability = z
  .object({
    date: z.string(),
    partySize: z.number().int(),
    partySizes: z.array(z.number().int()),
    days: z.number().int().meta({ description: 'How many days ahead can be booked (today included).' }),
    holdMinutes: z.number().int(),
    slots: z.array(z.object({ time: localTime, startsAt: isoTime, available: z.boolean(), tables: z.array(AvailabilityTable) })),
    advance: z.object({ amountMinor: money, refundable: z.literal(false) }).nullable(),
    cancellation: z.object({ freeUntil: isoTime.nullable(), advanceRefundable: z.boolean() }).nullable().optional(),
  })
  .meta({ description: gap('Replaces GET /outlets/{id}/booking-slots (which returns only times).') });
export type Availability = z.infer<typeof Availability>;

export const ReservationStatus = z.enum(['requested', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show']);
export const Reservation = z.object({
  id: uuid,
  outletId: uuid,
  outletName: z.string(),
  outletSlug: z.string().optional(),
  code: z.string(),
  partySize: z.number().int(),
  startsAt: isoTime,
  endsAt: isoTime.nullable().optional(),
  status: ReservationStatus,
  notes: z.string().nullable().optional(),
  advanceMinor: money.nullable(),
  tableLabel: z
    .string()
    .nullable()
    .optional()
    .meta({ description: gap('Null for "any table".') }),
  floor: z.string().nullable().optional(),
  canCancel: z
    .boolean()
    .optional()
    .meta({ description: gap('Server-side cancellation rule.') }),
  canEdit: z.boolean().optional(),
  changeUntil: isoTime.optional(),
  advanceRefundable: z.boolean().optional(),
  holdMinutes: z.number().int().optional(),
  version: z.number().int().optional(),
  channel: z.enum(['web', 'ios', 'android', 'console']).optional(),
  payment: z
    .object({
      status: z.enum(['paid', 'requires_action', 'failed']),
      redirectUrl: z.string().nullable().optional(),
      failureReason: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
});
export type Reservation = z.infer<typeof Reservation>;
export const ReservationBody = z.object({
  outletId: uuid,
  partySize: z.number().int().min(1).max(50),
  startsAt: isoTime,
  durationMinutes: z.number().int().min(30).max(360).optional(),
  notes: z.string().max(500).optional(),
  guestName: z.string().max(120).optional(),
  guestPhone: z.string().max(32).optional(),
  tableId: uuid.optional().meta({ description: gap('Chosen table; omit for any table.') }),
  payment: z
    .object({ method: z.literal('card'), savedCardId: uuid.optional(), saveCard: z.boolean().optional() })
    .optional()
    .meta({ description: gap('Pays the advance when availability returned one.') }),
});

// ---------------------------------------------------------------- customer profile

export const Profile = z.object({
  userId: uuid,
  fullName: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().meta({ description: 'The customer’s own number in full (E.164).' }),
  phoneVerified: z.boolean(),
  locale: z.enum(['en', 'si', 'ta']).nullable(),
  version: z.number().int().optional(),
});
export type Profile = z.infer<typeof Profile>;
export const ProfilePatch = z.object({
  fullName: z.string().max(120).optional(),
  email: z.string().email().max(320).or(z.literal('')).optional(),
  locale: z.enum(['en', 'si', 'ta']).optional(),
});

export const Address = z.object({
  id: uuid,
  label: z.string().nullable(),
  line1: z.string().nullable(),
  line2: z.string().nullable(),
  area: z.string().nullable(),
  city: z.string().nullable(),
  lat: z.number(),
  lng: z.number(),
  landmark: z.string().nullable(),
  deliveryNotes: z.string().nullable(),
  contactPhone: z.string().nullable(),
  isDefault: z.boolean(),
  version: z.number().int().optional(),
});
export type Address = z.infer<typeof Address>;
export const AddressBody = z.object({
  label: z.string().max(40).optional(),
  line1: z.string().max(200).optional(),
  line2: z.string().max(200).optional(),
  area: z.string().max(80).optional(),
  city: z.string().max(80).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  landmark: z.string().max(200).optional(),
  deliveryNotes: z.string().max(500).optional(),
  contactPhone: z.string().max(32).optional(),
  isDefault: z.boolean().optional(),
});

export const SavedCard = z.object({
  id: uuid,
  brand: z.string(),
  last4: z.string(),
  expMonth: z.number().int(),
  expYear: z.number().int(),
  isDefault: z.boolean().optional(),
});
export type SavedCard = z.infer<typeof SavedCard>;
export const CardSession = z
  .object({ sessionRef: z.string(), redirectUrl: z.string(), expiresAt: isoTime })
  .meta({ description: gap('A gateway tokenisation session: the card is typed on the gateway’s page, never here.') });

export const Summary = z
  .object({ ordersPlaced: z.number().int(), spentMinor: money, savedMinor: money, tableBookings: z.number().int() })
  .meta({ description: gap('Account summary. No tips.') });

export const Wallet = z.object({ live: z.boolean(), balanceMinor: money.nullable() }).meta({ description: gap('Only if the wallet is live.') });

// ---------------------------------------------------------------- quotes and orders

export const QuoteLineBody = z.object({
  variantId: uuid,
  qty: z
    .string()
    .regex(/^\d+(\.\d{1,3})?$/)
    .meta({ description: 'Decimal as a string (numeric(12,3)).' }),
  addonIds: z.array(uuid).max(20).optional(),
  note: z.string().max(300).optional(),
});
export type QuoteLineBody = z.infer<typeof QuoteLineBody>;
export const QuoteBody = z.object({
  outletId: uuid,
  orderType: z.enum(['delivery', 'pickup']),
  deliveryMode: z.enum(['geta', 'inhouse']).optional(),
  addressId: uuid.optional(),
  lines: z.array(QuoteLineBody).min(1).max(60),
  promoCode: z.string().max(40).optional(),
  promoCodes: z
    .array(z.string().max(40))
    .max(5)
    .optional()
    .meta({ description: gap('Stacked codes. Today one promoCode is accepted.') }),
});
export type QuoteBody = z.infer<typeof QuoteBody>;
export const QuoteLine = z.object({
  key: z.string(),
  itemId: uuid,
  variantId: uuid,
  name: z.string(),
  variantLabel: z.string().nullable(),
  qty: z.union([z.string(), z.number()]).transform((value) => String(value)),
  unitPriceMinor: money,
  addons: z.array(z.object({ id: uuid, name: z.string(), priceMinor: money })),
  addonsPerUnitMinor: money,
  discountMinor: money,
  taxMinor: money,
  taxIncludedMinor: money,
  lineTotalMinor: money,
  note: z.string().nullable(),
  problem: z
    .object({ code: z.string(), detail: z.string().optional(), maxQty: z.string().optional() })
    .nullable()
    .optional()
    .meta({ description: gap('Per-line problem (sold out, quantity limit) instead of failing the whole quote.') }),
});
export type QuoteLine = z.infer<typeof QuoteLine>;
export const Quote = z.object({
  quoteId: uuid,
  outletId: uuid,
  orderType: z.string(),
  deliveryMode: z.string(),
  lines: z.array(QuoteLine),
  subtotalMinor: money,
  discountMinor: money,
  deliveryFeeMinor: money,
  taxMinor: money,
  taxIncludedMinor: money,
  totalMinor: money,
  distanceM: z.number().int().nullable(),
  promoCode: z.string().nullable(),
  promoNotAppliedReason: z.string().nullable(),
  expiresAt: isoTime,
  codAvailable: z.boolean(),
  serviceFeeMinor: money.optional().meta({ description: gap('Always 0. Rendered as "None".') }),
  appliedOffers: z
    .array(z.object({ name: z.string(), amountMinor: money, code: z.string().nullable() }))
    .optional()
    .meta({ description: gap('Names of every offer applied (stacked).') }),
  minimumShortfallMinor: money.optional().meta({ description: gap('Instead of failing with minimum_order, return the shortfall.') }),
  minimumMinor: money.nullable().optional(),
  paymentMethodsAllowed: z
    .array(z.enum(['card', 'cash', 'wallet']))
    .optional()
    .meta({ description: gap('Replaces codAvailable.') }),
  pricesIncludeTax: z.boolean().optional(),
  canOrder: z
    .boolean()
    .optional()
    .meta({ description: gap('False when the store closed or paused after the quote.') }),
  warnings: z.array(z.object({ code: z.string(), detail: z.string() })).optional(),
  cardChargeNote: z
    .string()
    .optional()
    .meta({ description: gap('The wording for when the card is charged.') }),
});
export type Quote = z.infer<typeof Quote>;

export const CheckoutBody = z.object({
  quoteId: uuid,
  paymentMethod: z.enum(['card', 'cash']),
  savedCardId: uuid.optional(),
  saveCard: z.boolean().optional(),
  note: z.string().max(500).optional(),
});
export const CheckoutResult = z.object({
  orderId: uuid,
  code: z.string(),
  status: z.string(),
  paymentMethod: z.string(),
  paymentStatus: z.string(),
  redirectUrl: z.string().nullable(),
  failureReason: z.string().nullable(),
  totalMinor: money,
  handoverCode: z.string().nullable(),
});
export type CheckoutResult = z.infer<typeof CheckoutResult>;

export const OrderStatus = z.enum([
  'pending_payment',
  'placed',
  'accepted',
  'ready',
  'out_for_delivery',
  'delivered',
  'completed',
  'cancelled',
  'rejected',
  'failed',
]);
export type OrderStatus = z.infer<typeof OrderStatus>;
export const Channel = z.enum(['web', 'ios', 'android']);

export const OrderSummary = z.object({
  id: uuid,
  code: z.string(),
  outletId: uuid,
  outletName: z.string(),
  type: z.enum(['delivery', 'pickup', 'dine_in', 'walk_in']),
  deliveryMode: z.enum(['none', 'geta', 'inhouse']),
  status: OrderStatus,
  paymentState: z.string(),
  totalMinor: money,
  placedAt: isoTime,
  promisedAt: isoTime.nullable(),
  completedAt: isoTime.nullable(),
  cancelledAt: isoTime.nullable(),
  rated: z.boolean(),
  riderRated: z.boolean().optional(),
  ratingStars: z
    .number()
    .int()
    .nullable()
    .optional()
    .meta({ description: gap('Store stars when rated.') }),
  itemCount: z
    .number()
    .int()
    .optional()
    .meta({ description: gap('Number of items.') }),
  channel: Channel.optional().meta({ description: gap('Mapped from orders.source.') }),
  storefrontKind: StorefrontKind.optional(),
  version: z.number().int().optional(),
});
export type OrderSummary = z.infer<typeof OrderSummary>;

export const OrderLine = z.object({
  id: uuid,
  itemId: uuid.nullable(),
  variantId: uuid.nullable(),
  name: z.string(),
  variantLabel: z.string().nullable(),
  qty: z
    .union([z.string(), z.number()])
    .transform((v) => String(v))
    .meta({ description: 'Decimal quantity as text; numeric(…) on the wire, so 1.5 kg survives.' }),
  unitPriceMinor: money,
  addonsMinor: money,
  discountMinor: money,
  taxMinor: money,
  lineTotalMinor: money,
  status: z.string(),
  note: z.string().nullable(),
  addons: z.array(z.object({ name: z.string(), priceMinor: money })),
});
export const OrderDelivery = z.object({
  id: uuid,
  mode: z.enum(['geta', 'inhouse']),
  status: z.string(),
  assignedAt: isoTime.nullable(),
  pickedUpAt: isoTime.nullable(),
  deliveredAt: isoTime.nullable(),
  riderCode: z.string().nullable().optional(),
  vehicle: z.string().nullable().optional(),
  riderLat: z.number().nullable().optional(),
  riderLng: z.number().nullable().optional(),
  riderSeenAt: isoTime.nullable().optional(),
  tracked: z.boolean(),
  escalated: z.boolean().optional(),
  searchPending: z.boolean().optional(),
  rider: z
    .object({
      name: z.string(),
      ratingAvg: z
        .union([z.string(), z.number()])
        .nullable()
        .transform((value) => (value === null ? null : String(value))),
      phone: z.string().nullable(),
      vehicle: z.string().nullable(),
    })
    .nullable()
    .optional()
    .meta({ description: gap('Rider card for Geta deliveries. Phone may be a proxy number.') }),
  storeLat: z.number().nullable().optional(),
  storeLng: z.number().nullable().optional(),
  dropLat: z.number().nullable().optional(),
  dropLng: z.number().nullable().optional(),
});
export const OrderDetail = z.object({
  id: uuid,
  code: z.string(),
  outletId: uuid,
  outletName: z.string(),
  outletPhone: z.string().nullable(),
  type: z.enum(['delivery', 'pickup', 'dine_in', 'walk_in']),
  deliveryMode: z.enum(['none', 'geta', 'inhouse']),
  status: OrderStatus,
  paymentState: z.string(),
  paymentMethod: z.string().nullable(),
  deliveryAddress: z.object({ label: z.string().nullable(), area: z.string().nullable(), city: z.string().nullable() }).nullable(),
  deliveryDistanceM: z.number().int().nullable(),
  subtotalMinor: money,
  discountMinor: money,
  deliveryFeeMinor: money,
  taxMinor: money,
  taxIncludedMinor: money,
  totalMinor: money,
  note: z.string().nullable(),
  promisedAt: isoTime.nullable(),
  placedAt: isoTime,
  acceptedAt: isoTime.nullable(),
  readyAt: isoTime.nullable(),
  deliveredAt: isoTime.nullable(),
  completedAt: isoTime.nullable(),
  cancelledAt: isoTime.nullable(),
  cancelledBy: z.string().nullable(),
  cancelReason: z.string().nullable(),
  version: z.number().int(),
  handoverCode: z.string().nullable().optional(),
  lines: z.array(OrderLine),
  history: z.array(z.object({ fromStatus: z.string().nullable(), toStatus: z.string(), actorType: z.string().nullable(), at: isoTime })),
  delivery: OrderDelivery.nullable(),
  allowedActions: z
    .array(z.enum(['cancel', 'rate']))
    .optional()
    .meta({ description: gap('What the customer may do now (from the state machine).') }),
  etaAt: isoTime
    .nullable()
    .optional()
    .meta({ description: gap('Live ETA.') }),
  storefrontKind: StorefrontKind.optional(),
  outletSlug: z.string().optional(),
  outletAddress: z.string().nullable().optional(),
  pickupAddress: z.string().nullable().optional(),
  cardLast4: z
    .string()
    .nullable()
    .optional()
    .meta({ description: gap('"Paid by card ending 4242".') }),
  paymentNote: z
    .string()
    .nullable()
    .optional()
    .meta({ description: gap('Backend wording for the payment line.') }),
  rating: z.object({ storeStars: z.number().int(), riderStars: z.number().int().nullable(), storeComment: z.string().nullable() }).nullable().optional(),
  channel: Channel.optional(),
});
export type OrderDetail = z.infer<typeof OrderDetail>;

export const CancelBody = z.object({ reason: z.string().max(300).optional() });
export const RatingBody = z.object({
  storeStars: z.number().int().min(1).max(5),
  riderStars: z.number().int().min(1).max(5).optional(),
  storeComment: z.string().max(1000).optional(),
  riderComment: z.string().max(1000).optional(),
  tags: z.array(z.string().max(40)).max(10).optional(),
});
export const RiderRatingBody = z.object({ stars: z.number().int().min(1).max(5), comment: z.string().max(1000).optional() });
export const Reorder = z
  .object({
    outletId: uuid,
    lines: z.array(
      z.object({
        variantId: uuid,
        itemId: uuid,
        qty: z.string(),
        addonIds: z.array(uuid),
        note: z.string().nullable(),
        name: z.string(),
        variantLabel: z.string().nullable(),
        unitPriceMinor: money,
        addonNames: z.array(z.string()),
      }),
    ),
    dropped: z.array(z.object({ name: z.string(), reason: z.string() })),
    pricesChanged: z.boolean(),
  })
  .meta({ description: gap('Re-priced lines from a past order. Baskets are device-only, so the client fills its local basket.') });

// ---------------------------------------------------------------- realtime

export const SyncEntity = z.enum(['order', 'reservation', 'address', 'card', 'profile', 'session']);
export const SyncEventTopic = z.enum([
  'order.created',
  'order.updated',
  'reservation.created',
  'reservation.updated',
  'address.updated',
  'card.updated',
  'profile.updated',
  'session.revoked',
]);
export const SyncEvent = z.object({
  topic: SyncEventTopic,
  data: z.object({
    entity: SyncEntity,
    id: z.string(),
    version: z.number().int(),
    channel: z.enum(['web', 'ios', 'android', 'console', 'system']),
    status: z.string().optional(),
    outletId: z.string().optional(),
    sessionId: z.string().optional(),
  }),
});
export type SyncEvent = z.infer<typeof SyncEvent>;

export const OrderStatusEvent = z.object({
  topic: z.literal('order.status_changed').or(z.literal('order.placed')),
  data: z.object({
    orderId: z.string(),
    code: z.string(),
    outletId: z.string(),
    status: z.string(),
    previousStatus: z.string().nullable().optional(),
    version: z.number().int(),
    type: z.string().optional(),
    deliveryMode: z.string().optional(),
    etaAt: z.string().nullable().optional(),
  }),
});
export const RiderLocationEvent = z.object({
  topic: z.literal('rider.location'),
  // The backend's rider.location carries no timestamp (DriverService.location): `at` is optional,
  // and the receiver stamps the arrival time instead.
  data: z.object({
    lat: z.number(),
    lng: z.number(),
    at: z.string().optional(),
    version: z.number().int().optional(),
    heading: z.number().nullable().optional(),
  }),
});
export const OutletPublicEvent = z.object({
  topic: z.enum(['outlet.availability', 'stock.changed', 'offer.changed']),
  data: z.object({
    outletId: z.string(),
    version: z.number().int(),
    canOrder: z.boolean().optional(),
    unavailableReason: z.string().nullable().optional(),
    variantId: z.string().optional(),
    available: z.boolean().optional(),
  }),
});

export type Summary = z.infer<typeof Summary>;
export type Reorder = z.infer<typeof Reorder>;
export type CardSession = z.infer<typeof CardSession>;
export type Wallet = z.infer<typeof Wallet>;
export type Me = z.infer<typeof Me>;
export type OtpSent = z.infer<typeof OtpSent>;
export type OrderLine = z.infer<typeof OrderLine>;
export type OrderDelivery = z.infer<typeof OrderDelivery>;
export type Category = z.infer<typeof Category>;
export type Addon = z.infer<typeof Addon>;
export type OutletPublicEvent = z.infer<typeof OutletPublicEvent>;
export type OrderStatusEvent = z.infer<typeof OrderStatusEvent>;
export type RiderLocationEvent = z.infer<typeof RiderLocationEvent>;
