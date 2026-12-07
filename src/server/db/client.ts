import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import { poolOptions } from './pool.ts';

// One Prisma client per process (reused across hot reloads in development). Server-only: the
// connection string comes from DATABASE_URL and never reaches the browser.
// Relative imports with .ts extensions: these modules also run under plain Node (seed, CLI).

export type Db = PrismaClient;
export type Tx = Prisma.TransactionClient;

const globalForDb = globalThis as unknown as { sdmcDb?: PrismaClient };

export function createDb(url = process.env.DATABASE_URL): PrismaClient {
  if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env (see docs/admin/08_DEPLOYMENT_GUIDE.md).');
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url, ...poolOptions() }) });
}

/** Lazily created so that importing a module never opens a connection by itself. */
export function db(): PrismaClient {
  globalForDb.sdmcDb ??= createDb();
  return globalForDb.sdmcDb;
}
