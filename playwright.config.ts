import { defineConfig } from '@playwright/test';
import { ORIGIN } from './tests/e2e/global-setup.ts';

// Runs against the production server build on the seeded TEST database, started by
// tests/e2e/global-setup.ts on a dedicated port, so it never collides with the static site's preview
// server (8080) or a developer's `next dev` (3000). Requires `npm run build` and TEST_DATABASE_URL.
// Projects (M9, decision D-7): `edge` uses the installed Microsoft Edge (the default, no download);
// `firefox` and `webkit` use Playwright's own browsers (`npx playwright install firefox webkit`).
export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  timeout: 30_000,
  globalTimeout: 10 * 60_000,
  fullyParallel: true,
  // Password hashing runs on the server's main thread; too many simultaneous sign-ins (16 workers on
  // a 32-core machine) queue past the timeouts. 8 workers keep the full run under a minute.
  // GitHub's runners have 4 vCPUs: WebKit timed out there with 8 workers, so CI uses 2.
  workers: process.env.CI ? 2 : 8,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: ORIGIN,
    ignoreHTTPSErrors: true, // the server is reached over HTTPS with a throwaway local test certificate
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // `journeys` (acceptance journeys 1–20) publishes content, so it runs alone after the edge suite.
  projects: [
    { name: 'edge', use: { browserName: 'chromium', channel: 'msedge' }, testIgnore: /journeys\.spec\.ts/ },
    { name: 'firefox', use: { browserName: 'firefox' }, testIgnore: /journeys\.spec\.ts/ },
    { name: 'webkit', use: { browserName: 'webkit' }, testIgnore: /journeys\.spec\.ts/ },
    { name: 'journeys', use: { browserName: 'chromium', channel: 'msedge' }, testMatch: /journeys\.spec\.ts/, dependencies: ['edge'] },
  ],
});
