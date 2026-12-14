import { describe, expect, it } from 'vitest';
import { clockColombo, colomboDate, colomboMinutes, servedLabel, wallClock12, windowLabel, withinWindow, dayLabel, colomboDow } from '@/lib/time';

// 2026-11-25 08:00 in Colombo (UTC+5:30) = 02:30 UTC. The test process runs in UTC.
const at = (hhmm: string, day = '2026-11-25') => new Date(`${day}T${hhmm}:00+05:30`);

describe('Colombo time', () => {
  it('formats wall clocks in Asia/Colombo, not machine time', () => {
    expect(clockColombo('2026-11-25T02:30:00Z')).toMatch(/8:00\s?am/i);
    expect(colomboMinutes(at('08:00'))).toBe(480);
    expect(colomboDate(at('23:50'))).toBe('2026-11-25');
    expect(colomboDate(new Date('2026-11-25T19:00:00Z'))).toBe('2026-11-26'); // 00:30 next day in Colombo
  });
  it('wallClock12', () => {
    expect(wallClock12('06:30')).toMatch(/6:30\s?am/i);
    expect(wallClock12('15:00')).toMatch(/3:00\s?pm/i);
  });
  it('windows, including across midnight', () => {
    expect(withinWindow('06:30', '11:00', at('08:00'))).toBe(true);
    expect(withinWindow('06:30', '11:00', at('11:00'))).toBe(false);
    expect(withinWindow('22:00', '02:00', at('23:30'))).toBe(true);
    expect(withinWindow('22:00', '02:00', at('01:30'))).toBe(true);
    expect(withinWindow('22:00', '02:00', at('12:00'))).toBe(false);
  });
  it('From / Until labels', () => {
    expect(windowLabel('06:30', '11:00', false, at('05:00'))).toMatch(/^From 6:30/);
    expect(windowLabel('06:30', '11:00', false, at('13:00'))).toMatch(/^Until 11:00/);
    expect(windowLabel('06:30', '11:00', true, at('08:00'))).toBeNull();
  });
  it('served label hides all-day items', () => {
    expect(servedLabel('00:00', '23:59')).toBeNull();
    expect(servedLabel('12:00', '15:00')).toMatch(/^Served 12:00/);
  });
  it('day labels and weekday (Monday = 0)', () => {
    expect(dayLabel('2026-11-25', at('09:00'))).toBe('Today');
    expect(dayLabel('2026-11-26', at('09:00'))).toBe('Tomorrow');
    expect(colomboDow(at('09:00'))).toBe(2); // Wednesday
  });
});

describe('relative and store labels', () => {
  const at = new Date('2025-11-25T14:12:00Z'); // Tue 7:42 pm Colombo
  it('minutesUntil and ago', async () => {
    const { minutesUntil, ago } = await import('@/lib/time');
    expect(minutesUntil(null, at)).toBeNull();
    expect(minutesUntil('2025-11-25T14:42:00Z', at)).toBe(30);
    expect(minutesUntil('2025-11-25T13:00:00Z', at)).toBe(0);
    expect(ago('2025-11-25T14:11:50Z', at)).toBe('just now');
    expect(ago('2025-11-25T14:00:00Z', at)).toBe('12 min ago');
    expect(ago('2025-11-25T11:00:00Z', at)).toBe('3 h ago');
    expect(ago('2025-11-23T11:00:00Z', at)).toBe('2 d ago');
  });
  it('greets by Colombo hour', async () => {
    const { greeting } = await import('@/lib/time');
    expect(greeting(new Date('2025-11-25T20:00:00Z'))).toBe('Still up'); // 1:30 am
    expect(greeting(new Date('2025-11-25T03:00:00Z'))).toBe('Good morning');
    expect(greeting(new Date('2025-11-25T08:00:00Z'))).toBe('Good afternoon');
    expect(greeting(at)).toBe('Good evening');
    expect(greeting(new Date('2025-11-25T17:00:00Z'))).toBe('Good evening');
  });
  it("today's hours and open state", async () => {
    const { todaysHours, openStateLabel, nextDays } = await import('@/lib/time');
    expect(todaysHours([], at)).toBe('Hours not listed');
    expect(todaysHours([{ dow: 0, opensAt: '07:00', closesAt: '22:00' }], at)).toBe('Closed today');
    expect(todaysHours([{ dow: 1, opensAt: '07:00', closesAt: '22:00' }], at)).toBe('7:00 am – 10:00 pm');
    expect(todaysHours([{ dow: 1, opensAt: '00:00', closesAt: '23:59' }], at)).toBe('Open 24 hours');
    expect(openStateLabel({ canOrder: true, unavailableReason: null })).toBe('Open now');
    expect(openStateLabel({ canOrder: false, unavailableReason: 'outside_hours', opensAt: '2025-11-26T01:30:00Z' })).toBe('Closed · opens 7:00 am');
    expect(openStateLabel({ canOrder: false, unavailableReason: 'outside_hours' })).toBe('Closed');
    expect(openStateLabel({ canOrder: false, unavailableReason: 'paused' })).toBe('Not taking orders');
    expect(nextDays(3, at)).toEqual(['2025-11-25', '2025-11-26', '2025-11-27']);
  });
});
