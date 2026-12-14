/** Structured JSON logs. No PII: never log phone numbers, addresses, names or tokens. */
import { env } from '@/env';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const;
type Level = keyof typeof LEVELS;
const REDACT = /(phone|address|line1|line2|name|email|token|code|authorization|cookie)/i;

function scrub(v: unknown, depth = 0): unknown {
  if (depth > 3 || v === null || typeof v !== 'object') return typeof v === 'bigint' ? v.toString() : v;
  if (Array.isArray(v)) return v.map((x) => scrub(x, depth + 1));
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, REDACT.test(k) ? '[redacted]' : scrub(x, depth + 1)]));
}

export function log(level: Level, message: string, fields: Record<string, unknown> = {}) {
  let min: Level = 'info';
  try {
    min = env().LOG_LEVEL;
  } catch {
    /* env not valid yet */
  }
  if (LEVELS[level] < LEVELS[min]) return;
  const line = JSON.stringify({ severity: level.toUpperCase(), message, time: new Date().toISOString(), ...(scrub(fields) as object) });
  (level === 'error' ? console.error : console.log)(line);
}
