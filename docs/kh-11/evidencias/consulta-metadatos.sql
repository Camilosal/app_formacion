-- Solo catálogos y nombres de migraciones; no consulta filas de negocio.
-- Ejecutar con default_transaction_read_only=on y statement_timeout limitado.
SELECT jsonb_build_object(
  'captured_at', now(),
  'database', current_database(),
  'transaction_read_only', current_setting('transaction_read_only'),
  'server_version', current_setting('server_version'),
  'extensions', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', extname, 'version', extversion) ORDER BY extname) FROM pg_extension), '[]'::jsonb),
  'tables', COALESCE((SELECT jsonb_agg(jsonb_build_object('schema', n.nspname, 'name', c.relname, 'kind', c.relkind) ORDER BY n.nspname, c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind IN ('r','p') AND n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%'), '[]'::jsonb),
  'columns', COALESCE((SELECT jsonb_agg(jsonb_build_object('schema', table_schema, 'table', table_name, 'column', column_name, 'type', data_type, 'nullable', is_nullable, 'ordinal', ordinal_position) ORDER BY table_schema,table_name,ordinal_position) FROM information_schema.columns WHERE table_schema NOT IN ('pg_catalog','information_schema') AND table_schema NOT LIKE 'pg_toast%'), '[]'::jsonb),
  'constraints', COALESCE((SELECT jsonb_agg(jsonb_build_object('schema', n.nspname, 'table', c.relname, 'name', k.conname, 'type', k.contype, 'definition', pg_get_constraintdef(k.oid)) ORDER BY n.nspname,c.relname,k.conname) FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema') AND n.nspname NOT LIKE 'pg_toast%'), '[]'::jsonb),
  'indexes', COALESCE((SELECT jsonb_agg(jsonb_build_object('schema', schemaname, 'table', tablename, 'name', indexname, 'definition', indexdef) ORDER BY schemaname,tablename,indexname) FROM pg_indexes WHERE schemaname NOT IN ('pg_catalog','information_schema') AND schemaname NOT LIKE 'pg_toast%'), '[]'::jsonb),
  'strapi_migrations', COALESCE((SELECT jsonb_agg(jsonb_build_object('name',name,'time',time) ORDER BY name) FROM public.strapi_migrations), '[]'::jsonb),
  'strapi_migrations_internal', COALESCE((SELECT jsonb_agg(jsonb_build_object('name',name,'time',time) ORDER BY name) FROM public.strapi_migrations_internal), '[]'::jsonb)
)::text;
