-- Actualiza la marca visible en las filas publicadas y sus borradores.
-- Los identificadores relacionales, URL y valores de integración conservan su valor.
BEGIN;

DO $$
DECLARE
  target record;
  old_name constant text := '\m(App IwaGranja|App Gallinero|El Gallinero|IwaGranja|Iwa Granja)\M';
BEGIN
  FOR target IN
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND data_type IN ('text', 'character varying')
      AND (table_name, column_name) IN (
        ('marcas_origen', 'nombre'), ('marcas_origen', 'descripcion'),
        ('programas', 'titulo'), ('programas', 'subtitulo'), ('programas', 'descripcion_corta'), ('programas', 'descripcion'),
        ('recursos_conocimiento', 'titulo'), ('recursos_conocimiento', 'subtitulo'),
        ('recursos_conocimiento', 'resumen'), ('recursos_conocimiento', 'descripcion'),
        ('versiones_recurso', 'titulo_version'), ('versiones_recurso', 'changelog'),
        ('modulos', 'titulo'), ('modulos', 'descripcion'), ('lecciones', 'titulo'),
        ('ofertas_comerciales', 'titulo'), ('ediciones_cohortes', 'titulo'), ('microlecciones_contextuales', 'titulo'),
        ('components_leccion_texto_enriquecidos', 'titulo'), ('components_leccion_texto_enriquecidos', 'contenido'),
        ('components_leccion_referencia_externas', 'titulo'), ('components_leccion_referencia_externas', 'resumen')
      )
  LOOP
    EXECUTE format(
      'UPDATE public.%I SET %I = regexp_replace(%I, $1, $2, ''g'') WHERE %I ~ $1',
      target.table_name, target.column_name, target.column_name, target.column_name
    ) USING old_name, 'BioCorral';
  END LOOP;
END $$;

UPDATE public.marcas_origen SET nombre = 'BioCorral'
WHERE slug = 'app_iwagranja' AND nombre IS DISTINCT FROM 'BioCorral';

COMMIT;
