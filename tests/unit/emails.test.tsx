import { describe, expect, it } from 'vitest';
import { buildAll, gsmLength, preview, problems, type Built } from '../../emails/lib/build';
import { fill, placeholdersOf } from '../../emails/lib/mustache';
import { TEMPLATES } from '../../emails/registry';

const built: Built[] = await buildAll();

describe('mustache subset', () => {
  it('fills values, lists, conditions and inverted sections', () => {
    const t = 'Hi {{name}}.{{#lines}} [{{qty}}×{{item}}]{{/lines}}{{#paid}} paid{{/paid}}{{^paid}} unpaid{{/paid}}';
    expect(
      fill(t, {
        name: 'Nimali',
        lines: [
          { qty: 2, item: 'Lamprais' },
          { qty: 1, item: 'Milo' },
        ],
        paid: false,
      }),
    ).toBe('Hi Nimali. [2×Lamprais] [1×Milo] unpaid');
    expect(placeholdersOf(t)).toEqual(['item', 'lines', 'name', 'paid', 'qty']);
  });
  it('escapes values in HTML only', () => {
    expect(fill('{{x}}', { x: '<b>' }, { html: true })).toBe('&lt;b&gt;');
    expect(fill('{{x}}', { x: '<b>' })).toBe('<b>');
  });
  it('rejects unclosed sections', () => {
    expect(() => fill('{{#a}}x', { a: true })).toThrow(/Unclosed/);
  });
});

describe('customer templates (§13)', () => {
  it('covers every key in the brief, on the right channels', () => {
    const got = built.map((b) => `${b.key}:${b.channel}`).sort();
    expect(got).toEqual(
      [
        'customer.otp:sms',
        'customer.welcome:email',
        'customer.phone_changed:sms',
        'customer.phone_changed:email',
        'customer.new_device_signin:email',
        'customer.new_device_signin:push',
        'order.receipt:email',
        'order.accepted:push',
        'order.accepted:sms',
        'order.out_for_delivery:push',
        'order.ready_for_pickup:push',
        'order.ready_for_pickup:sms',
        'order.delivered:push',
        'order.delivered:email',
        'order.rejected_by_store:push',
        'order.rejected_by_store:email',
        'order.cancelled:push',
        'order.cancelled:email',
        'order.refunded:email',
        'reservation.confirmed:email',
        'reservation.confirmed:sms',
        'reservation.reminder:push',
        'reservation.reminder:sms',
        'reservation.cancelled:email',
        'reservation.cancelled:sms',
        'payment.failed:push',
        'payment.failed:email',
      ].sort(),
    );
    expect(TEMPLATES).toHaveLength(16);
  });

  it.each(built.map((b) => [`${b.key} ${b.channel}`, b] as const))('%s passes every rule', (_, b) => {
    expect(problems(b)).toEqual([]);
  });

  it('catches the things the rules are for', () => {
    const fake = (body: string, channel: Built['channel'] = 'sms'): Built => ({
      key: 'x',
      channel,
      version: 1,
      description: '',
      body,
      placeholders: placeholdersOf(body),
      samples: { default: {} },
    });
    expect(problems(fake('Add a tip for your rider'))).toContain('x (sms): mentions tips');
    expect(problems(fake('Service fee Rs 50'))[0]).toMatch(/service fee/);
    expect(problems(fake('Card 4242424242424242'))[0]).toMatch(/card number/);
    expect(problems(fake('Pay at https://pay.example/x?token=abc'))[0]).toMatch(/signed/);
    expect(problems(fake('At {{deliveredAt}}'))[0]).toMatch(/naming the zone|no sample/);
    expect(problems(fake('x'.repeat(161))).some((p) => p.includes('limit 160'))).toBe(true);
    expect(problems(fake('Smart “quotes”')).some((p) => p.includes('GSM-7'))).toBe(true);
  });

  it('keeps SMS to one segment with the sample data', () => {
    for (const b of built.filter((x) => x.channel === 'sms'))
      for (const s of Object.keys(b.samples)) expect(gsmLength(preview(b, s).body), `${b.key} ${s}`).toBeLessThanOrEqual(160);
  });

  it('never prints a tip or a service fee other than None, and calls a paid advance non-refundable', () => {
    const receipt = preview(
      built.find((b) => b.key === 'order.receipt' && b.channel === 'email')!,
      'default',
    );
    expect(receipt.text).toMatch(/Service fee\s+None/);
    expect(receipt.text).toContain('Rs 4,230');
    const booking = preview(
      built.find((b) => b.key === 'reservation.confirmed' && b.channel === 'email')!,
      'default',
    );
    expect(booking.text).toMatch(/non-refundable/);
    expect(
      preview(
        built.find((b) => b.key === 'reservation.confirmed' && b.channel === 'email')!,
        'noAdvance',
      ).text,
    ).not.toMatch(/non-refundable/);
  });

  it('in-house delivery never promises live tracking', () => {
    const push = built.find((b) => b.key === 'order.out_for_delivery')!;
    expect(preview(push, 'inHouse').body).toBe('Keells Thimbirigasyaya is on the way with your order.');
    expect(preview(push, 'default').body).toMatch(/Kasun from Geta Delivery/);
  });
});

describe('snapshots', () => {
  for (const b of built)
    for (const s of Object.keys(b.samples))
      it(`${b.key} ${b.channel} (${s})`, async () => {
        const p = preview(b, s);
        if (b.channel === 'email') {
          await expect(p.body).toMatchFileSnapshot(`./__snapshots__/emails/${b.key}.${s}.html`);
          expect(`Subject: ${p.subject}\n\n${p.text}`).toMatchSnapshot();
        } else expect(b.channel === 'push' ? `${p.subject}\n${p.body}` : p.body).toMatchSnapshot();
      });
});
