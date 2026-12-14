import type { KeyboardEvent } from 'react';

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Arrow keys, Home and End move between the radios of a button-based radiogroup and select
 * the one they land on, skipping disabled ones (WAI-ARIA radio group pattern). Native
 * <input type="radio"> groups get this from the browser.
 */
export function radioArrows(e: KeyboardEvent<HTMLElement>) {
  if (!(e.key in STEP) && e.key !== 'Home' && e.key !== 'End') return;
  const radios = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not([disabled])')];
  const i = radios.indexOf(e.target as HTMLElement);
  if (i < 0 || !radios.length) return;
  e.preventDefault();
  const n = radios.length;
  const j = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + STEP[e.key]! + n) % n;
  const next = radios[j]!;
  next.focus();
  next.click();
}
