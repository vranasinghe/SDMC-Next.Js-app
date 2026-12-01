import { expect, it } from 'vitest';
import { testDb } from './helpers.ts';

it('all app tables, including auth and migration metadata, have RLS enabled', async () => {
  const unprotected = await testDb.$queryRaw<{ name: string }[]>`
    SELECT c.relname AS name FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity
  `;
  expect(unprotected).toEqual([]);
});
