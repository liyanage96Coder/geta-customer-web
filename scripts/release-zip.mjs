#!/usr/bin/env node
/**
 * pnpm release:zip — the deliverable (§17).
 *  1. Runs the full CI suite (`pnpm format:check` + `pnpm test:all`) and stops on any failure.
 *  2. Writes release/geta-customer-web-<version>.zip: source, lockfile, openapi + generated client,
 *     mock-server, Docker and compose files, infra, workflows, emails (+ dist), notifications, docs.
 *     Excludes node_modules, build output, reports, .git, .env* (except .env.example) and anything key-like,
 *     and refuses to package a file whose content looks like a private key or credential.
 *  3. Writes <zip>.sha256 next to it.
 *  4. Verifies the zip in a clean temp directory: pnpm install --frozen-lockfile, pnpm build, the
 *     Playwright smoke suite against the mock server, and `docker build` when Docker is available.
 *     The result is printed and saved to release/<zip>.verify.txt.
 *
 * Env: DOCKER_BUILD_ARGS (extra args for docker build, e.g. a registry mirror), PW_CHROMIUM (as in tests).
 * Flags: --skip-ci (packaging dev only; the deliverable must not use it), --skip-docker.
 */
import { ZipArchive } from 'archiver';
import { execSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';

const root = process.cwd();
const args = new Set(process.argv.slice(2));
const { name, version } = JSON.parse(readFileSync('package.json', 'utf8'));
const zipName = `${name}-${version}.zip`;
const outDir = join(root, 'release');
const zipPath = join(outDir, zipName);
const report = [];
const say = (line) => {
  console.log(line);
  report.push(line);
};

function run(cmd, opts = {}) {
  say(`\n$ ${cmd}${opts.cwd && opts.cwd !== root ? `   (in ${opts.cwd})` : ''}`);
  const r = spawnSync(cmd, { shell: true, stdio: 'inherit', ...opts, env: { ...process.env, ...opts.env } });
  if (r.status !== 0) {
    say(`FAILED (exit ${r.status}): ${cmd}`);
    finish(false);
  }
}

function finish(ok) {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, `${zipName}.verify.txt`), report.join('\n') + '\n');
  console.log(ok ? '\nRelease verified.' : '\nRelease NOT verified.');
  process.exit(ok ? 0 : 1);
}

// ---------------------------------------------------------------- 1. CI
say(`Release ${zipName}`);
if (args.has('--skip-ci')) say('CI suite skipped (--skip-ci): not a deliverable build.');
else {
  run('pnpm format:check');
  run('pnpm test:all');
  say('CI suite: passed');
}

// ---------------------------------------------------------------- 2. collect + zip
const EXCLUDE_DIRS = new Set([
  'node_modules',
  '.next',
  'release',
  'coverage',
  'playwright-report',
  'test-results',
  '.lighthouseci',
  '.git',
  '.turbo',
  '.vercel',
]);
const KEYLIKE = [
  /\.pem$/i,
  /\.key$/i,
  /\.p12$/i,
  /\.pfx$/i,
  /\.jks$/i,
  /^id_(rsa|ed25519|ecdsa)/i,
  /credentials.*\.json$/i,
  /service[-_]?account.*\.json$/i,
  /\.keystore$/i,
];
const SECRET_CONTENT = [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, /"type":\s*"service_account"/, /AIza[0-9A-Za-z_-]{35}/, /sk_live_[0-9A-Za-z]{16,}/];

const files = [];
(function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const abs = join(dir, entry.name);
    const rel = relative(root, abs).split(sep).join('/');
    if (entry.isDirectory()) {
      if (!EXCLUDE_DIRS.has(entry.name)) walk(abs);
      continue;
    }
    if (!entry.isFile()) continue;
    if (entry.name.startsWith('.env') && entry.name !== '.env.example') continue;
    if (entry.name === 'tsconfig.tsbuildinfo' || entry.name === '.DS_Store') continue;
    if (KEYLIKE.some((re) => re.test(entry.name))) {
      say(`excluded key-like file: ${rel}`);
      continue;
    }
    files.push(rel);
  }
})(root);

const offenders = files.filter((f) => statSync(f).size < 2_000_000 && SECRET_CONTENT.some((re) => re.test(readFileSync(f, 'utf8'))));
if (offenders.length) {
  say(`Refusing to package files that look like credentials:\n  ${offenders.join('\n  ')}`);
  finish(false);
}
for (const must of [
  'pnpm-lock.yaml',
  'openapi/geta.json',
  'src/lib/api/schema.d.ts',
  'Dockerfile',
  'docker-compose.yml',
  '.dockerignore',
  '.env.example',
  'infra/cloudrun.yaml',
  '.github/workflows/ci.yml',
  '.github/workflows/deploy.yml',
  'emails/dist/manifest.json',
  'DEPLOY.md',
  'README.md',
  'DECISIONS.md',
  'CHANGELOG.md',
  'docs/DESIGN.md',
  'docs/LOCAL_TESTING.md',
  'docs/CLIENT_CONTRACT.md',
  'docs/RUNBOOK.md',
]) {
  if (!files.includes(must)) {
    say(`Missing required file: ${must}`);
    finish(false);
  }
}
if (!files.some((f) => f.startsWith('mock-server/')) || !files.some((f) => f.startsWith('notifications/'))) {
  say('Missing mock-server/ or notifications/');
  finish(false);
}

mkdirSync(outDir, { recursive: true });
rmSync(zipPath, { force: true });
await new Promise((resolve, reject) => {
  const out = createWriteStream(zipPath);
  const zip = new ZipArchive({ zlib: { level: 9 } });
  out.on('close', resolve);
  zip.on('error', reject);
  zip.pipe(out);
  // A fixed date keeps the archive reproducible for the same tree.
  for (const f of files.sort()) zip.file(f, { name: `${name}/${f}`, date: new Date('2026-01-01T00:00:00Z'), mode: statSync(f).mode });
  void zip.finalize();
});

// ---------------------------------------------------------------- 3. sha256
const sha = await new Promise((resolve, reject) => {
  const h = createHash('sha256');
  createReadStream(zipPath)
    .on('data', (d) => h.update(d))
    .on('end', () => resolve(h.digest('hex')))
    .on('error', reject);
});
writeFileSync(`${zipPath}.sha256`, `${sha}  ${zipName}\n`);
const size = statSync(zipPath).size;
say(`\nWrote ${relative(root, zipPath)} (${files.length} files, ${(size / 1024 / 1024).toFixed(2)} MB)`);
say(`SHA-256 ${sha}`);

// ---------------------------------------------------------------- 4. verify in a clean directory
const tmp = mkdtempSync(join(tmpdir(), 'geta-release-'));
say(`\nVerifying in ${tmp}`);
const unzipped = spawnSync('unzip', ['-q', zipPath, '-d', tmp], { stdio: 'inherit' });
if (unzipped.status !== 0) {
  say('unzip failed');
  finish(false);
}
const dir = join(tmp, name);
const leaked = ['node_modules', '.next', '.git', '.env', '.env.local'].filter((p) => existsSync(join(dir, p)));
if (leaked.length) {
  say(`Zip contains excluded paths: ${leaked.join(', ')}`);
  finish(false);
}
run('pnpm install --frozen-lockfile', { cwd: dir });
run('pnpm build', { cwd: dir });
// Playwright starts the mock server (pnpm mock:server) and the built app itself (playwright.config.ts),
// on ports of their own so nothing already running is reused.
run('pnpm test:e2e:smoke', { cwd: dir, env: { E2E_PORT: '3310', E2E_MOCK_PORT: '8390' } });
say('Smoke suite in the clean copy: passed');

let docker = 'skipped (--skip-docker)';
if (!args.has('--skip-docker')) {
  const has = spawnSync('docker', ['info'], { stdio: 'ignore' }).status === 0;
  if (!has) docker = 'skipped (Docker not available)';
  else {
    run(`docker build --target runner -t ${name}:${version}-verify ${process.env.DOCKER_BUILD_ARGS ?? ''} .`, { cwd: dir });
    const user = execSync(`docker inspect -f '{{.Config.User}}' ${name}:${version}-verify`).toString().trim();
    docker = `built ${name}:${version}-verify (runs as uid ${user})`;
  }
}
say(`Docker: ${docker}`);
rmSync(tmp, { recursive: true, force: true });
say(`\nZIP     ${zipPath}\nSIZE    ${size} bytes\nSHA-256 ${sha}`);
finish(true);
