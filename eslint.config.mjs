import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

// Module boundaries (docs/nextjs/ARCHITECTURE.md):
//   app/        → thin routes; may import modules, components, config, lib
//   modules/    → feature code; may import components, config, lib, hooks (never another module's internals)
//   components/ → shared UI; must not import modules or app
//   config/     → content schemas, loader and repositories; must not import UI
//   lib/        → framework-agnostic helpers; must not import UI or config repositories' consumers
const noUi = {
  patterns: [
    { group: ['@/app/*', '@/modules/*', '@/components/*', '@/hooks/*'], message: 'config/ and lib/ must stay UI-free (module boundary).' },
  ],
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'out/**', 'node_modules/**', 'src/generated/**', '.data/**', 'next-env.d.ts', 'playwright-report/**', 'test-results/**', 'coverage/**']),
  {
    rules: {
      'import/no-cycle': ['error', { ignoreExternal: true }],
      'react/no-danger': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      // `const { omitted, ...rest } = obj` is the idiomatic way to drop a key. A leading underscore
      // marks a prop kept in the signature on purpose (e.g. photo data no longer rendered).
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true, argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      // Deliberate (docs/nextjs/ARCHITECTURE.md §6, M3_REPORT C4): images are already optimised
      // WebP with exact srcset/sizes; plain <img>/<picture> keeps the markup identical.
      '@next/next/no-img-element': 'off',
    },
  },
  { files: ['src/config/**', 'src/lib/**'], rules: { 'no-restricted-imports': ['error', noUi] } },
  {
    files: ['src/components/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['@/app/*', '@/modules/*'], message: 'Shared components must not depend on feature modules or routes.' }] }] },
  },
  // JSON-LD is the only place allowed to inject HTML (escaped JSON), added in M3.
  { files: ['src/components/seo/**'], rules: { 'react/no-danger': 'off' } },
  // M8-D1: one constant, data-free reveal script (allowed by CSP hash). No other file may inject HTML.
  { files: ['src/components/layout/RevealBeforePaint.tsx'], rules: { 'react/no-danger': 'off' } },
  // CLI scripts report to the terminal.
  { files: ['scripts/**', 'prisma/**', 'site/build/**'], rules: { 'no-console': 'off' } },
]);
