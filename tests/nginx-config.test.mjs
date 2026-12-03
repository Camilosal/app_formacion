import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));

test('nginx.conf protege /uploads/privado, evita upstream estático a Strapi y no duplica CSP en /admin', () => {
  const nginxConf = readFileSync(join(appRoot, 'nginx.conf'), 'utf8');

  assert.match(nginxConf, /resolver\s+127\.0\.0\.11\s+valid=30s;/);
  assert.match(nginxConf, /location\s+\^~\s+\/uploads\/privado\s*\{[\s\S]*?return\s+403;/);
  assert.match(nginxConf, /location\s+\^~\s+\/private-files\s*\{[\s\S]*?return\s+403;/);
  assert.match(nginxConf, /location\s+\^~\s+\/app\/private-files\s*\{[\s\S]*?return\s+403;/);
  assert.match(nginxConf, /location\s+~\s+\^\/\(users-permissions\|content-type-builder\)\(\/\|\$\)\s*\{[\s\S]*?return\s+403;/);
  assert.match(nginxConf, /location\s+~\s+\^\/\(content-manager\|upload\|i18n\|email\)\(\/\|\$\)\s*\{/);
  assert.doesNotMatch(nginxConf, /upstream\s+[a-z0-9_]*strapi/i);
  assert.match(nginxConf, /set\s+\$strapi_upstream\s+http:\/\/formacion_strapi:1337;/);

  const adminBlock = nginxConf.match(/location\s+\^~\s+\/admin\s*\{[\s\S]*?\n\s*\}/)?.[0] || '';
  assert.ok(adminBlock.length > 0, 'Debe existir location ^~ /admin');
  assert.doesNotMatch(adminBlock, /security-headers\.conf/, 'El proxy de /admin no debe incluir security-headers.conf');

  const rootBlock = nginxConf.match(/location\s+\/\s*\{[\s\S]*?\n\s*\}/)?.[0] || '';
  assert.match(rootBlock, /security-headers\.conf/, 'Las rutas Astro deben incluir cabeceras de seguridad');
  assert.match(
    nginxConf,
    /location\s+~\s+\^\/\(p\|r\|go\)\/mp-5-principios-tecnologia-consciente\/\?\$\s*\{[\s\S]*?return\s+301\s+\/\$1\/mp-principios-tecnologia-consciente/,
    'Debe existir redirección 301 D-01 para mp-5-principios-tecnologia-consciente',
  );
});
