#!/usr/bin/env node
/** Next's standalone output leaves out public/, .next/static and notifications/; copy them in so `pnpm start` serves everything. */
import { cpSync, existsSync } from 'node:fs';

if (!existsSync('.next/standalone')) process.exit(0);
cpSync('public', '.next/standalone/public', { recursive: true });
cpSync('.next/static', '.next/standalone/.next/static', { recursive: true });
// The demo-only /dev/emails preview reads the SMS and push bodies from here.
cpSync('notifications', '.next/standalone/notifications', { recursive: true });
