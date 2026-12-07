#!/bin/bash
# KH-14.2 I0.6 (P5): el artefacto de migración de unicidad ejecutado contra el laboratorio.
# Prueba cuatro cosas sobre la migrating que se dejaría en manos de Dirección: que corre sobre un
# esquema recién sincronizado por Strapi (no solo sobre la base de producción con años de deriva),
# que el índice parcial discrimina como anuncia, y que sus precondiciones fallan de verdad.
set -u
DB=$(docker ps --format '{{.Names}}' | grep formacion_db | head -1)
SQL=${1:-/home/ubuntu/negocio/data/app_formacion/.kh1406-wt/scripts/kh1406-unicidad-proyecto-ruta.sql}
PSQL="docker exec -i $DB psql -U kh11_test -d kh11_formacion_test -v ON_ERROR_STOP=1 -tA"

echo "== 0. estado inicial =="
$PSQL -c "select count(*) FROM proyectos_usuario;" | sed 's/^/      filas proyectos_usuario = /'
$PSQL -c "select indexname FROM pg_indexes WHERE tablename='proyectos_usuario' ORDER BY 1;" | sed 's/^/      /'

echo "== 1. aplicar la migración tal cual (script versionado) =="
$PSQL -f - < "$SQL" 2>&1 | sed 's/^/      /'
  echo "  exit=${PIPESTATUS[0]}"

echo "== 2. pg_indexes tras aplicar =="
$PSQL -c "select indexdef FROM pg_indexes WHERE indexname='ux_proyectos_usuario_sujeto_ruta_activo';" | sed 's/^/      /'

echo "== 3. control positivo: mismo (sujeto, ruta) activo dos veces =="
$PSQL <<'SQL_' 2>&1 | sed 's/^/      /'
BEGIN;
INSERT INTO proyectos_usuario (codigo, subject_key, estado, metadata_json)
  VALUES ('PRY-LAB-A', 'SUB-lab', 'activo', '{"ruta_slug":"r1"}');
INSERT INTO proyectos_usuario (codigo, subject_key, estado, metadata_json)
  VALUES ('PRY-LAB-B', 'SUB-lab', 'activo', '{"ruta_slug":"r1"}');
ROLLBACK;
SQL_
echo "== 4. control de exclusión: rutas distintas y estado no activo =="
$PSQL <<'SQL_' 2>&1 | sed 's/^/      /'
BEGIN;
INSERT INTO proyectos_usuario (codigo, subject_key, estado, metadata_json)
  VALUES ('PRY-LAB-C', 'SUB-lab', 'activo', '{"ruta_slug":"r2"}');
INSERT INTO proyectos_usuario (codigo, subject_key, estado, metadata_json)
  VALUES ('PRY-LAB-D', 'SUB-lab', 'completado', '{"ruta_slug":"r1"}');
INSERT INTO proyectos_usuario (codigo, subject_key, estado, metadata_json)
  VALUES ('PRY-LAB-E', 'SUB-lab', 'completado', '{"ruta_slug":"r1"}');
SELECT 'filas admitidas en el intent = ' || count(*) FROM proyectos_usuario;
ROLLBACK;
SELECT 'filas tras el rollback = ' || count(*) FROM proyectos_usuario;
SQL_

echo "== 5. segunda aplicación debe abortar por precondición (no es idempotente a propósito) =="
$PSQL -f - < "$SQL" 2>&1 | sed 's/^/      /'
  echo "  exit=${PIPESTATUS[0]}"

echo "== 6. rollback documentado en el propio script =="
$PSQL -c "DROP INDEX IF EXISTS ux_proyectos_usuario_sujeto_ruta_activo;" | sed 's/^/      /'
$PSQL -c "select count(*) FROM pg_indexes WHERE indexname='ux_proyectos_usuario_sujeto_ruta_activo';" | sed 's/^/      indice restante = /'

echo "== 7. dejar el laboratorio migrado =="
$PSQL -f - < "$SQL" 2>&1 | tail -2 | sed 's/^/      /'
  echo "  exit=${PIPESTATUS[0]} (0: el paso 6 dejó la tabla sin índice, así que esta aplicación es limpia)"
$PSQL -c "select 'indice vivo = ' || count(*) FROM pg_indexes WHERE indexname='ux_proyectos_usuario_sujeto_ruta_activo';" | sed 's/^/      /'
