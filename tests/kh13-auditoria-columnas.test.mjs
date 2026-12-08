import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { buildAuditEntry } from '../src/lib/kh13-editorial-core.mjs';

/**
 * El contrato de bitácora `registros_editoriales` está definido por el schema de Strapi y se
 * escribe desde dos lados: `buildAuditEntry` (Astro) y el INSERT crudo de `aplicarTransicion`
 * (Strapi), que pasa por encima de los lifecycles y por tanto no recibe validación alguna.
 * Un nombre de columna mal traducido no rompe ningún test de lógica: la transacción entera
 * falla en PostgreSQL y la transición se revierte. Estas pruebas amarran ambos extremos a las
 * columnas REALES del schema, que es la única autoridad.
 */

const schema = JSON.parse(fs.readFileSync(
  new URL('../strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json', import.meta.url),
  'utf8',
));
const controlador = fs.readFileSync(
  new URL('../strapi/src/api/revision-articulo/controllers/revision-articulo.ts', import.meta.url),
  'utf8',
);

// Columnas que Strapi gestiona por su cuenta y que no declaran los atributos del schema.
const COLUMNAS_STRAPI = [
  'id', 'document_id', 'created_at', 'updated_at', 'published_at',
  'created_by_id', 'updated_by_id', 'locale',
];
const columnasValidas = new Set([...Object.keys(schema.attributes), ...COLUMNAS_STRAPI]);

/** Cosecha las claves del literal `key: value` del INSERT de auditoría, línea por línea. */
function columnasDelInsert() {
  const marca = "trx('registros_editoriales').insert({";
  const inicio = controlador.indexOf(marca);
  assert.ok(inicio >= 0, 'no se encontró el INSERT de auditoría en el controller de revision-articulo');
  const lineas = controlador.slice(inicio).split('\n');
  const columnas = [];
  for (const linea of lineas.slice(1)) {
    if (/^\s*\}\)/.test(linea)) break;
    const m = /^\s*([a-z_][a-z0-9_]*):/.exec(linea);
    if (m) columnas.push(m[1]);
  }
  return columnas;
}

test('el INSERT de auditoría solo usa columnas que existen en registros_editoriales', () => {
  const usadas = columnasDelInsert();
  assert.ok(usadas.length >= 10, `se esperaban ≥10 columnas y se cosecharon ${usadas.length}: ${usadas.join(', ')}`);
  const invalidas = usadas.filter((c) => !columnasValidas.has(c));
  assert.deepEqual(invalidas, [], `columnas inexistentes en el INSERT de auditoría: ${invalidas.join(', ')}`);
});

test('el INSERT cubre los campos que la bitácora del Studio se compromete a mostrar', () => {
  const usadas = new Set(columnasDelInsert());
  // Son las columnas que la UI de gobernanza lee (estado_editorial_*, observaciones, ocurrido_at).
  for (const c of ['estado_editorial_anterior', 'estado_editorial_nuevo', 'observaciones', 'ocurrido_at', 'recurso_slug']) {
    assert.ok(usadas.has(c), `el INSERT de auditoría no escribe la columna ${c}`);
  }
});

test('buildAuditEntry produce claves que son columnas válidas de registros_editoriales', () => {
  const entrada = buildAuditEntry({
    accion: 'aprobacion_articulo', actorUsername: 'revisor', actorRole: 'editor',
    clave: 'AY-01', estadoAnterior: 'en_revision', estadoNuevo: 'aprobada', motivo: 'ok',
    metadata: { origen: 'test' },
  });
  const invalidas = Object.keys(entrada).filter((k) => !columnasValidas.has(k));
  assert.deepEqual(invalidas, [], `buildAuditEntry emite claves que no son columnas: ${invalidas.join(', ')}`);
});
