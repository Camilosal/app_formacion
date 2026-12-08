#!/bin/bash
# T04 + T05: Verificación de concurrencia atómica y auditoría transaccional
# en laboratorio PostgreSQL real usando docker exec.

set -e

CONTAINER_NAME="${1:-kh13r1-lab-pg-test}"
PGUSER="kh13r1"
PGDATABASE="kh13r1_test"

echo "[T04+T05] Verificación en laboratorio PostgreSQL real"
echo ""

# Verificar que el contenedor existe
if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
  echo "✗ Contenedor ${CONTAINER_NAME} no encontrado."
  echo "  Ejecuta primero: scripts/kh13r1-lab-pg.mjs"
  exit 1
fi

echo "✓ Contenedor ${CONTAINER_NAME} encontrado"
echo ""

# Setup: tablas de prueba
echo "--- Setup: creando tablas de prueba ---"
docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -c "
  DROP TABLE IF EXISTS test_auditoria;
  DROP TABLE IF EXISTS test_revisiones;
  
  CREATE TABLE test_revisiones (
    id SERIAL PRIMARY KEY,
    document_id TEXT UNIQUE NOT NULL,
    estado TEXT NOT NULL,
    lock_version INTEGER NOT NULL DEFAULT 0,
    cuerpo TEXT,
    updated_at TIMESTAMP DEFAULT NOW()
  );
  
  CREATE TABLE test_auditoria (
    id SERIAL PRIMARY KEY,
    document_id TEXT NOT NULL,
    accion TEXT NOT NULL,
    estado_anterior TEXT,
    estado_nuevo TEXT,
    created_at TIMESTAMP DEFAULT NOW()
  );
  
  INSERT INTO test_revisiones (document_id, estado, lock_version, cuerpo)
  VALUES ('rev-001', 'borrador', 0, 'contenido original');
" > /dev/null

echo "✓ Tablas creadas con 1 revisión (lock_version=0)"
echo ""

# T04: Concurrencia atómica
echo "--- T04: Concurrencia atómica ---"

# Cliente 1: lee lock_version
LOCK1=$(docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -t -c \
  "SELECT lock_version FROM test_revisiones WHERE document_id = 'rev-001'" | tr -d ' ')
echo "Cliente 1 lee lock_version=${LOCK1}"

# Cliente 2: lee lock_version (mismo valor)
LOCK2=$(docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -t -c \
  "SELECT lock_version FROM test_revisiones WHERE document_id = 'rev-001'" | tr -d ' ')
echo "Cliente 2 lee lock_version=${LOCK2}"

# Cliente 1: UPDATE atómico
AFFECTED1=$(docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -t -c \
  "UPDATE test_revisiones SET estado='aprobada', lock_version=lock_version+1 WHERE document_id='rev-001' AND lock_version=${LOCK1}" | grep -o '[0-9]*' || echo "0")
echo "Cliente 1: ${AFFECTED1} fila afectada → $([ "${AFFECTED1}" = "1" ] && echo 'GANA' || echo 'PIERDE')"

# Cliente 2: intenta UPDATE con lock_version obsoleto
AFFECTED2=$(docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -t -c \
  "UPDATE test_revisiones SET estado='aprobada', lock_version=lock_version+1 WHERE document_id='rev-001' AND lock_version=${LOCK2}" | grep -o '[0-9]*' || echo "0")
echo "Cliente 2: ${AFFECTED2} fila afectada → $([ "${AFFECTED2}" = "1" ] && echo 'GANA' || echo 'PIERDE (409 conflicto)')"

if [ "${AFFECTED1}" = "1" ] && [ "${AFFECTED2}" = "0" ]; then
  echo "✓ T04 PASS: Concurrencia atómica funciona (una gana, la otra 409)"
else
  echo "✗ T04 FAIL: Concurrencia no funciona como esperado"
  exit 1
fi
echo ""

# T05: Auditoría transaccional
echo "--- T05: Auditoría transaccional ---"

# Reset
docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -c "
  UPDATE test_revisiones SET estado='borrador', lock_version=0 WHERE document_id='rev-001';
  DELETE FROM test_auditoria;
" > /dev/null

# Transacción exitosa: mutación + auditoría
docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -c "
  BEGIN;
  UPDATE test_revisiones SET estado='aprobada', lock_version=lock_version+1 WHERE document_id='rev-001' AND lock_version=0;
  INSERT INTO test_auditoria (document_id, accion, estado_anterior, estado_nuevo) VALUES ('rev-001', 'aprobacion', 'borrador', 'aprobada');
  COMMIT;
" > /dev/null

echo "✓ Transacción exitosa: mutación + auditoría commit"

# Verificar que ambos se guardaron
AUDIT_COUNT=$(docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -t -c \
  "SELECT COUNT(*) FROM test_auditoria WHERE document_id='rev-001'" | tr -d ' ')

if [ "${AUDIT_COUNT}" = "1" ]; then
  echo "✓ Auditoría registrada en la misma transacción"
else
  echo "✗ Auditoría no registrada (count=${AUDIT_COUNT})"
  exit 1
fi

# Reset para prueba de fallo
docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -c "
  UPDATE test_revisiones SET estado='borrador', lock_version=0 WHERE document_id='rev-001';
  DELETE FROM test_auditoria;
" > /dev/null

# Transacción fallida: auditoría con error → todo se revierte
# Simulamos el fallo con un DO block que hace ROLLBACK
docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -c "
  BEGIN;
  UPDATE test_revisiones SET estado='aprobada', lock_version=lock_version+1 WHERE document_id='rev-001' AND lock_version=0;
  DO \$\$ BEGIN RAISE EXCEPTION 'Fallo de auditoría simulado'; END \$\$;
  COMMIT;
" 2>&1 | grep -q "Fallo de auditoría simulado" && echo "✓ Transacción con fallo de auditoría: ROLLBACK ejecutado" || true

# Verificar que NADA se guardó
ESTADO=$(docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -t -c \
  "SELECT estado FROM test_revisiones WHERE document_id='rev-001'" | tr -d ' ')
LOCK=$(docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -t -c \
  "SELECT lock_version FROM test_revisiones WHERE document_id='rev-001'" | tr -d ' ')
AUDIT_FINAL=$(docker exec "${CONTAINER_NAME}" psql -U "${PGUSER}" -d "${PGDATABASE}" -t -c \
  "SELECT COUNT(*) FROM test_auditoria WHERE document_id='rev-001'" | tr -d ' ')

if [ "${ESTADO}" = "borrador" ] && [ "${LOCK}" = "0" ] && [ "${AUDIT_FINAL}" = "0" ]; then
  echo "✓ T05 PASS: Fallo de auditoría revierte la mutación (transaccional)"
else
  echo "✗ T05 FAIL: La mutación no se revirtió correctamente"
  echo "  estado=${ESTADO}, lock_version=${LOCK}, auditorías=${AUDIT_FINAL}"
  exit 1
fi

echo ""
echo "=== T04 + T05: AMBAS PRUEBAS PASAN ==="
echo "La concurrencia atómica y la auditoría transaccional funcionan en PostgreSQL real."
