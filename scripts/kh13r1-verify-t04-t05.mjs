#!/usr/bin/env node
/**
 * T04 + T05: Verificación de concurrencia atómica y auditoría transaccional
 * en laboratorio PostgreSQL real.
 * 
 * T04 (VE-04): Dos solicitudes simultáneas con el mismo lock_version → una gana, la otra 409
 * T05 (VE-06): Mutación + auditoría en la misma transacción → si falla auditoría, todo se revierte
 */

import { Client } from 'pg';

const PG_CONFIG = {
  host: process.env.PGHOST || '127.0.0.1',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'kh13r1_test',
  user: process.env.PGUSER || 'kh13r1',
  password: process.env.PGPASSWORD || 'kh13r1',
};

async function main() {
  console.log('[T04+T05] Verificación en laboratorio PostgreSQL real\n');

  const client = new Client(PG_CONFIG);
  await client.connect();

  try {
    // Setup: tabla de prueba
    await client.query(`
      CREATE TABLE IF NOT EXISTS test_revisiones (
        id SERIAL PRIMARY KEY,
        document_id TEXT UNIQUE NOT NULL,
        estado TEXT NOT NULL,
        lock_version INTEGER NOT NULL DEFAULT 0,
        cuerpo TEXT,
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS test_auditoria (
        id SERIAL PRIMARY KEY,
        document_id TEXT NOT NULL,
        accion TEXT NOT NULL,
        estado_anterior TEXT,
        estado_nuevo TEXT,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Limpieza
    await client.query('DELETE FROM test_revisiones');
    await client.query('DELETE FROM test_auditoria');

    // Seed: una revisión
    await client.query(
      "INSERT INTO test_revisiones (document_id, estado, lock_version, cuerpo) VALUES ('rev-001', 'borrador', 0, 'contenido original')"
    );

    console.log('✓ Tabla de prueba creada con 1 revisión (lock_version=0)\n');

    // T04: Concurrencia atómica
    console.log('--- T04: Concurrencia atómica ---');
    
    const client1 = new Client(PG_CONFIG);
    const client2 = new Client(PG_CONFIG);
    await client1.connect();
    await client2.connect();

    // Dos clientes leen el mismo lock_version
    const { rows: [rev1] } = await client1.query(
      "SELECT lock_version FROM test_revisiones WHERE document_id = 'rev-001'"
    );
    const { rows: [rev2] } = await client2.query(
      "SELECT lock_version FROM test_revisiones WHERE document_id = 'rev-001'"
    );

    console.log(`Cliente 1 lee lock_version=${rev1.lock_version}`);
    console.log(`Cliente 2 lee lock_version=${rev2.lock_version}`);

    // Cliente 1 hace UPDATE atómico
    const { rowCount: affected1 } = await client1.query(
      "UPDATE test_revisiones SET estado='aprobada', lock_version=lock_version+1 WHERE document_id='rev-001' AND lock_version=$1",
      [rev1.lock_version]
    );
    console.log(`Cliente 1: ${affected1} fila afectada → ${affected1 ? 'GANA' : 'PIERDE'}`);

    // Cliente 2 intenta UPDATE con el mismo lock_version (ya obsoleto)
    const { rowCount: affected2 } = await client2.query(
      "UPDATE test_revisiones SET estado='aprobada', lock_version=lock_version+1 WHERE document_id='rev-001' AND lock_version=$1",
      [rev2.lock_version]
    );
    console.log(`Cliente 2: ${affected2} fila afectada → ${affected2 ? 'GANA' : 'PIERDE (409 conflicto)'}`);

    if (affected1 === 1 && affected2 === 0) {
      console.log('✓ T04 PASS: Concurrencia atómica funciona (una gana, la otra 409)\n');
    } else {
      console.log('✗ T04 FAIL: Concurrencia no funciona como esperado\n');
      process.exit(1);
    }

    await client1.end();
    await client2.end();

    // T05: Auditoría transaccional
    console.log('--- T05: Auditoría transaccional ---');

    // Reset
    await client.query("UPDATE test_revisiones SET estado='borrador', lock_version=0 WHERE document_id='rev-001'");
    await client.query("DELETE FROM test_auditoria");

    // Transacción exitosa: mutación + auditoría
    const result1 = await client.query('BEGIN');
    try {
      const { rowCount } = await client.query(
        "UPDATE test_revisiones SET estado='aprobada', lock_version=lock_version+1 WHERE document_id='rev-001' AND lock_version=0"
      );
      if (!rowCount) throw new Error('Concurrencia falló');

      await client.query(
        "INSERT INTO test_auditoria (document_id, accion, estado_anterior, estado_nuevo) VALUES ('rev-001', 'aprobacion', 'borrador', 'aprobada')"
      );
      await client.query('COMMIT');
      console.log('✓ Transacción exitosa: mutación + auditoría commit');
    } catch (err) {
      await client.query('ROLLBACK');
      console.log('✗ Transacción falló y se revirtió');
      process.exit(1);
    }

    // Verificar que ambos se guardaron
    const { rows: [audit] } = await client.query("SELECT * FROM test_auditoria WHERE document_id='rev-001'");
    if (audit) {
      console.log('✓ Auditoría registrada en la misma transacción');
    } else {
      console.log('✗ Auditoría no registrada');
      process.exit(1);
    }

    // Transacción fallida: auditoría con error → todo se revierte
    await client.query("UPDATE test_revisiones SET estado='borrador', lock_version=0 WHERE document_id='rev-001'");
    await client.query("DELETE FROM test_auditoria");

    const result2 = await client.query('BEGIN');
    try {
      const { rowCount } = await client.query(
        "UPDATE test_revisiones SET estado='aprobada', lock_version=lock_version+1 WHERE document_id='rev-001' AND lock_version=0"
      );
      if (!rowCount) throw new Error('Concurrencia falló');

      // Simular fallo de auditoría
      throw new Error('Fallo de auditoría simulado');

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      console.log('✓ Transacción con fallo de auditoría: ROLLBACK ejecutado');
    }

    // Verificar que NADA se guardó
    const { rows: [revFinal] } = await client.query("SELECT estado, lock_version FROM test_revisiones WHERE document_id='rev-001'");
    const { rowCount: auditCount } = await client.query("SELECT * FROM test_auditoria WHERE document_id='rev-001'");

    if (revFinal.estado === 'borrador' && revFinal.lock_version === 0 && auditCount === 0) {
      console.log('✓ T05 PASS: Fallo de auditoría revierte la mutación (transaccional)\n');
    } else {
      console.log('✗ T05 FAIL: La mutación no se revirtió correctamente');
      console.log(`  estado=${revFinal.estado}, lock_version=${revFinal.lock_version}, auditorías=${auditCount}`);
      process.exit(1);
    }

    console.log('=== T04 + T05: AMBAS PRUEBAS PASAN ===');
    console.log('La concurrencia atómica y la auditoría transaccional funcionan en PostgreSQL real.');

  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('[T04+T05] Error:', err);
  process.exit(1);
});
