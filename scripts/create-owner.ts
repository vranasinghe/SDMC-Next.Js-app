// npm run admin:create-owner — creates the single Owner account of the admin panel, or resets its
// password (docs/admin/08_DEPLOYMENT_GUIDE.md §5). There is no registration page and no e-mail reset.
//
//   npm run admin:create-owner                                   asks for name, e-mail and password
//   npm run admin:create-owner -- --reset-password               asks for e-mail and a new password
//   … --name "…" --email "…" --password-stdin < password.txt    non-interactive (CI, containers)
//
// The password is never accepted as a command-line argument (it would end up in shell history and
// process lists). Interactive input is hidden. Uses DATABASE_URL (from the environment or .env).
import fs from 'node:fs';
import readline from 'node:readline';
import { createDb } from '../src/server/db/client.ts';
import { OwnerError, createOwner, resetOwnerPassword } from '../src/server/auth/owner.ts';
import { PASSWORD_MIN } from '../src/server/auth/password-policy.ts';

if (fs.existsSync('.env')) process.loadEnvFile('.env');
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
if (args.some((a) => a.startsWith('--password') && a !== '--password-stdin')) {
  console.error('✖ Passwords are not accepted as arguments. Use the prompt or --password-stdin.');
  process.exit(2);
}
const reset = flag('reset-password');
const interactive = !flag('password-stdin');
if (interactive && !process.stdin.isTTY) {
  console.error('✖ No terminal for a hidden password prompt. Pipe the password with --password-stdin.');
  process.exit(2);
}

function ask(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => { rl.close(); resolve(answer.trim()); }));
}

/** Reads a line without echoing it (raw mode). */
function askHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    process.stdout.write(question);
    const input = process.stdin;
    let value = '';
    input.setRawMode(true);
    input.resume();
    input.setEncoding('utf8');
    const done = (fn: () => void) => { input.setRawMode(false); input.pause(); input.removeListener('data', onData); process.stdout.write('\n'); fn(); };
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') return done(() => resolve(value));
        if (ch === '\u0003') return done(() => reject(new Error('cancelled')));
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
        else if (ch >= ' ') value += ch;
      }
    };
    input.on('data', onData);
  });
}

async function readStdin(): Promise<string> {
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  return data.replace(/\r?\n$/, '');
}

async function password(): Promise<string> {
  if (!interactive) return readStdin();
  const first = await askHidden(`Password (at least ${PASSWORD_MIN} characters): `);
  const second = await askHidden('Repeat the password: ');
  if (first !== second) throw new OwnerError('The two passwords do not match.');
  return first;
}

const database = createDb();
try {
  if (reset) {
    const email = option('email') ?? await ask('Owner e-mail address: ');
    await resetOwnerPassword(database, { email, password: await password() });
    console.log('✔ Password changed. Every session was signed out; sign in again at /admin/login.');
  } else {
    const name = option('name') ?? await ask('Owner name (shown in the activity log): ');
    const email = option('email') ?? await ask('Owner e-mail address (used to sign in): ');
    const owner = await createOwner(database, { name, email, password: await password() });
    console.log(`✔ Owner account created for ${owner.email}. Sign in at /admin/login.`);
  }
} catch (e) {
  console.error(`✖ ${e instanceof OwnerError ? e.message : (e as Error).message}`);
  process.exitCode = 1;
} finally {
  await database.$disconnect();
}
