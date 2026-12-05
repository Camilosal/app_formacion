-- Agregados por origen; no devuelve slugs, nombres de personas ni referencias.
WITH grupos AS (
 SELECT origen, origen_slug, count(DISTINCT document_id) AS docs,
 count(DISTINCT document_id) FILTER (WHERE activo IS TRUE AND estado_publicacion='publicado') AS activos,
 count(DISTINCT document_id) FILTER (WHERE COALESCE(metadata::jsonb,'{}'::jsonb) ? 'formacion_recurso_slug') AS formacion,
 count(DISTINCT document_id) FILTER (WHERE activo IS TRUE AND estado_publicacion='publicado' AND COALESCE(metadata::jsonb,'{}'::jsonb) ? 'formacion_recurso_slug') AS formacion_activos
 FROM public.recursos_reservables WHERE origen IS NOT NULL AND origen_slug IS NOT NULL
 GROUP BY origen,origen_slug HAVING count(DISTINCT document_id)>1
)
SELECT 'origen=' || origen || ' grupos=' || count(*) || ' grupos_con_dos_activos=' || count(*) FILTER (WHERE activos>1) || ' grupos_con_formacion=' || count(*) FILTER (WHERE formacion>0) || ' grupos_formacion_dos_activos=' || count(*) FILTER (WHERE formacion_activos>1)
FROM grupos GROUP BY origen ORDER BY origen;
SELECT 'pago_eventos_ids_nulos=' || count(*) FROM public.pago_eventos WHERE event_id IS NULL;
