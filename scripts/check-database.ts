// Read-only connectivity/schema check. Never prints a connection URL or credentials.
import fs from 'node:fs';
import { createDb } from '../src/server/db/client.ts';

if (fs.existsSync('.env')) process.loadEnvFile('.env');
const deadline = setTimeout(() => {
  console.error('Database check timed out. Check the host, network access and TLS settings.');
  process.exit(1);
}, 15_000);
deadline.unref();
let database: ReturnType<typeof createDb> | undefined;
try {
  database = createDb();
  await database.$queryRaw`SELECT 1`;
  const services = await database.service.count();
  console.log(`Database connected; SDMC schema readable (${services} service records).`);
} catch {
  console.error('Database check failed. Verify DATABASE_URL, credentials, TLS and that db:migrate has completed.');
  process.exitCode = 1;
} finally {
  if (database) await database.$disconnect();
  clearTimeout(deadline);
}
