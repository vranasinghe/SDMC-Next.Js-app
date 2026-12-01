// npm run db:local -- <init|start|stop|status>
//
// A private PostgreSQL cluster for development and tests, for machines without Docker. It uses the
// PostgreSQL binaries on PATH (or PG_BIN) and keeps its data in the git-ignored .data/postgres,
// listening on 127.0.0.1:55432 only. It never touches another PostgreSQL service on the machine.
// With Docker, `docker compose up -d` (docker-compose.yml) gives the same thing.
//
// `init` creates the cluster with a random password and writes DATABASE_URL / TEST_DATABASE_URL
// to .env (only when they are missing). Local development only: never use this for production.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const DATA = path.join(ROOT, '.data', 'postgres');
const LOG = path.join(ROOT, '.data', 'postgres.txt');
const PORT = Number(process.env.DB_LOCAL_PORT ?? 55432);
const USER = 'sdmc';
const ENV_FILE = path.join(ROOT, '.env');

function bin(name: string): string {
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  return process.env.PG_BIN ? path.join(process.env.PG_BIN, exe) : exe;
}

function run(name: string, args: string[], opts: { env?: Record<string, string>; allowFail?: boolean } = {}): { status: number; out: string } {
  const r = spawnSync(bin(name), args, { encoding: 'utf8', env: { ...process.env, ...opts.env }, shell: false });
  if (r.error) throw new Error(`${name} could not be started (${r.error.message}). Install PostgreSQL or set PG_BIN.`);
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  if (r.status !== 0 && !opts.allowFail) throw new Error(`${name} ${args.join(' ')} failed:\n${out}`);
  return { status: r.status ?? 1, out };
}

const isRunning = () => fs.existsSync(DATA) && run('pg_ctl', ['-D', DATA, 'status'], { allowFail: true }).status === 0;

function start(): void {
  if (isRunning()) return console.log(`✔ local PostgreSQL already running on 127.0.0.1:${PORT}`);
  // stdio must not be piped: the server process inherits the handles and spawnSync would wait for
  // them to close, i.e. forever (observed on Windows). Output goes to the -l log file instead.
  const r = spawnSync(bin('pg_ctl'), ['-D', DATA, '-l', LOG, '-w', '-o', `-p ${PORT} -c listen_addresses=127.0.0.1`, 'start'], { stdio: 'ignore', shell: false });
  if (r.error || r.status !== 0) throw new Error(`pg_ctl start failed (see .data/postgres.txt)${r.error ? `: ${r.error.message}` : ''}`);
  console.log(`✔ local PostgreSQL started on 127.0.0.1:${PORT} (log: .data/postgres.txt)`);
}

function readEnv(): string {
  return fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, 'utf8') : '';
}

function init(): void {
  if (fs.existsSync(DATA)) {
    console.log('✔ cluster already initialised in .data/postgres');
    start();
    return;
  }
  const password = crypto.randomBytes(18).toString('base64url');
  const pwfile = path.join(os.tmpdir(), `sdmc-pw-${process.pid}`);
  fs.mkdirSync(path.dirname(DATA), { recursive: true });
  fs.writeFileSync(pwfile, password, { mode: 0o600 });
  try {
    run('initdb', ['-D', DATA, '-U', USER, '--pwfile', pwfile, '-A', 'scram-sha-256', '-E', 'UTF8', '--locale=C']);
  } finally {
    fs.rmSync(pwfile, { force: true });
  }
  start();
  const env = { PGPASSWORD: password };
  for (const db of ['sdmc_cms', 'sdmc_test']) run('createdb', ['-h', '127.0.0.1', '-p', String(PORT), '-U', USER, db], { env });
  const url = (db: string) => `postgresql://${USER}:${password}@127.0.0.1:${PORT}/${db}`;
  let text = readEnv();
  const add = (key: string, value: string) => {
    if (new RegExp(`^${key}=`, 'm').test(text)) return console.log(`  ${key} already set in .env — left unchanged (the new password is NOT in .env)`);
    text += `${text && !text.endsWith('\n') ? '\n' : ''}${key}="${value}"\n`;
  };
  add('DATABASE_URL', url('sdmc_cms'));
  add('TEST_DATABASE_URL', url('sdmc_test'));
  fs.writeFileSync(ENV_FILE, text, { mode: 0o600 });
  console.log('✔ databases sdmc_cms and sdmc_test created; connection strings written to .env (git-ignored)');
}

const cmd = process.argv[2] ?? 'status';
try {
  if (cmd === 'init') init();
  else if (cmd === 'start') start();
  else if (cmd === 'stop') {
    if (isRunning()) run('pg_ctl', ['-D', DATA, '-w', 'stop']);
    console.log('✔ local PostgreSQL stopped');
  } else if (cmd === 'status') console.log(isRunning() ? `running on 127.0.0.1:${PORT}` : 'not running');
  else throw new Error(`unknown command "${cmd}" (init | start | stop | status)`);
} catch (e) {
  console.error(`✖ ${(e as Error).message}`);
  process.exit(1);
}
