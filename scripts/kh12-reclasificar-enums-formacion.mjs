#!/usr/bin/env node

export const FORM_ENUM_RECLASS_MAP = {
  'escuela-operacion-iwagranja': 'curso',
  'hosp-estandar-operacion-turistica-rural': 'curso',
  'nat-anfitrion-turismo-regenerativo': 'curso',
  'mp-boilerplate-jardin-digital-grafo': 'formato',
  'mp-kit-edge-computing-rural-esp32': 'guia',
  'mp-starter-kit-stack-soberano-router-llm': 'guia',
};

export function buildFormacionEnumMigrationPlan(rows = []) {
  const updates = [];
  const unresolved = [];
  for (const r of rows) {
    const tipo = String(r.tipo_recurso || '');
    if (!['programa_ruta', 'kit_tecnico'].includes(tipo)) continue;
    const slug = String(r.slug || '');
    const nextTipo = FORM_ENUM_RECLASS_MAP[slug] || (tipo === 'programa_ruta' ? 'curso' : 'guia');
    if (!FORM_ENUM_RECLASS_MAP[slug]) {
      unresolved.push({ id: r.id, slug, tipo_actual: tipo, fallback: nextTipo });
    }
    updates.push({
      id: Number(r.id),
      document_id: r.document_id,
      slug,
      published: Boolean(r.published_at),
      tipo_actual: tipo,
      tipo_nuevo: nextTipo,
    });
  }
  return { updates, unresolved };
}

async function runCli() {
  const { default: pg } = await import('pg');
  const { Client } = pg;
  const apply = process.argv.includes('--apply');
  const databaseUrl = process.env.FORMACION_DATABASE_URL || process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('Falta FORMACION_DATABASE_URL o DATABASE_URL.');
    process.exit(1);
  }

  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT id, document_id, slug, tipo_recurso, published_at
       FROM recursos_conocimiento
       WHERE tipo_recurso IN ('programa_ruta', 'kit_tecnico')
       ORDER BY slug, id`,
    );
    const plan = buildFormacionEnumMigrationPlan(rows);
    if (!apply) {
      console.log(JSON.stringify({ mode: 'dry-run', totalRows: plan.updates.length, ...plan }, null, 2));
      return;
    }

    await client.query('BEGIN');
    for (const u of plan.updates) {
      await client.query(
        'UPDATE recursos_conocimiento SET tipo_recurso = $1, updated_at = NOW() WHERE id = $2',
        [u.tipo_nuevo, u.id],
      );
    }
    const rem = await client.query(
      `SELECT count(*)::int AS cnt FROM recursos_conocimiento WHERE tipo_recurso IN ('programa_ruta', 'kit_tecnico')`,
    );
    if (Number(rem.rows[0]?.cnt || 0) !== 0) {
      throw new Error('Aún permanecen registros con programa_ruta o kit_tecnico.');
    }
    await client.query('COMMIT');
    console.log(JSON.stringify({ mode: 'apply', updatedRows: plan.updates.length, remainingDeprecated: 0 }, null, 2));
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error(err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runCli();
}
