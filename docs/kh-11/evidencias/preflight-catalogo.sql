-- Solo estados y conteos agregados por document_id; no devuelve IDs ni datos personales.
WITH por_documento AS (
  SELECT document_id, min(coalesce(estado_editorial, '[nulo]')) AS estado,
         count(DISTINCT coalesce(estado_editorial, '[nulo]')) AS estados
  FROM public.recursos_conocimiento
  GROUP BY document_id
)
SELECT 'estado=' || estado || ' documentos=' || count(*)
FROM por_documento WHERE estados = 1
GROUP BY estado ORDER BY estado;
WITH por_documento AS (
  SELECT document_id, count(DISTINCT coalesce(estado_editorial, '[nulo]')) AS estados
  FROM public.recursos_conocimiento
  GROUP BY document_id
)
SELECT 'documentos_con_estados_distintos=' || count(*) FROM por_documento WHERE estados > 1;
SELECT 'filas_document_id_nulo=' || count(*) FROM public.recursos_conocimiento WHERE document_id IS NULL;
