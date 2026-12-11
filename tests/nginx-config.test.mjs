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

test('nginx.conf cachea 30 días los assets estáticos sin tocar /api/ ni el orden de las regex', () => {
  const nginxConf = readFileSync(join(appRoot, 'nginx.conf'), 'utf8');

  // La cabecera se localiza como texto literal: re-expresar una regex de nginx dentro de otra
  // regex del guard es frágil y no aporta precisión. Lo que debe quedar pinned es la semántica.
  const iAssets = nginxConf.indexOf('location ~* ^/(?!api/)');
  assert.ok(iAssets >= 0, 'Debe existir una location de assets estáticos que excluya /api/');
  const apertura = nginxConf.indexOf('{', iAssets);
  const cierre = nginxConf.indexOf('\n    }', apertura);
  assert.ok(apertura > 0 && cierre > apertura, 'La location de assets debe estar bien cerrada');
  const cabecera = nginxConf.slice(iAssets, apertura);
  const bloque = nginxConf.slice(apertura + 1, cierre);

  for (const ext of ['webp', 'png', 'svg', 'css', 'js', 'woff2']) {
    assert.ok(cabecera.includes(ext), `La location de assets debe cubrir .${ext}`);
  }

  // Herencia: un add_header propio anula los heredados del server, así que las cabeceras
  // de seguridad tienen que volver a incluirse dentro del bloque.
  assert.match(bloque, /include\s+\/etc\/nginx\/snippets\/security-headers\.conf;/);
  // Sin hide no hay reemplazo: quedarían dos Cache-Control enfrentados (max-age=0 y 30d).
  assert.match(bloque, /proxy_hide_header\s+Cache-Control;/);
  assert.match(
    bloque,
    /add_header\s+Cache-Control\s+"public,\s*max-age=259200[^"']*"/,
    'Los assets deben publicarse con max-age=259200 (30 días), no con 1 año immutable',
  );
  // Sin "always": el modificador extendería ese max-age largo a los 404 de assets inexistentes,
  // y el navegador seguiría viendo 404 durante días después de publicar el archivo.
  assert.doesNotMatch(
    bloque,
    /add_header\s+Cache-Control\s+"public[^"]*"\s+always/,
    'El Cache-Control de assets no debe llevar always, porque cachearía los 404',
  );

  // Precedencia: nginx evalúa las regex de location en orden de aparición y la primera gana.
  // Si la regla de assets se declara antes que el proxy de Strapi, se come /content-manager/*.js
  // y rompe el panel; si se adelanta al perímetro 403, puede servir un blocked upload.
  const iStrapi = nginxConf.search(/location\s+~\s+\^\/\(content-manager\|upload\|i18n\|email\)\(\/\|\$\)\s*\{/);
  const iPerimetro = nginxConf.search(/location\s+~\s+\^\/\(users-permissions\|content-type-builder\)\(\/\|\$\)\s*\{/);
  assert.ok(iStrapi >= 0 && iAssets > iStrapi, 'La regla de assets va después del proxy de Strapi');
  assert.ok(iPerimetro >= 0 && iAssets > iPerimetro, 'La regla de assets va después del perímetro 403');

  // /api/ y el HTML no pierden el encabezado que decide el BFF: la location / no reemplaza Cache-Control.
  const rootBlock = nginxConf.match(/location\s+\/\s*\{[\s\S]*?\n\s*\}/)?.[0] || '';
  assert.doesNotMatch(rootBlock, /add_header\s+Cache-Control/, 'location / no debe fijar Cache-Control');
  assert.doesNotMatch(rootBlock, /proxy_hide_header\s+Cache-Control/);
});
