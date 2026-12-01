import { randomUUID } from 'node:crypto';
import { afterAll } from 'vitest';
import { loadConfig } from '../../src/config/load.ts';
import type { Actor } from '../../src/server/audit/activity.ts';
import { createDb } from '../../src/server/db/client.ts';
import { importConfig } from '../../src/server/seed/import-config.ts';
import { resetDatabase, testDatabaseUrl } from '../helpers/test-database.ts';

export const testDb = createDb(testDatabaseUrl());
afterAll(async () => { await testDb.$disconnect(); });

/** Empties every table before a test. */
export const resetDb = () => resetDatabase(testDb);

/** A real admin_user row to act as (revisions and activity reference it). */
export async function makeActor(name = 'Test Owner'): Promise<Actor> {
  const u = await testDb.adminUser.create({ data: { id: randomUUID(), name, email: `${name.toLowerCase().replace(/\W+/g, '.')}@example.test`, emailVerified: true } });
  return { id: u.id, name: u.name };
}

export async function seed() {
  return importConfig(testDb, loadConfig().config);
}

export const bySlug = (slug: string) => testDb.service.findUniqueOrThrow({ where: { slug } });
