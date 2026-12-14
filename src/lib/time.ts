/**
 * Time rendering. Everything is shown in Asia/Colombo, whatever the device's zone.
 * The API sends UTC timestamps and Colombo wall-clock times (HH:MM[:SS]).
 */
export const TZ = 'Asia/Colombo';

const parts = (d: Date) => {
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return { y: get('year'), m: get('month'), d: get('day'), h: Number(get('hour')), min: Number(get('minute')), wd: get('weekday') };
};

/** "07:00" or "07:00:00" → "7:00 am" */
export function wallClock12(hhmm: string): string {
  const [hs = '0', ms = '00'] = hhmm.split(':');
  let h = Number(hs);
  const ap = h < 12 ? 'am' : 'pm';
  h = h % 12 || 12;
  return `${h}:${ms.padStart(2, '0')} ${ap}`;
}

/** UTC ISO → "7:42 pm" in Colombo */
export function clockColombo(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const { h, min } = parts(d);
  return wallClock12(`${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
}

/** The Colombo calendar date (YYYY-MM-DD) of an instant. */
export function colomboDate(at: Date = new Date()): string {
  const { y, m, d } = parts(at);
  return `${y}-${m}-${d}`;
}

/** Colombo minutes since midnight. */
export function colomboMinutes(at: Date = new Date()): number {
  const { h, min } = parts(at);
  return h * 60 + min;
}

const toMin = (s: string) => {
  const [h = '0', m = '0'] = s.split(':');
  return Number(h) * 60 + Number(m);
};

/** Is `now` inside a Colombo window [from, until)? Windows whose end is before their start cross midnight. */
export function withinWindow(from: string, until: string, at: Date = new Date()): boolean {
  const n = colomboMinutes(at);
  const a = toMin(from);
  const b = toMin(until);
  if (a === b) return true;
  return a < b ? n >= a && n < b : n >= a || n < b;
}

/** Label for an item outside its window: "From 6:30 am" before it starts today, else "Until 11:00 am". */
export function windowLabel(from: string | null, until: string | null, availableNow: boolean, at: Date = new Date()): string | null {
  if (availableNow || !from || !until) return null;
  const n = colomboMinutes(at);
  const a = toMin(from);
  const b = toMin(until);
  if (a < b) return n < a ? `From ${wallClock12(from)}` : `Until ${wallClock12(until)}`;
  return `From ${wallClock12(from)}`;
}

/** "Served 6:30 am – 11:00 am" when the item is windowed (all-day items return null). */
export function servedLabel(from: string | null, until: string | null): string | null {
  if (!from || !until) return null;
  if (toMin(from) === 0 && toMin(until) >= 23 * 60 + 59) return null;
  return `Served ${wallClock12(from)} – ${wallClock12(until)}`;
}

/** "Today", "Tomorrow", "Fri 28 Nov" for a Colombo YYYY-MM-DD. */
export function dayLabel(ymd: string, at: Date = new Date()): string {
  const today = colomboDate(at);
  const tomorrow = colomboDate(new Date(at.getTime() + 86_400_000));
  if (ymd === today) return 'Today';
  if (ymd === tomorrow) return 'Tomorrow';
  const d = new Date(ymd + 'T12:00:00+05:30');
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }).format(d).replace(',', '');
}

/** The next N Colombo dates starting today. */
export function nextDays(n: number, at: Date = new Date()): string[] {
  return Array.from({ length: n }, (_, i) => colomboDate(new Date(at.getTime() + i * 86_400_000)));
}

/** Minutes from now until an ISO instant (never negative). */
export function minutesUntil(iso: string | null | undefined, at: Date = new Date()): number | null {
  if (!iso) return null;
  return Math.max(0, Math.round((new Date(iso).getTime() - at.getTime()) / 60_000));
}

/** "just now", "12 min ago", "3 h ago", "2 d ago" */
export function ago(iso: string, at: Date = new Date()): string {
  const m = Math.floor((at.getTime() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.floor(m / 60)} h ago`;
  return `${Math.floor(m / 1440)} d ago`;
}

/** Greeting by Colombo hour. */
export function greeting(at: Date = new Date()): string {
  const h = Math.floor(colomboMinutes(at) / 60);
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 16) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good evening';
}

/** Colombo weekday, 0 = Monday (matches the backend's outlet_hours.dow). */
export function colomboDow(at: Date = new Date()): number {
  const wd = parts(at).wd;
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(wd);
}

/** Today's hours line for an outlet: "7:00 am – 10:00 pm" or "Open 24 hours" or "Closed today". */
export function todaysHours(hours: { dow: number; opensAt: string; closesAt: string }[], at: Date = new Date()): string {
  const dow = colomboDow(at);
  const today = hours.filter((h) => h.dow === dow);
  if (!today.length) return hours.length ? 'Closed today' : 'Hours not listed';
  return today
    .map((h) => (toMin(h.opensAt) === 0 && toMin(h.closesAt) >= 23 * 60 + 59 ? 'Open 24 hours' : `${wallClock12(h.opensAt)} – ${wallClock12(h.closesAt)}`))
    .join(', ');
}

/** Status line for a store: Open now / Closed · opens 7:00 am / Not taking orders. */
export function openStateLabel(o: { canOrder: boolean; unavailableReason: string | null; opensAt?: string | null | undefined }): string {
  if (o.canOrder) return 'Open now';
  if (o.unavailableReason === 'outside_hours') return o.opensAt ? `Closed · opens ${clockColombo(o.opensAt)}` : 'Closed';
  return 'Not taking orders';
}
