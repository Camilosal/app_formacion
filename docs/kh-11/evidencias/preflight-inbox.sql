-- Solo conteos agregados; ningún identificador o dato personal se devuelve.
SELECT 'inbox_claves_duplicadas=' || count(*) FROM (
  SELECT event_id FROM public.eventos_inbox WHERE event_id IS NOT NULL GROUP BY event_id HAVING count(*) > 1
) q;
SELECT 'inbox_ids_nulos=' || count(*) FROM public.eventos_inbox WHERE event_id IS NULL;
SELECT 'concesiones_dedup_nulo=' || count(*) FROM public.concesiones_acceso WHERE origin_dedup_key IS NULL;
