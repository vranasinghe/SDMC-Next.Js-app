// The TEST database (TEST_DATABASE_URL) used by `npm run test:db`, the e2e suite and the visual
// tools. It is emptied and re-seeded freely, so anything whose name does not end in "_test" is
// refused. Plain Node imports only: also run by tests/e2e/prepare-db.ts outside Vitest.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function testDatabaseUrl(): string {
  if (fs.existsSync('.env')) process.loadEnvFile('.env');
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL is not set. Run `npm run db:local -- init` or point it at an empty PostgreSQL database whose name ends in _test.');
  const name = new URL(url).pathname.replace(/^\//, '');
  if (!name.endsWith('_test')) throw new Error(`Refusing to use database "${name}" for tests: the name must end in _test.`);
  if (url === process.env.DATABASE_URL) throw new Error('TEST_DATABASE_URL must differ from DATABASE_URL.');
  return url;
}

/** Applies the committed migrations (prisma migrate deploy) to the test database. */
export function migrateTestDatabase(url = testDatabaseUrl()): void {
  const cli = path.join('node_modules', 'prisma', 'build', 'index.js');
  // Override both URLs so a Supabase DIRECT_URL can never redirect test migrations to the app DB.
  execFileSync(process.execPath, [cli, 'migrate', 'deploy'], { env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url }, stdio: ['ignore', 'ignore', 'inherit'] });
}

interface RawDb {
  $queryRawUnsafe<T>(sql: string): Promise<T>;
  $executeRawUnsafe(sql: string): Promise<number>;
}

/** Empties every table (TRUNCATE does not fire the append-only row triggers). */
export async function resetDatabase(database: RawDb): Promise<void> {
  const rows = await database.$queryRawUnsafe<{ tablename: string }[]>("SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'");
  if (rows.length) await database.$executeRawUnsafe(`TRUNCATE TABLE ${rows.map((r) => `"${r.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`);
}
