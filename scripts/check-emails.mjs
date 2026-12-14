// pnpm emails:check: the templates pass every rule and emails/dist is what emails:export writes now.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmp = mkdtempSync(join(tmpdir(), 'geta-emails-'));
try {
  execFileSync('pnpm', ['exec', 'tsx', 'scripts/export-emails.tsx', '--out', tmp], { stdio: 'inherit' });
  const stale = [];
  for (const dir of ['emails/dist', 'notifications']) {
    const fresh = readdirSync(join(tmp, dir)).sort();
    const have = existsSync(dir) ? readdirSync(dir).sort() : [];
    for (const f of fresh) if (!have.includes(f) || readFileSync(join(dir, f), 'utf8') !== readFileSync(join(tmp, dir, f), 'utf8')) stale.push(`${dir}/${f}`);
    for (const f of have) if (!fresh.includes(f)) stale.push(`${dir}/${f} (not in emails/registry.tsx)`);
  }
  if (stale.length) {
    console.error('Out of date; run pnpm emails:export:\n  ' + stale.join('\n  '));
    process.exit(1);
  }
  console.log('emails:check ok');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
