#!/usr/bin/env node
/** Fails when openapi/geta.json, src/lib/api/schema.d.ts or docs/CLIENT_CONTRACT.md is out of date with src/contract. */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const files = ['openapi/geta.json', 'src/lib/api/schema.d.ts', 'docs/CLIENT_CONTRACT.md'];
const before = files.map((f) => readFileSync(f, 'utf8'));
execSync('pnpm -s api:gen && pnpm -s docs:contract', { stdio: 'inherit' });
const stale = files.filter((f, i) => readFileSync(f, 'utf8') !== before[i]);
if (stale.length) {
  console.error(`Generated files were out of date and have been regenerated: ${stale.join(', ')}. Commit them.`);
  process.exit(1);
}
console.log('Generated API files are up to date.');
