'use strict';

// Dos listeners locales y dos sockets privados; el único destino es loopback del ancla.
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');

const [runtime, anchor] = process.argv.slice(2);
if (!runtime || !/^\/tmp\/kh11-staging-\d+$/.test(runtime) || !/^[a-f0-9]{12,64}$/.test(anchor || '')) {
  throw Error('Argumentos de staging inválidos');
}
const childCode = [
  "const net=require('node:net');",
  "const s=net.connect(Number(process.argv[1]),'127.0.0.1');",
  "process.stdin.pipe(s);s.pipe(process.stdout);",
  "s.on('error',()=>process.exit(1));s.on('close',()=>process.exit(0));",
].join('');
const origins = new Set([
  'http://127.0.0.1:4338', 'http://127.0.0.1:4339', 'http://localhost:4338', 'http://localhost:4339',
  'http://127.0.0.1:4348', 'http://localhost:4348',
]);
const csp = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  "connect-src 'self' http://127.0.0.1:4338 http://127.0.0.1:4339 http://localhost:4338 http://localhost:4339 http://127.0.0.1:4348",
  "form-action 'self' http://127.0.0.1:4338 http://127.0.0.1:4339 http://localhost:4338 http://localhost:4339 http://127.0.0.1:4348",
  "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'",
].join('; ');
// 4348 expone SOLO el Strapi de Formación (15552) para que la puerta KH-13 lo sondee desde el
// anfitrión; sigue siendo loopback y sigue dentro del namespace sin red del ancla.
const specs = [
  { name: 'formacion', port: 4338, target: 15600 },
  { name: 'reservas', port: 4339, target: 15626 },
  { name: 'strapi', port: 4348, target: 15552 },
];
const servers = [];
const children = new Set();
let stopping = false;

function listen(server, options) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(options, () => { server.removeListener('error', reject); resolve(); });
  });
}

function createRelay(target) {
  return net.createServer((socket) => {
    if (children.size >= 8) { socket.destroy(); return; }
    const child = spawn('docker', ['exec', '-i', anchor, 'node', '-e', childCode, String(target)], {
      stdio: ['pipe', 'pipe', 'ignore'],
    });
    children.add(child);
    child.once('error', () => socket.destroy());
    child.once('exit', () => { children.delete(child); if (!socket.destroyed) socket.end(); });
    child.stdin.once('error', () => socket.destroy());
    socket.once('error', () => child.kill('SIGTERM'));
    socket.once('close', () => { if (child.exitCode === null) child.kill('SIGTERM'); });
    socket.pipe(child.stdin);
    child.stdout.pipe(socket);
  });
}

function createWeb(socketPath, externalPort) {
  return http.createServer((req, res) => {
    const allowedHosts = new Set([`127.0.0.1:${externalPort}`, `localhost:${externalPort}`]);
    const origin = req.headers.origin;
    if (!allowedHosts.has(req.headers.host) || (origin && !origins.has(origin)) || req.headers['sec-fetch-site'] === 'cross-site') {
      res.writeHead(403, { 'content-type': 'text/plain', 'cache-control': 'no-store' });
      res.end('Acceso local de staging requerido');
      return;
    }
    const headers = { ...req.headers, connection: 'close' };
    delete headers['proxy-connection'];
    const upstream = http.request({ socketPath, path: req.url, method: req.method, headers, agent: false }, (response) => {
      const out = { ...response.headers,
        'content-security-policy': csp, 'x-robots-tag': 'noindex, nofollow, noarchive',
        'cache-control': 'no-store', 'x-frame-options': 'DENY',
      };
      if (out.location) out.location = out.location
        .replace('http://127.0.0.1:15600', 'http://127.0.0.1:4338')
        .replace('http://127.0.0.1:15626', 'http://127.0.0.1:4339')
        .replace('http://127.0.0.1:15552', 'http://127.0.0.1:4348');
      res.writeHead(response.statusCode || 502, out);
      response.pipe(res);
    });
    upstream.once('error', () => {
      if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain', 'cache-control': 'no-store' });
      res.end('El staging no está disponible');
    });
    req.once('aborted', () => upstream.destroy());
    req.pipe(upstream);
  });
}

async function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  for (const server of servers) if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
  await Promise.all(servers.map((server) => new Promise((resolve) => server.close(resolve))));
  for (const spec of specs) { try { fs.unlinkSync(path.join(runtime, `${spec.name}.sock`)); } catch {} }
  try { fs.unlinkSync(path.join(runtime, 'proxy.ready')); } catch {}
}

async function main() {
  for (const spec of specs) {
    const socketPath = path.join(runtime, `${spec.name}.sock`);
    const relay = createRelay(spec.target);
    await listen(relay, socketPath);
    fs.chmodSync(socketPath, 0o600);
    servers.push(relay);
    const web = createWeb(socketPath, spec.port);
    await listen(web, { host: '127.0.0.1', port: spec.port });
    servers.push(web);
  }
  fs.writeFileSync(path.join(runtime, 'proxy.ready'), `${process.pid}\n`, { mode: 0o600 });
  console.log('READY-KH11-PROXY');
  process.once('SIGTERM', () => { stop().finally(() => process.exit(0)); });
  process.once('SIGINT', () => { stop().finally(() => process.exit(0)); });
}

main().catch(async () => { console.error('ERROR al iniciar el acceso local de staging'); await stop(); process.exitCode = 1; });
