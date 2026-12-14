/**
 * Turns the registry into the exact strings the backend stores: raw templates with
 * {{placeholders}}, plus the checks every template must pass (§13).
 */
import { plainTextSelectors, render } from '@react-email/components';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { channelsOf, textPath, TEMPLATES, type Channel, type TemplateDef } from '../registry';
import { fill, placeholdersOf, type Ctx } from './mustache';

export type Built = {
  key: string;
  channel: Channel;
  version: number;
  description: string;
  /** email subject or push title */
  subject?: string;
  /** html (email) or plain body (sms/push) */
  body: string;
  /** plain-text alternative (email only) */
  text?: string;
  placeholders: string[];
  samples: Record<string, Ctx>;
};

export async function buildTemplate(t: TemplateDef, channel: Channel, root = process.cwd()): Promise<Built> {
  const common = { key: t.key, channel, version: t.version, description: t.description, samples: t.samples };
  if (channel === 'email') {
    const E = t.email!.component;
    const body = await render(<E />);
    const text = await render(<E />, {
      plainText: true,
      // Keep headings in their own case: html-to-text upper-cases them by default, which would also upper-case {{placeholders}}.
      htmlToTextOptions: {
        selectors: [
          ...plainTextSelectors,
          ...['h1', 'h2', 'h3'].map((selector) => ({ selector, options: { uppercase: false } })),
          { selector: 'table.kv', format: 'dataTable', options: { uppercaseHeaderCells: false, colSpacing: 2, maxColumnWidth: 60 } },
        ],
      },
    });
    const subject = t.email!.subject;
    return { ...common, subject, body, text, placeholders: placeholdersOf(subject + body + text) };
  }
  const raw = readFileSync(join(root, textPath(t.key, channel)), 'utf8').replace(/\s+$/, '');
  if (channel === 'push') {
    const [title = '', ...rest] = raw.split('\n');
    const body = rest.join('\n').trim();
    return { ...common, subject: title, body, placeholders: placeholdersOf(raw) };
  }
  return { ...common, body: raw, placeholders: placeholdersOf(raw) };
}

export async function buildAll(root = process.cwd()): Promise<Built[]> {
  const out: Built[] = [];
  for (const t of TEMPLATES) for (const c of channelsOf(t)) out.push(await buildTemplate(t, c, root));
  return out;
}

/** A template filled with one of its samples, as a customer would receive it. */
export function preview(b: Built, sample: string) {
  const data = b.samples[sample]!;
  return {
    subject: b.subject ? fill(b.subject, data) : undefined,
    body: fill(b.body, data, { html: b.channel === 'email' }),
    text: b.text ? fill(b.text, data) : undefined,
  };
}

// GSM 03.38 basic set plus the extension table. Anything else forces UCS-2 (70 chars per SMS).
const GSM = new Set(
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà^{}\\[~]|€',
);
const GSM_EXT = new Set('^{}\\[~]|€');
export const gsmLength = (s: string) => [...s].reduce((n, ch) => n + (GSM_EXT.has(ch) ? 2 : 1), 0);
export const nonGsm = (s: string) => [...new Set([...s].filter((ch) => !GSM.has(ch)))];

export const LIMITS = { sms: 160, pushTitle: 50, pushBody: 180 } as const;

const keysOf = (c: Ctx, into = new Set<string>()) => {
  for (const [k, val] of Object.entries(c)) {
    into.add(k);
    if (Array.isArray(val)) val.forEach((item) => keysOf(item, into));
  }
  return into;
};

/** Every rule a template must meet. Returns human-readable problems; empty means it passes. */
export function problems(b: Built): string[] {
  const out: string[] = [];
  const id = `${b.key} (${b.channel})`;
  const raw = [b.subject ?? '', b.body, b.text ?? ''].join('\n');
  const textual = b.channel === 'email' ? (b.text ?? '') : raw;

  if (/\btip(s|ping)?\b|gratuit/i.test(textual)) out.push(`${id}: mentions tips`);
  for (const m of textual.matchAll(/service fee/gi)) {
    const before = textual.slice(Math.max(0, m.index - 3), m.index).toLowerCase();
    const after = textual.slice(m.index + m[0].length, m.index + m[0].length + 6);
    if (before !== 'no ' && !/^\s*[·:]?\s*None/.test(after)) out.push(`${id}: a service fee other than "None"`);
  }
  if (/\d{12,19}/.test(raw)) out.push(`${id}: a long digit run that could be a card number`);
  if (/\b(cvv|cvc)\b/i.test(raw)) out.push(`${id}: asks about card security codes`);
  if (/(signature|token|sig|X-Goog-[A-Za-z-]+)=/i.test(raw)) out.push(`${id}: a signed or tokenised URL`);
  for (const m of b.body.matchAll(/href="([^"]*)"/g)) if (!m[1]!.startsWith('{{appUrl}}')) out.push(`${id}: link outside the app: ${m[1]}`);
  for (const m of raw.matchAll(/\b(?:\w*At|time)\}\}/g))
    if (!/Sri Lanka time|SLST/.test(raw)) {
      out.push(`${id}: shows a time (${m[0]}) without naming the zone`);
      break;
    }

  const have = new Set<string>();
  Object.values(b.samples).forEach((s) => keysOf(s, have));
  const missing = b.placeholders.filter((p) => !have.has(p));
  if (missing.length) out.push(`${id}: no sample sets ${missing.join(', ')}`);
  for (const name of Object.keys(b.samples)) {
    const p = preview(b, name);
    if (/\{\{|\}\}/.test(p.body + (p.subject ?? '') + (p.text ?? ''))) out.push(`${id}: sample "${name}" leaves a placeholder unfilled`);
    if (b.channel === 'sms') {
      const bad = nonGsm(p.body);
      if (bad.length) out.push(`${id}: characters outside GSM-7: ${bad.join(' ')}`);
      if (gsmLength(p.body) > LIMITS.sms) out.push(`${id}: sample "${name}" is ${gsmLength(p.body)} characters (limit ${LIMITS.sms})`);
    }
    if (b.channel === 'push') {
      if ((p.subject ?? '').length > LIMITS.pushTitle) out.push(`${id}: push title "${name}" is ${p.subject!.length} characters (limit ${LIMITS.pushTitle})`);
      if (p.body.length > LIMITS.pushBody) out.push(`${id}: push body "${name}" is ${p.body.length} characters (limit ${LIMITS.pushBody})`);
    }
  }
  return out;
}

/** Output paths under emails/dist (email) or notifications/ (sms, push). */
export const distFiles = (b: Built) =>
  b.channel === 'email' ? { body: `emails/dist/${b.key}.en.html`, text: `emails/dist/${b.key}.en.txt` } : { body: textPath(b.key, b.channel) };
