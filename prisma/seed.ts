// npm run db:seed (also `npx prisma db seed`)
// Imports the validated website configuration (../sdmc/src/config) into the database. Safe to run
// repeatedly: existing or previously imported records are never overwritten (src/server/seed).
import fs from 'node:fs';
import { loadConfig } from '../src/config/load.ts';
import { createDb } from '../src/server/db/client.ts';
import { importConfig } from '../src/server/seed/import-config.ts';

if (fs.existsSync('.env')) process.loadEnvFile('.env');

const database = createDb();
try {
  const { config } = loadConfig();
  const report = await importConfig(database, config);
  const fmt = (r: Record<string, number>) => Object.entries(r).map(([k, n]) => `${k} ${n}`).join(', ') || 'none';
  console.log(`✔ import finished\n  created: ${fmt(report.created)}\n  skipped (already imported): ${fmt(report.skipped)}`);
  if (report.publishFailures.length) {
    console.error(`✖ ${report.publishFailures.length} record(s) were imported as drafts because they failed publication rules:\n  ${report.publishFailures.join('\n  ')}`);
    process.exitCode = 1;
  }
} finally {
  await database.$disconnect();
}
