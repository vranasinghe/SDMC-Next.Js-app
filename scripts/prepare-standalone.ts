// postbuild — completes the standalone server folder (Next.js leaves static files out of it):
//   public/        → .next/standalone/public
//   .next/static/  → .next/standalone/.next/static
//   certs/*.crt    → .next/standalone/certs (public database CA certificates, e.g. Supabase's root
//                    CA referenced by DATABASE_URL's sslrootcert=certs/...; never private keys)
// The folder .next/standalone is then the whole deployable application (with site/src/config,
// traced by next.config.ts outputFileTracingIncludes). It contains no .env and no secrets.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const app = path.join(root, '.next', 'standalone');
if (!fs.existsSync(path.join(app, 'server.js'))) {
  console.error('.next/standalone/server.js not found: next.config.ts must set output: "standalone".');
  process.exit(1);
}
for (const [from, to] of [[path.join(root, 'public'), path.join(app, 'public')], [path.join(root, '.next', 'static'), path.join(app, '.next', 'static')]] as const) {
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true });
}
const certs = path.join(root, 'certs');
fs.rmSync(path.join(app, 'certs'), { recursive: true, force: true });
if (fs.existsSync(certs)) {
  fs.mkdirSync(path.join(app, 'certs'));
  for (const crt of fs.readdirSync(certs).filter((f) => f.endsWith('.crt'))) fs.copyFileSync(path.join(certs, crt), path.join(app, 'certs', crt));
}
for (const env of fs.readdirSync(app).filter((f) => f.startsWith('.env'))) fs.rmSync(path.join(app, env)); // never ship local secrets
console.log('✔ standalone server ready in .next/standalone (start with `npm start`)');
