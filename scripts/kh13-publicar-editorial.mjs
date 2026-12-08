#!/usr/bin/env node
// KH-13.1 — publicación editorial: crea revisiones, las transiciona hasta `publicada`
// y promueve cada una como vigente. Idempotente por (articulo, numero): una revisión
// ya publicada y vigente se omite.
//
// Uso:
//   node scripts/kh13-publicar-editorial.mjs --fixtures docs/kh-13/importacion [--dry-run] [--limit N] [--only CLAVE]
//
// El sello (kh13.digest.v1) se calcula SIEMPRE sobre la fila leída de Strapi, nunca
// sobre el fixture, de modo que el digest verificable por el lector público es exacto.
import fs from 'node:fs';
import { sellarRevision, buildAuditEntry } from '../src/lib/kh13-editorial-core.mjs';
import { strapiFetch, strapiFetchOne, strapiCreate, strapiAction } from '../src/lib/strapi.ts';

const AUTOR = 'kh13-importador';
const APROBADOR = 'kh13-publicador';

function arg(name, fallback = null) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const dryRun = process.argv.includes('--dry-run');
const fixturesDir = arg('--fixtures', 'docs/kh-13/importacion');
const limit = Number(arg('--limit', '0'));
// `--only` acepta una clave o varias separadas por coma. `--numero` existe porque una corrección de
// cuerpo no puede sobrescribir la revisión vigente: el sello es inmutable y el flujo manda una nueva.
const only = arg('--only', null);
const NUMERO = Number(arg('--numero', '1'));
const clavesOnly = only ? only.split(',').map((c) => c.trim()).filter(Boolean) : null;

const articulos = JSON.parse(fs.readFileSync(`${fixturesDir}/articulos.json`, 'utf8'));
const revisiones = JSON.parse(fs.readFileSync(`${fixturesDir}/revisiones.json`, 'utf8'));
const revPorClave = new Map(revisiones.map((r) => [r.clave, r]));

const items = articulos
  .filter((a) => !clavesOnly || clavesOnly.includes(a.clave))
  .slice(0, limit > 0 ? limit : undefined);

console.log(`[kh13-publicar] candidatos=${items.length} dryRun=${dryRun}`);

const MOTIVO_SUBMIT = 'Envío a revisión editorial (KH-13.1).';
const MOTIVO_APPROVE = 'Contenido verificado contra la Matriz de Contenidos KH-13.';
const MOTIVO_PUBLISH = 'Publicación autorizada del núcleo editorial KH-13.1.';

// Mismo vocabulario de bitácora que el endpoint Studio (no se duplica la lógica de estado).
const AUDIT_POR_ACCION = {
  APPROVE: 'aprobacion_articulo',
  PUBLISH: 'publicacion_articulo',
  ARCHIVE: 'archivo_articulo',
};

const resumen = { publicadas: 0, omitidas: 0, creadas: 0, fallos: 0 };
const fallos = [];

async function articuloPorClave(clave) {
  const res = await strapiFetch('articulos-editoriales', {
    filters: { clave: { $eq: clave } },
    pagination: { pageSize: 1 },
  });
  return res.data?.[0] || null;
}

// MEDIDO contra Strapi v5 corriendo, sobre la fila que dejó el canario (`estado: borrador`): la forma
// `filters[articulo_document_id][$eq]` que había aquí responde `data: []` y SILENCIA el filtro, mientras
// que la forma abreviada `filters[articulo_document_id]=<id>` —la que usan los endpoints Studio— sí
// devuelve la fila. La diferencia es el operador explícito sobre una columna que no es atributo del
// content-type. Se filtra por la relación (`articulo.clave`), que con operador funciona y ancla la
// búsqueda en la identidad editorial. Sin este arreglo la retomada no ve la revisión ya creada, vuelve
// al INSERT y la rechaza uq_revisiones_articulo_numero: falso fallo en toda corrida interrumpida.
async function revisionExistente(clave) {
  const res = await strapiFetch('revisiones-articulo', {
    filters: { articulo: { clave: { $eq: clave } }, numero: { $eq: NUMERO } },
    pagination: { pageSize: 1 },
    populate: 'articulo',
  });
  return res.data?.[0] || null;
}

async function transicion(documentId, lockVersion, patch, accion, estadoAnterior, estadoNuevo, clave, motivo) {
  await strapiAction('revisiones-articulo/aplicar-transicion', 'POST', {
    documentId,
    lockVersion,
    patch,
    auditEntry: buildAuditEntry({
      accion: AUDIT_POR_ACCION[accion] || 'transicion_articulo',
      actorUsername: APROBADOR,
      actorRole: 'editor',
      clave,
      estadoAnterior,
      estadoNuevo,
      motivo,
      metadata: {
        origen: 'kh13-publicar-editorial',
        transicion: accion,
        numero: NUMERO,
        // Registro honesto de la cadena de revisión aplicada a la pieza. No afirma dictamen de
        // abogado externo: la validación del núcleo es la cadena KH-13.1-R1 + auditoría + attest por
        // pieza (docs/kh-13/25-acta-cierre-kh13-10.md), y esa cadena es la que sustenta publicar.
        revision_editorial: 'cadena_kh13_completa',
        attest_juridico: 'no_consultado',
      },
    }),
  });
}

for (const art of items) {
  const rev = revPorClave.get(art.clave);
  if (!rev) {
    fallos.push(`${art.clave}: sin revisión en el fixture`);
    resumen.fallos += 1;
    continue;
  }

  try {
    const artRow = await articuloPorClave(art.clave);
    if (!artRow) {
      fallos.push(`${art.clave}: identidad no importada (ejecuta kh13-importar-editorial)`);
      resumen.fallos += 1;
      continue;
    }
    const artDocId = artRow.documentId;

    let row = await revisionExistente(art.clave);
    if (row && String(row.estado) === 'publicada' && row.es_vigente === true) {
      resumen.omitidas += 1;
      continue;
    }

    if (!row) {
      if (dryRun) {
        console.log(`  ${art.clave}: crearía revisión ${NUMERO} y la publicaría`);
        resumen.creadas += 1;
        continue;
      }
      const creada = await strapiCreate('revisiones-articulo', {
        articulo: { connect: [artDocId] },
        articulo_document_id: artDocId,
        numero: NUMERO,
        titulo: rev.titulo,
        resumen: rev.resumen,
        cuerpo: rev.cuerpo,
        fuentes_json: rev.fuentes_json ?? null,
        autor: AUTOR,
        estado: 'borrador',
      });
      resumen.creadas += 1;
      row = creada.data;
    }

    // Lee la fila TAL COMO la persistió Strapi: de ahí sale el material del sello.
    const full = await strapiFetchOne('revisiones-articulo', row.documentId, { populate: 'articulo' });
    const fila = full.data;
    // El lector público filtra por `articulo: { familia, slug }`: sin relación enlazada el
    // artículo sería invisible para siempre. Falla cerrado antes de seguir.
    if (!fila.articulo?.clave) {
      throw new Error('la revisión no quedó enlazada al artículo (relación `articulo` vacía)');
    }
    const claveArticulo = fila.articulo.clave;

    if (dryRun) {
      console.log(`  ${art.clave}: estado=${fila.estado} → publicada (simulado)`);
      continue;
    }

    let lockVersion = Number(fila.lock_version ?? 0);
    let estadoInicial = String(fila.estado || 'borrador');

    // Recuperación de corrida interrumpida: cada tramo se retoma desde donde quedó.
    if (estadoInicial === 'borrador') {
      await transicion(fila.documentId, lockVersion, { estado: 'en_revision' },
        'SUBMIT_REVISION', 'borrador', 'en_revision', art.clave, MOTIVO_SUBMIT);
      lockVersion += 1;
      estadoInicial = 'en_revision';
    }

    if (!String(fila.digest || '').trim()) {
      const digest = sellarRevision(fila, claveArticulo);
      await transicion(fila.documentId, lockVersion, {
        estado: 'aprobada',
        digest,
        aprobador: APROBADOR,
        motivo: MOTIVO_APPROVE,
      }, 'APPROVE', estadoInicial, 'aprobada', art.clave, MOTIVO_APPROVE);
      lockVersion += 1;
      estadoInicial = 'aprobada';
    }

    if (estadoInicial !== 'publicada') {
      await transicion(fila.documentId, lockVersion, {
        estado: 'publicada',
        publicada_at: new Date().toISOString(),
        motivo: MOTIVO_PUBLISH,
      }, 'PUBLISH', estadoInicial, 'publicada', art.clave, MOTIVO_PUBLISH);
    }

    await strapiAction('revisiones-articulo/promover-vigente', 'POST', {
      articuloDocumentId: artDocId,
      revisionDocumentId: fila.documentId,
    });

    resumen.publicadas += 1;
  } catch (e) {
    resumen.fallos += 1;
    fallos.push(`${art.clave}: ${e.message}`);
    console.error(`  ERROR ${art.clave}: ${e.message}`);
  }
}

console.log(`\n[kh13-publicar] publicadas=${resumen.publicadas} creadas=${resumen.creadas} omitidas=${resumen.omitidas} fallos=${resumen.fallos}`);
if (fallos.length) {
  console.log('[kh13-publicar] detalle de fallos:');
  for (const f of fallos) console.log(`  - ${f}`);
}
process.exit(resumen.fallos > 0 ? 1 : 0);
