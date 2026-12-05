// Ensayo del worker incluido en la imagen web disponible de Reservas.
// Solo ejecutable en un namespace con loopback y credenciales sintéticas.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import os from 'node:os';
import { triggerPaymentResultRetry } from '/app/scripts/payment-result-retry-worker.mjs';

const ifaces = Object.values(os.networkInterfaces()).flat().filter(Boolean);
assert.ok(ifaces.length && ifaces.every((iface) => iface.internal), 'Se requiere red sin interfaces externas');
const secret = 'kh11-solo-fixture';
const endpoint = 'http://127.0.0.1:18181/api/pagos/reintentar-resultados';
let received = 0;
const server = createServer((request, response) => {
  if (request.method !== 'POST' || request.url !== '/api/pagos/reintentar-resultados' ||
      request.headers.authorization !== `Bearer ${secret}`) {
    response.writeHead(401, { 'content-type': 'application/json' });
    response.end('{}');
    return;
  }
  received += 1;
  response.writeHead(200, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ inspected: 0, delivered: 0, failed: 0, skipped: 0 }));
});
await new Promise((resolve) => server.listen(18181, '127.0.0.1', resolve));
let worker;
try {
  const missing = await triggerPaymentResultRetry({ endpoint, secret: '', runtimeEnvironment: 'test' });
  assert.equal(missing.reason, 'secret_missing');
  const rejected = await triggerPaymentResultRetry({ endpoint, secret: 'fixture-invalido', runtimeEnvironment: 'test' });
  assert.equal(rejected.reason, 'retry_endpoint_rejected');
  worker = spawn(process.execPath, ['/app/scripts/payment-result-retry-worker.mjs'], {
    env: { ...process.env, NODE_ENV: 'test', RESERVAS_PAYMENT_RETRY_URL: endpoint,
      IWAGRANJA_PAYMENT_OUTBOX_SECRET: secret, RESERVAS_PAYMENT_RETRY_INTERVAL_MS: '10000' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('El worker sintético no completó un ciclo')), 8000);
    worker.stdout.on('data', (data) => {
      output += String(data);
      if (output.includes('[Pago reintentos] inspeccionados=0')) { clearTimeout(timer); resolve(); }
    });
    worker.once('error', reject);
    worker.once('exit', (code) => reject(Error(`El worker terminó prematuramente: ${code}`)));
  });
  assert.equal(received, 1);
  console.log('PASS: imagen web disponible ejecuta un ciclo del worker contra endpoint sintético local');
  console.log('PASS: secreto ausente y credencial sintética incorrecta se rechazan');
} finally {
  if (worker && worker.exitCode === null && worker.signalCode === null) {
    worker.kill('SIGTERM');
    await new Promise((resolve) => { worker.once('exit', resolve); setTimeout(resolve, 2000).unref(); });
  }
  await new Promise((resolve) => server.close(resolve));
}
