#!/usr/bin/env node
// KH-14.2 I0.6 (P4): mint de sesión de estudiante para el laboratorio kh11-staging.
//
// No crea datos: el fixture vive en scripts/kh11-staging/formacion.cjs (seedStudentJourney), que es
// el arranque reproducible del laboratorio. Este script solo hace lo que un navegador haría:
//   1. firma un payload SSO con el secreto efímero del laboratorio (/tmp/kh11-staging-<uid>/fixture.env),
//   2. lo canjea en GET /auth/sso (302 + cookie de portal),
//   3. comprueba que /mi-aprendizaje responde 200 y muestra la tarjeta «Retomar lección»,
//   4. escribe un storage state de Playwright listo para E2E_STORAGE_STATE.
// El paso 3 es la razón de existir del script: escribir el estado sin verificarlo produciría un
// verde de Playwright que pasa aunque la cookie no valga nada.
//
// Uso: node scripts/kh1406-lab-estudiante.mjs            (laboratorio por defecto)
//      FORMACION_APP=http://127.0.0.1:4338 node scripts/kh1406-lab-estudiante.mjs
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { signSsoPayload } from '../src/lib/hmac.mjs';

const APP = (process.env.FORMACION_APP || 'http://127.0.0.1:4338').replace(/\/+$/, '');
// staging.sh guarda los secretos efímeros del laboratorio en /tmp/kh11-staging-<uid>/fixture.env.
const ENV_FILE = process.env.KH1406_LAB_ENV_FILE || `/tmp/kh11-staging-${process.getuid()}/fixture.env`;
const OUT = process.env.E2E_STORAGE_STATE || '/tmp/kh1406-storage-state.json';
const EMAIL = process.env.KH1406_ESTUDIANTE_EMAIL || 'estudiante.i06@kh11.invalid';
// formacion.cjs fija PORTAL_COOKIE_NAME=kh11_staging_session; se aceptan también los nombres del
// compose genérico para que el mismo mint sirva si el laboratorio se levanta con otra env.
const COOKIE_CANDIDATES = (process.env.KH1406_PORTAL_COOKIES || 'kh11_staging_session,formacion_staging_session').split(',');
// La tarjeta de retomar solo se pinta si el fixture quedó enlazado de punta a punta.
const ESPERA_PROGRAMA = 'kh1406-curso-estudiante';
const ESPERA_LECCION = 'kh1406-leccion-uno';

function loadEnvFile(filePath) {
  assert.ok(fs.existsSync(filePath), `Falta el entorno del laboratorio: ${filePath}. Levántalo con bash scripts/kh11-staging/staging.sh up`);
  const out = {};
  for (const raw of fs.readFileSync(filePath, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    out[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
  }
  return out;
}

function parseCookie(setCookies) {
  for (const raw of setCookies) {
    const [pair, ...attrs] = raw.split(';');
    const eq = pair.indexOf('=');
    const name = pair.slice(0, eq).trim();
    if (!COOKIE_CANDIDATES.includes(name)) continue;
    const value = pair.slice(eq + 1).trim();
    if (!value) continue;
    const get = (key) => attrs.map((a) => a.trim()).find((a) => a.toLowerCase().startsWith(`${key}=`))?.slice(key.length + 1).trim();
    const maxAge = Number(get('Max-Age'));
    return {
      name,
      value,
      domain: new URL(APP).hostname,
      path: get('Path') || '/',
      // Playwright espera epoch segundos; -1 es cookie de sesión.
      expires: Number.isFinite(maxAge) && maxAge > 0 ? Math.floor(Date.now() / 1000) + maxAge : -1,
      httpOnly: attrs.some((a) => a.trim().toLowerCase() === 'httponly'),
      secure: attrs.some((a) => a.trim().toLowerCase() === 'secure'),
      sameSite: (get('SameSite') || 'Lax').toLowerCase() === 'strict' ? 'Strict' : 'Lax',
    };
  }
  return null;
}

async function run() {
  const secret = loadEnvFile(ENV_FILE).KH11_LAB_SSO;
  assert.ok(secret, `KH11_LAB_SSO vacío en ${ENV_FILE}`);

  const { payload, sig } = signSsoPayload({
    secret,
    payload: {
      email: EMAIL,
      nombre: 'Estudiante de Prueba I0.6',
      nonce: `kh1406-${crypto.randomUUID()}`,
      source: 'reservas',
      redirectTo: '/mi-aprendizaje',
      exp: Math.floor(Date.now() / 1000) + 120,
    },
  });
  const url = `${APP}/auth/sso?source=reservas&payload=${encodeURIComponent(payload)}&sig=${encodeURIComponent(sig)}`;
  const sso = await fetch(url, { redirect: 'manual' });
  assert.equal(sso.status, 302, `/auth/sso respondió ${sso.status} (esperado 302). ¿Secreto o nonce incorrectos?`);
  const cookie = parseCookie(typeof sso.headers.getSetCookie === 'function' ? sso.headers.getSetCookie() : [sso.headers.get('set-cookie') || '']);
  assert.ok(cookie, `No se recibió cookie de portal. Set-Cookie: ${sso.headers.get('set-cookie') || '(ninguna)'}`);

  // Verificación antes de publicar el artefacto: la sesión debe renderizar el tablero de estudiante.
  const dash = await fetch(`${APP}/mi-aprendizaje`, { headers: { Cookie: `${cookie.name}=${cookie.value}` }, redirect: 'manual' });
  assert.equal(dash.status, 200, `/mi-aprendizaje respondió ${dash.status} con la sesión nueva (esperado 200, sin redirección)`);
  const html = await dash.text();
  assert.ok(
    html.includes('aria-labelledby="continue-learning-title"'),
    'El tablero no pinta la tarjeta «Retomar lección»: falta el fixture seedStudentJourney en el laboratorio.',
  );
  assert.ok(
    html.includes(`/aula/${ESPERA_PROGRAMA}/${ESPERA_LECCION}`),
    `La tarjeta no apunta a /aula/${ESPERA_PROGRAMA}/${ESPERA_LECCION}: el enlace lección-programa está roto.`,
  );

  const state = { cookies: [cookie], origins: [] };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
  console.log(`KH1406-SESION cookie=${cookie.name} dominio=${cookie.domain} verificado=/mi-aprendizaje:200+retomar estado=${OUT}`);
  console.log(`KH1406-USO E2E_BASE_URL=${APP} E2E_STORAGE_STATE=${OUT} npx playwright test`);
}

run().catch((error) => { console.error(`ERROR kh1406-lab-estudiante: ${error.message}`); process.exitCode = 1; });
