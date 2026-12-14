/**
 * Tracks the last focused (or pressed) control outside any dialog, so a sheet can hand focus back
 * to whatever opened it. Installed on import by the always-loaded overlay host, because sheets
 * themselves load lazily and would miss the focus that happened before they existed.
 */
let last: HTMLElement | null = null;
let installed = false;

export function installFocusTracking() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  const note = (e: Event) => {
    const t = e.target instanceof HTMLElement ? e.target.closest<HTMLElement>('button, a[href], input, select, textarea, [tabindex]') : null;
    if (t && !t.closest('[role="dialog"]')) last = t;
  };
  document.addEventListener('focusin', note, true);
  document.addEventListener('pointerdown', note, true);
}

export const lastFocusedOutsideDialogs = () => last;
