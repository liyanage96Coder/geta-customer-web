/** Runs once per server start: validates env (fails fast) and, in mock mode, starts MSW. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { env } = await import('./env');
  env();
}
