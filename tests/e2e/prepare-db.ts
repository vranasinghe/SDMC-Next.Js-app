// node tests/e2e/prepare-db.ts — migrates, empties and seeds the TEST database (TEST_DATABASE_URL)
// with today's website content, for the e2e suite (tests/e2e/global-setup.ts) and the visual
// tools (scripts/regression.ts). Never touches DATABASE_URL.
// It also provisions the admin test Owner with a password generated for this run, written to the
// git-ignored .data/e2e-owner.json for the admin specs (tests/e2e/admin.spec.ts).
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createOwner } from '../../src/server/auth/owner.ts';
import { loadConfig } from '../../src/config/load.ts';
import { createDb } from '../../src/server/db/client.ts';
import { importConfig } from '../../src/server/seed/import-config.ts';
import { migrateTestDatabase, resetDatabase, testDatabaseUrl } from '../helpers/test-database.ts';

const E2E_OWNER_FILE = '.data/e2e-owner.json'; // read by tests/e2e/admin.spec.ts

const url = testDatabaseUrl();
migrateTestDatabase(url);
const database = createDb(url);
try {
  await resetDatabase(database);
  const report = await importConfig(database, loadConfig().config);
  if (report.publishFailures.length) throw new Error(`seed publication failures:\n${report.publishFailures.join('\n')}`);
  const owner = { name: 'E2E Owner', email: 'e2e-owner@example.test', password: `e2e-${crypto.randomBytes(18).toString('base64url')}` };
  await createOwner(database, owner);
  fs.mkdirSync('.data', { recursive: true });
  fs.writeFileSync(E2E_OWNER_FILE, JSON.stringify({ email: owner.email, password: owner.password }));
} finally {
  await database.$disconnect();
}
