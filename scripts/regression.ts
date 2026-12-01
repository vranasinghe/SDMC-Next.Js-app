// npm run test:visual / test:regression — the M9 comparison against the ORIGINAL static site.
//
//   node scripts/regression.ts visual  [--widths 375,1024,1440]   no-JS structure + pixels, and pixels with JS
//   node scripts/regression.ts suites  [--suites a,b,…]            the original sdmc/tests suites on both sites
//   node scripts/regression.ts seo                                  original seo_checks.py (production builds)
//
// The original site is built from the COMMITTED sdmc/ (HEAD) in a throwaway `git worktree` under the
// OS temp folder, never in sdmc/ itself, and removed afterwards. The Next.js side is the
// production server build (.next/standalone, `npm run build` first), served by scripts/serve.ts and
// reading the TEST database (TEST_DATABASE_URL), which is reset and seeded first (tests/e2e/prepare-db.ts).
// Production (SDMC_ENV=production) builds the original with --env=production and runs its own CSS
// optimiser, as its production procedure does. Needs Python 3 with Playwright, Pillow and NumPy, and
// Microsoft Edge (the tools fall back to Playwright's Chromium). Output: test-results/regression/.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseEnv } from '../src/lib/env.ts';

const [mode = 'visual', ...rest] = process.argv.slice(2);
const opt = (name: string, fallback: string) => { const i = rest.indexOf(`--${name}`); return i >= 0 ? (rest[i + 1] ?? fallback) : fallback; };
const env = parseEnv(process.env);
const repo = path.resolve(process.cwd(), '..');
const out = path.join(process.cwd(), 'test-results', 'regression', `${mode}-${env.env}`);
const python = process.platform === 'win32' ? 'python' : 'python3';

function run(cmd: string, args: string[], cwd: string): number {
  console.log(`\n▶ ${[cmd, ...args].join(' ')}`);
  return spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: false }).status ?? 1;
}

if (!['visual', 'suites', 'seo'].includes(mode)) { console.error(`unknown mode "${mode}" (visual | suites | seo)`); process.exit(2); }
if (mode === 'seo' && !env.isProduction) { console.error('seo needs SDMC_ENV=production (the original checks run on production builds only)'); process.exit(2); }
if (!fs.existsSync(path.join(process.cwd(), '.next', 'standalone'))) { console.error('.next/standalone not found — run `npm run build` first.'); process.exit(2); }

// Every Next.js server started from here (also by the Python tools) reads the seeded test database.
if (fs.existsSync('.env')) process.loadEnvFile('.env');
if (!process.env.TEST_DATABASE_URL) { console.error('TEST_DATABASE_URL is not set (see .env.example).'); process.exit(2); }
if (run(process.execPath, ['tests/e2e/prepare-db.ts'], process.cwd()) !== 0) process.exit(1);
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const wt = fs.mkdtempSync(path.join(os.tmpdir(), 'sdmc-original-'));
fs.rmSync(wt, { recursive: true, force: true });
let failed = false;
try {
  if (run('git', ['worktree', 'add', '-q', '--detach', wt, 'HEAD'], repo) !== 0) throw new Error('git worktree add failed');
  const sdmc = path.join(wt, 'sdmc');
  if (run('node', ['build/build.mjs', ...(env.isProduction ? ['--env=production'] : [])], sdmc) !== 0) throw new Error('original build failed');
  if (env.isProduction) {
    const server = spawn('node', ['build/serve.mjs', '--port=8091'], { cwd: sdmc, stdio: 'ignore', shell: false });
    try {
      await new Promise((r) => setTimeout(r, 1500));
      if (run(python, ['-I', 'tools/optimise-css.py', '--base', 'http://127.0.0.1:8091'], sdmc) !== 0) throw new Error('original CSS optimisation failed');
    } finally { server.kill(); }
  }
  const pages = fs.readdirSync(path.join(sdmc, 'dist'), { recursive: true }).map(String).filter((f) => f.endsWith('.html')).map((f) => f.split(path.sep).join('/')).sort().join(',');
  const tool = (name: string) => path.join(process.cwd(), 'tests', 'visual', name);
  if (mode === 'visual') {
    const widths = opt('widths', '375,1024,1440');
    failed ||= run(python, ['-I', tool('page_parity.py'), sdmc, path.join(out, 'nojs'), '--pages', pages, '--widths', widths, '--next-server', 'export'], process.cwd()) !== 0;
    failed ||= run(python, ['-I', tool('page_parity.py'), sdmc, path.join(out, 'js'), '--pages', pages, '--widths', widths, '--next-server', 'export', '--js'], process.cwd()) !== 0;
  } else if (mode === 'suites') {
    const suites = opt('suites', 'site,interaction,focus,motion,responsive,asset,photography_browser');
    failed ||= run(python, ['-I', tool('run_original_suites.py'), sdmc, out, '--suites', suites, '--next-server', 'export'], process.cwd()) !== 0;
  } else {
    const server = spawn('node', ['scripts/serve.ts', '--port=3100'], { stdio: 'ignore', shell: false });
    try {
      await new Promise((r) => setTimeout(r, 1500));
      failed ||= run(python, ['-I', tool('run_seo_checks.py'), sdmc, out, '--next', 'http://127.0.0.1:3100'], process.cwd()) !== 0;
    } finally { server.kill(); }
  }
} catch (e) {
  console.error(`✖ ${(e as Error).message}`);
  failed = true;
} finally {
  spawnSync('git', ['worktree', 'remove', '--force', wt], { cwd: repo, stdio: 'ignore', shell: false });
  fs.rmSync(wt, { recursive: true, force: true });
}
console.log(failed ? `\n✖ regression ${mode} (${env.env}) FAILED — see ${path.relative(process.cwd(), out)}` : `\n✔ regression ${mode} (${env.env}) passed — ${path.relative(process.cwd(), out)}`);
process.exit(failed ? 1 : 0);
