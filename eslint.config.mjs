import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    'node_modules/**',
    'release/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'docs/prototype/**',
    'src/lib/api/schema.d.ts',
    'emails/dist/**',
    'next-env.d.ts',
    'public/**',
  ]),
  {
    rules: {
      'jsx-a11y/no-autofocus': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', destructuredArrayIgnorePattern: '^_' }],
      // Money is bigint; arithmetic on it belongs to the API (see DECISIONS.md). Flag Number() on *Minor values.
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.name='Number'] > MemberExpression[property.name=/Minor$/]",
          message: 'Do not convert money to Number. Format the bigint with formatLKR.',
        },
        { selector: 'Identifier[name=/^tip(s|Minor|Amount)?$/i]', message: 'Geta has no tips.' },
      ],
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['mock-server/**', 'scripts/**', 'tests/**', 'src/instrumentation.ts', 'src/server/log.ts'],
    rules: { 'no-console': 'off', '@typescript-eslint/no-explicit-any': 'off' },
  },
]);
