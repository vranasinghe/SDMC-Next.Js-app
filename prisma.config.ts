import fs from 'node:fs';
import { defineConfig, env } from 'prisma/config';

// Prisma 7 no longer reads .env by itself. Local development keeps its connection string in the
// git-ignored .env (scripts/db-local.ts or docker-compose.yml); CI and production set
// DATABASE_URL in the environment.
if (fs.existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node prisma/seed.ts',
  },
  // Supabase runtime traffic may use transaction pooling; migrations need a direct/session URL.
  datasource: { url: process.env.DIRECT_URL?.trim() || env('DATABASE_URL') },
});
