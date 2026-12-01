// npm start — runs the production server build (.next/standalone, made by `npm run build`) locally.
//
//   node scripts/serve.ts [--port=3000] [--https]
//
// The Next.js server runs IN THIS PROCESS, so stopping this process stops the server (the e2e
// suite and the visual tools rely on that; on Windows a child process would keep the port).
// .env is loaded when present; variables already set in the environment win.
// --https puts a TLS front on --port with a throwaway self-signed certificate for 127.0.0.1 (test
// only: production TLS is terminated by the hosting platform). The Next.js server then listens on
// --port + 1 and receives X-Forwarded-Proto: https, as behind a real proxy.
//
// Production hosts run `node server.js` in the standalone folder directly (docs/admin/08_DEPLOYMENT_GUIDE.md).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const server = path.join(root, '.next', 'standalone', 'server.js');
const port = Number(process.argv.find((a) => a.startsWith('--port='))?.split('=')[1] ?? process.env.PORT ?? 3000);
const tls = process.argv.includes('--https');

if (!fs.existsSync(server)) {
  console.error('.next/standalone not found: run `npm run build` first.');
  process.exit(1);
}
if (fs.existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));
Object.assign(process.env, { NODE_ENV: 'production' });
process.env.HOSTNAME ??= '127.0.0.1';
process.env.PORT = String(tls ? port + 1 : port);

/** Test-only certificate (never committed: .generated/ is git-ignored); regenerated when missing. */
function localCertificate(): { key: Buffer; cert: Buffer } {
  const dir = path.join(root, '.generated', 'tls');
  const key = path.join(dir, 'localhost-test.key');
  const cert = path.join(dir, 'localhost-test.crt');
  if (!fs.existsSync(key) || !fs.existsSync(cert)) {
    fs.mkdirSync(dir, { recursive: true });
    const r = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '30', '-keyout', key, '-out', cert,
      '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1,DNS:localhost'], { stdio: 'pipe', shell: false });
    if (r.status !== 0) {
      console.error(`--https needs OpenSSL on PATH to create a test certificate: ${r.error?.message ?? r.stderr.toString()}`);
      process.exit(1);
    }
  }
  return { key: fs.readFileSync(key), cert: fs.readFileSync(cert) };
}

if (tls) {
  const upstream = Number(process.env.PORT);
  https.createServer(localCertificate(), (req, res) => {
    const headers = { ...req.headers, 'x-forwarded-proto': 'https', 'x-forwarded-host': req.headers.host ?? `127.0.0.1:${port}`, 'x-forwarded-for': req.socket.remoteAddress ?? '127.0.0.1' };
    const proxied = http.request({ host: '127.0.0.1', port: upstream, method: req.method, path: req.url, headers }, (up) => {
      res.writeHead(up.statusCode ?? 502, up.rawHeaders);
      up.pipe(res);
    });
    proxied.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
    req.pipe(proxied);
  }).listen(port, '127.0.0.1');
}

console.log(`▶ SDMC server on ${tls ? 'https' : 'http'}://127.0.0.1:${port}`);
await import(pathToFileURL(server).href);
