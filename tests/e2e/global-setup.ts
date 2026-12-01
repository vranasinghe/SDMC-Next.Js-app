import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import https from 'node:https';
import path from 'node:path';
import { testDatabaseUrl } from '../helpers/test-database.ts';

// Starts the test server for the e2e suite and returns the teardown:
//   1. the TEST database (TEST_DATABASE_URL, name ending in _test) is migrated, emptied and seeded
//      with today's website content (tests/e2e/prepare-db.ts);
//   2. the production server build (.next/standalone, `npm run build` first) runs on it through
//      scripts/serve.ts, behind a local TLS front with a throwaway test certificate, as production
//      is HTTPS-only (finding F-M9-2: WebKit applies the CSP's upgrade-insecure-requests to 127.0.0.1).
//
// Playwright's `webServer` option runs its command through a shell. On Windows it then stops
// only the `cmd.exe` wrapper, the server process keeps the port, and teardown waits until the
// global timeout (measured in M1: 150 s). Spawning node directly, without a shell, lets us stop
// exactly the process that owns the port (scripts/serve.ts runs the server in-process).
export const PORT = 3100;
export const ORIGIN = `https://127.0.0.1:${PORT}`;
const URL = `${ORIGIN}/`;

export default async function globalSetup(): Promise<() => Promise<void>> {
  if (await isUp()) throw new Error(`${URL} is already in use — stop the process on port ${PORT} first.`);
  const databaseUrl = testDatabaseUrl();
  const prepared = spawnSync(process.execPath, [path.join('tests', 'e2e', 'prepare-db.ts')], { stdio: 'inherit', shell: false });
  if (prepared.status !== 0) throw new Error('preparing the test database failed (tests/e2e/prepare-db.ts)');

  const server = spawn(process.execPath, [path.join(process.cwd(), 'scripts', 'serve.ts'), `--port=${PORT}`, '--https'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      // Admin sign-in: a secret generated for this run only, and the client address taken from a
      // test header (absent: no per-address budget, so parallel browsers never share a lock).
      BETTER_AUTH_SECRET: crypto.randomBytes(32).toString('base64url'),
      BETTER_AUTH_URL: ORIGIN,
      SDMC_CLIENT_IP_HEADER: 'x-e2e-client',
      // Uploaded images go to a folder of their own, never the development Media Library.
      MEDIA_STORAGE: 'fs',
      MEDIA_STORAGE_DIR: path.join(process.cwd(), '.data', 'e2e-media'),
    },
    stdio: ['ignore', 'ignore', 'inherit'],
    shell: false,
  });

  const deadline = Date.now() + 60_000;
  while (!(await isUp())) {
    if (server.exitCode !== null) throw new Error(`the test server exited with code ${server.exitCode} (run \`npm run build\` first)`);
    if (Date.now() > deadline) { server.kill(); throw new Error(`the test server did not answer on ${URL} within 60 s`); }
    await new Promise((r) => setTimeout(r, 250));
  }

  return async () => {
    if (server.exitCode !== null) return;
    const exited = new Promise((r) => server.once('exit', r));
    server.kill();
    await Promise.race([exited, new Promise((r) => setTimeout(r, 5_000))]);
  };
}

/** Any HTTP answer counts; the throwaway test certificate is accepted (test server only). */
function isUp(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = https.get(URL, { rejectUnauthorized: false, timeout: 1_000 }, (res) => { res.resume(); resolve(true); });
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.on('error', () => resolve(false));
  });
}
