import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const alias = { '@': fileURLToPath(new URL('./src', import.meta.url)), 'server-only': fileURLToPath(new URL('./tests/server-only-stub.ts', import.meta.url)) };

export default defineConfig({
  resolve: { alias },
  test: {
    env: { TZ: 'UTC' }, // proves Colombo formatting doesn't depend on the machine's zone
    coverage: {
      provider: 'v8',
      // Product logic that runs in Node. React hooks, the STOMP transport and next/headers glue run only in a
      // browser or a request, so Playwright covers them (tests/e2e); the mock server is a test double.
      include: ['src/lib/**', 'src/contract/**', 'src/server/**'],
      exclude: [
        'src/lib/api/schema.d.ts',
        '**/*.tsx',
        'src/lib/hooks.ts',
        'src/lib/quote.ts',
        'src/lib/use-client.ts',
        'src/lib/auth-store.ts',
        'src/lib/auth-actions.ts',
        'src/lib/realtime/socket.ts',
        'src/lib/focus-return.ts',
        'src/server/discovery.ts',
      ],
      reporter: ['text-summary', 'lcov'],
      thresholds: { lines: 90, functions: 85, statements: 90, branches: 80 },
    },
    projects: [
      { resolve: { alias }, test: { name: 'unit', include: ['tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx'], environment: 'node' } },
      { resolve: { alias }, test: { name: 'contract', include: ['tests/contract/**/*.test.ts'], environment: 'node' } },
    ],
  },
});
