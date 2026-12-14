#!/usr/bin/env node
/** pnpm lhci: Lighthouse budget (lighthouserc.json) against the built app in mock mode on :3400. Run after `pnpm build`. */
import { spawnSync } from 'node:child_process';

const env = {
  ...process.env,
  PORT: '3400',
  HOSTNAME: '127.0.0.1',
  NODE_ENV: 'production',
  NEXT_PUBLIC_API_MODE: 'mock',
  ALLOW_DEMO: 'true',
  APP_URL: 'http://localhost:3400',
  NEXT_PUBLIC_SITE_URL: 'http://localhost:3400',
  // Reuse the Chromium the e2e tests use, if one was given.
  ...(process.env.CHROME_PATH || !process.env.PW_CHROMIUM ? {} : { CHROME_PATH: process.env.PW_CHROMIUM }),
};
const r = spawnSync('pnpm', ['exec', 'lhci', 'autorun'], { stdio: 'inherit', env });
process.exit(r.status ?? 1);
