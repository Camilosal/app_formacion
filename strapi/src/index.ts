export default {
  register() { },
  async bootstrap({ strapi }: { strapi: any }) {
    const knex = strapi?.db?.connection;
    if (!knex) return;

    const ddlStatements = [
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_versiones_recurso_unica_vigente
       ON versiones_recurso (recurso_document_id)
       WHERE es_vigente = true AND recurso_document_id IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_versiones_recurso_semver
       ON versiones_recurso (recurso_document_id, semver)
       WHERE recurso_document_id IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_relaciones_recurso_triple
       ON relaciones_recurso (origen_document_id, destino_document_id, tipo_relacion)
       WHERE origen_document_id IS NOT NULL AND destino_document_id IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_concesiones_acceso_dedup
       ON concesiones_acceso (origin_dedup_key)
       WHERE origin_dedup_key IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_estudiantes_subject_key
       ON estudiantes (subject_key)
       WHERE subject_key IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_colecciones_usuario_subject_slug
       ON colecciones_usuario (subject_key, slug)
       WHERE subject_key IS NOT NULL AND slug IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_proyectos_usuario_codigo
       ON proyectos_usuario (codigo)
       WHERE codigo IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_hitos_proyecto_codigo
       ON hitos_proyecto (codigo)
       WHERE codigo IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_eventos_aprendizaje_event_id
       ON eventos_aprendizaje (event_id)
       WHERE event_id IS NOT NULL`,
      `CREATE INDEX IF NOT EXISTS idx_eventos_aprendizaje_actor_verb
       ON eventos_aprendizaje (actor_subject_key, verb, occurred_at DESC)
       WHERE actor_subject_key IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_perfiles_productores_codigo
       ON perfiles_productores (codigo)
       WHERE codigo IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_perfiles_productores_slug
       ON perfiles_productores (slug)
       WHERE slug IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_licencias_institucionales_codigo
       ON licencias_institucionales (codigo)
       WHERE codigo IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_licencias_institucionales_codigo_hash
       ON licencias_institucionales (codigo_redencion_hash)
       WHERE codigo_redencion_hash IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_contribuciones_comunidad_codigo
       ON contribuciones_comunidad (codigo)
       WHERE codigo IS NOT NULL`,
      `CREATE INDEX IF NOT EXISTS idx_contribuciones_comunidad_estado_fecha
       ON contribuciones_comunidad (estado_moderacion, created_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_marcas_origen_reservas_aliado
       ON marcas_origen (reservas_aliado_id)
       WHERE reservas_aliado_id IS NOT NULL`,
      `DO $$
       BEGIN
         ALTER TABLE relaciones_recurso
         ADD CONSTRAINT chk_relaciones_recurso_no_self
         CHECK (origen_document_id IS NULL OR destino_document_id IS NULL OR origen_document_id <> destino_document_id);
       EXCEPTION
         WHEN duplicate_object THEN NULL;
       END $$`,
    ];

    for (const sql of ddlStatements) {
      try {
        await knex.raw(sql);
      } catch (err: any) {
        strapi.log.warn(`[kh-02 bootstrap] DDL omitido o pendiente: ${err?.message || err}`);
      }
    }
  },
};
