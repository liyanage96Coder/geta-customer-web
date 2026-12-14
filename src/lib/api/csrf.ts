/** Double-submit CSRF token: the proxy sets `geta_csrf`; every mutation echoes it in a header. */
export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]!) : null;
}
export function csrfHeaders(): Record<string, string> {
  const t = readCookie('geta_csrf');
  return t ? { 'x-csrf-token': t } : {};
}
