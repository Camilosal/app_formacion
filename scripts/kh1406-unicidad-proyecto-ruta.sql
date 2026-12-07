-- KH-14.2 I0.6 (P6, riesgo R-I05-02) — Unicidad de proyectos de ruta entre instancias del BFF.
--
-- El dominio ya era "un proyecto por (estudiante, ruta)": `iniciar_ruta` busca por (subject_key,
-- ruta_conocimiento) sin filtrar estado antes de crear. Lo que faltaba era la garantía en la base,
-- que es el único punto de acuerdo entre las réplicas de `formacion_app`.
--
-- Por qué una expresión sobre metadata_json y no una columna nueva: en Strapi v5 la relación
-- `ruta_conocimiento` vive en `proyectos_usuario_ruta_conocimiento_lnk`, así que (subject_key, ruta)
-- no puede expresarse como índice plano sin tocar el modelo de datos. `metadata_json` sí es una
-- columna jsonb real de `proyectos_usuario` y `iniciar_ruta` escribe siempre `ruta_slug` en ella.
--
-- Coste y bloqueo: con la tabla vacía (estado verificado en producción el 2026-12-07) el índice se
-- crea en milisegundos. Se usa CREATE UNIQUE INDEX a secas dentro de transacción; si llegara a
-- haber filas, sustituir por CREATE UNIQUE INDEX CONCURRENTLY fuera de BEGIN (no bloquea escritura,
-- pero no puede ir dentro de un bloque transaccional).
--
-- Ejecutar con ON_ERROR_STOP. El bloque de precondiciones aborta sin efectos si algo difiere de lo
-- verificado; ante cualquier duda, ROLLBACK.

BEGIN;

-- ── Precondiciones ───────────────────────────────────────────────────────────
DO $$
DECLARE
  duplicados integer;
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE tablename = 'proyectos_usuario' AND indexname = 'ux_proyectos_usuario_sujeto_ruta_activo'
  ) THEN
    RAISE EXCEPTION 'El índice ya existe; esta migración no es idempotente a propósito (revisar antes de recrear)';
  END IF;

  -- `subject_key` es la identidad del portal (usr:<id>). Una fila sin subject_key o sin ruta_slug
  -- no puede participar en la unicidad y queda fuera del índice parcial.
  IF EXISTS (
    SELECT 1 FROM proyectos_usuario
    WHERE estado = 'activo' AND metadata_json ? 'ruta_slug'
      AND (subject_key IS NULL OR btrim(subject_key) = '' OR btrim(metadata_json->>'ruta_slug') = '')
  ) THEN
    RAISE EXCEPTION 'Hay proyectos activos de ruta sin subject_key/ruta_slug; normalizar antes de indexar';
  END IF;

  SELECT count(*) INTO duplicados FROM (
    SELECT subject_key, metadata_json->>'ruta_slug' AS ruta_slug, count(*) AS n
    FROM proyectos_usuario
    WHERE estado = 'activo' AND metadata_json ? 'ruta_slug'
    GROUP BY 1, 2 HAVING count(*) > 1
  ) d;
  IF duplicados > 0 THEN
    RAISE EXCEPTION 'Duplicados preexistentes: % pares (estudiante, ruta) activos. Decidir cuál conserva el recorrido antes de indexar', duplicados;
  END IF;
END $$;

-- ── Migración ────────────────────────────────────────────────────────────────
CREATE UNIQUE INDEX ux_proyectos_usuario_sujeto_ruta_activo
  ON proyectos_usuario (subject_key, (metadata_json->>'ruta_slug'))
  WHERE estado = 'activo' AND metadata_json ? 'ruta_slug';

-- ── Comprobación ─────────────────────────────────────────────────────────────
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
    WHERE c.relname = 'ux_proyectos_usuario_sujeto_ruta_activo' AND i.indisunique AND i.indisvalid
  ) THEN
    RAISE EXCEPTION 'El índice no quedó único y válido';
  END IF;
END $$;

COMMIT;

-- ── Rollback (KH-14.2: la reversión es quitar la restricción, no borrar datos) ─
-- DROP INDEX IF EXISTS ux_proyectos_usuario_sujeto_ruta_activo;
--
-- Nada más que deshacer: `deriveRouteProjectCode` vive solo en el BFF y reutiliza el UNIQUE ya
-- existente sobre `codigo` (`ux_proyectos_usuario_codigo`), que esta migración no modifica.
