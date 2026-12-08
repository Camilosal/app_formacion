import { randomBytes } from 'node:crypto';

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
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_microlecciones_contextuales_canonical_key
       ON microlecciones_contextuales (canonical_key)
       WHERE canonical_key IS NOT NULL AND published_at IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_insignias_emitidas_codigo
       ON insignias_emitidas (codigo_verificacion)
       WHERE codigo_verificacion IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_insignias_emitidas_subject_insignia
       ON insignias_emitidas (subject_key, insignia_codigo)
       WHERE subject_key IS NOT NULL AND insignia_codigo IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_articulos_editoriales_clave
       ON articulos_editoriales (clave)
       WHERE clave IS NOT NULL`,
      // VE-01 (KH-13.1-R1): unicidad por IDENTIDAD canónica (AY-01 y AY-001 son la
      // misma fila lógica). La columna la mantiene el lifecycle del artículo.
      // Producción tiene cero filas en estas tablas: no hace falta backfill.
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_articulos_editoriales_clave_canonica
       ON articulos_editoriales (clave_canonica)
       WHERE clave_canonica IS NOT NULL`,
      // VE-02 (KH-13.1-R1): el slug es único POR FAMILIA, no global. Dos piezas de familias
      // distintas pueden llamarse igual y se sirven en rutas distintas (INS-07 → /nosotros/…,
      // GLO-26 → /ayuda/glosario/…, ambas «Laboratorio vivo»). Strapi no expresa unicidad
      // compuesta en schema.json, así que la sostiene este índice — mismo criterio que
      // uq_revisiones_articulo_unica_vigente. El atributo es string y no uid porque el uid de
      // Strapi se valida como único GLOBAL aunque se declare lo contrario (entity-validator).
      // Sin comillas invertidas en este bloque: el test cosecha los literales del arreglo
      // partiendo por ese carácter, y un comentario que lo use desalinea la cosecha.
      `CREATE UNIQUE INDEX IF NOT EXISTS ux_articulos_editoriales_familia_slug
       ON articulos_editoriales (familia, slug)
       WHERE familia IS NOT NULL AND slug IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_revisiones_articulo_numero
       ON revisiones_articulo (articulo_document_id, numero)
       WHERE articulo_document_id IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS uq_revisiones_articulo_unica_vigente
       ON revisiones_articulo (articulo_document_id)
       WHERE es_vigente = true AND articulo_document_id IS NOT NULL`,
      // T02 (KH-13.1-R1): trigger de inmutabilidad a nivel de base de datos.
      // Las revisiones publicadas o aprobadas con sello son inmutables incluso por SQL crudo.
      // Inmutable protege el CONTENIDO y la identidad, no el estado: ARTICLE_TRANSITIONS
      // (src/lib/kh13-editorial-core.mjs) declara aprobada-a-publicada y publicada/aprobada-a-archivada,
      // y una guarda que lea ese avance como mutación bloquea la publicación. MEDIDO: con la versión
      // anterior el PUBLISH real moría en 500 (el mismo RAISE de abajo, con estado aprobada y su digest)
      // y publicada-a-archivada también era imposible. Quedan dos condiciones: contenido e identidad
      // congelados, y desde un estado sellado solo se avanza a publicada o archivada; rebobinar a
      // borrador o en_revision, y borrar, siguen bloqueados.
      // T02-R: archivada entra al predicado. Sin ella, la fila recién archivada admitía por SQL crudo
      // cambiar cuerpo y dejar digest en NULL (MEDIDO: dos UPDATE 1 y el sello borrado), que es
      // exactamente el agujero que el sello existe para cerrar. Como el flujo no declara aristas
      // salientes desde archivada, ese estado además es terminal: ni contenido ni estado se mueven ya.
      // Se suman digest, numero y articulo_document_id a la lista protegida: la versión anterior no
      // cubría el digest, así que una fila publicada podía quedarse sin sello (digest = NULL) sin tocar
      // el cuerpo, que es justo el agujero que el sello existe para cerrar.
      // Sin comillas invertidas en este bloque: el test cosecha los literales del arreglo partiendo
      // por ese carácter y un comentario que los use desalinea la cosecha.
      `CREATE OR REPLACE FUNCTION fn_revision_inmutable_guard() RETURNS TRIGGER AS $$
       BEGIN
         IF TG_OP = 'UPDATE' THEN
           IF (OLD.estado = 'publicada') OR (OLD.estado = 'archivada') OR (OLD.estado = 'aprobada' AND OLD.digest IS NOT NULL AND OLD.digest <> '') THEN
             IF NEW.cuerpo IS DISTINCT FROM OLD.cuerpo OR NEW.titulo IS DISTINCT FROM OLD.titulo OR NEW.resumen IS DISTINCT FROM OLD.resumen OR NEW.fuentes_json IS DISTINCT FROM OLD.fuentes_json OR NEW.digest IS DISTINCT FROM OLD.digest OR NEW.numero IS DISTINCT FROM OLD.numero OR NEW.articulo_document_id IS DISTINCT FROM OLD.articulo_document_id THEN
               RAISE EXCEPTION 'Las revisiones publicadas/archivadas/aprobadas con digest son inmutables (estado: %, digest: %)', OLD.estado, OLD.digest;
             END IF;
             IF NEW.estado IS DISTINCT FROM OLD.estado THEN
               IF OLD.estado = 'archivada' THEN
                 RAISE EXCEPTION 'La revisión archivada es terminal: ARTICLE_TRANSITIONS no declara ninguna arista saliente desde archivada.';
               END IF;
               IF NEW.estado NOT IN ('publicada', 'archivada') THEN
                 RAISE EXCEPTION 'La revisión (estado: %) solo puede avanzar a publicada o archivada; el flujo no declara otra arista saliente.', OLD.estado;
               END IF;
             END IF;
           END IF;
         ELSIF TG_OP = 'DELETE' THEN
           IF (OLD.estado = 'publicada') OR (OLD.estado = 'archivada') OR (OLD.estado = 'aprobada' AND OLD.digest IS NOT NULL AND OLD.digest <> '') THEN
             RAISE EXCEPTION 'Las revisiones publicadas/archivadas/aprobadas con digest son inmutables (estado: %, digest: %)', OLD.estado, OLD.digest;
           END IF;
         END IF;
         RETURN COALESCE(NEW, OLD);
       END;
       $$ LANGUAGE plpgsql`,
      `DROP TRIGGER IF EXISTS trg_revision_inmutable_guard ON revisiones_articulo`,
      `CREATE TRIGGER trg_revision_inmutable_guard
       BEFORE UPDATE OR DELETE ON revisiones_articulo
       FOR EACH ROW EXECUTE FUNCTION fn_revision_inmutable_guard()`,
      `DO $$
       BEGIN
         ALTER TABLE relaciones_recurso
         ADD CONSTRAINT chk_relaciones_recurso_no_self
         CHECK (origen_document_id IS NULL OR destino_document_id IS NULL OR origen_document_id <> destino_document_id);
       EXCEPTION
         WHEN duplicate_object THEN NULL;
       END $$`,
    ];

    // VE-01: el índice de identidad canónica es crítico — sin él, `AY-01` y `AY-001`
    // pueden coexistir como dos documentos y su fallo NO se degrada a un warn silencioso.
    const ddlCriticas = [/ux_articulos_editoriales_clave_canonica(?!\w)/];
    const esDdlCritica = (sql: string) => ddlCriticas.some((re) => re.test(sql));
    // R1/Important-3: las sentencias secundarias se intentan PRIMERO y la crítica AL FINAL,
    // y el aborto se lanza al acumular el fallo, nunca en mitad del bucle. Así un entorno
    // degradado pero arranqueable — `relation "articulos_editoriales" does not exist`, medido
    // en E-13E-19 — no deja sin aplicar los otros DDL de KH-13 (los dos uq_revisiones_articulo_*
    // y el CHECK de relaciones_recurso). En ambos casos se lanza al terminar, de modo que un
    // duplicado real sigue abortando el arranque.
    // R1/Minor-7 (KH-13.1-R1): la frase que había aquí —«no se distingue unicidad imposible por
    // datos duplicados de falta la tabla: el error llega envuelto por knex»— era FALSA y así queda
    // rectificada sin borrar el hecho operativo. MEDIDO en el laboratorio (scripts/kh13r1-lab-pg.mjs
    // · D7, Strapi del repositorio + PostgreSQL 16 sobre el esquema sincronizado): los códigos de
    // `pg` atraviesan knex intactos — `err.code === '23505'` en el duplicado de identidad y
    // `err.code === '42P01'` en la relación ausente—, de modo que SÍ se pueden distinguir, y el
    // 23505 nombra el índice real que crean las sentencias de abajo. Lo que NO cambia es la
    // DECISIÓN: esta rama sigue degradando a warn por igual y la crítica sigue abortando al final,
    // porque distinguir sin aún haber decidido una política de remediación (RH del ciclo) solo
    // añade una bifurcación sin dueño. Dicho con el código en la mano: se puede distinguir, no se
    // distingue todavía.
    for (const sql of ddlStatements.filter((s) => !esDdlCritica(s))) {
      try {
        await knex.raw(sql);
      } catch (err: any) {
        strapi.log.warn(`[kh-02 bootstrap] DDL omitido o pendiente: ${err?.message || err}`);
      }
    }
    const erroresCriticosDdl: any[] = [];
    for (const sql of ddlStatements.filter((s) => esDdlCritica(s))) {
      try {
        await knex.raw(sql);
      } catch (err: any) {
        strapi.log.error(
          `[kh-13 bootstrap] DDL CRÍTICO falló: la unicidad canónica de articulos_editoriales queda sin garantizar. ${err?.message || err}`,
        );
        erroresCriticosDdl.push(err);
      }
    }
    if (erroresCriticosDdl.length > 0) {
      const err = erroresCriticosDdl[0];
      throw err;
    }

    const tokenActionGrants = [
      {
        baseAction: 'api::version-recurso.version-recurso.update',
        customAction: 'api::version-recurso.version-recurso.promoverVigente',
      },
      {
        baseAction: 'api::revision-articulo.revision-articulo.update',
        customAction: 'api::revision-articulo.revision-articulo.promoverVigenteArticulo',
      },
      {
        baseAction: 'api::revision-articulo.revision-articulo.update',
        customAction: 'api::revision-articulo.revision-articulo.aplicarTransicion',
      },
      ...['find', 'findOne', 'create', 'update', 'delete'].map((op) => ({
        baseAction: 'api::leccion.leccion.update',
        customAction: `api::microleccion-contextual.microleccion-contextual.${op}`,
      })),
      ...['find', 'findOne', 'create', 'update', 'delete', 'otorgar', 'operar'].map((op) => ({
        baseAction: 'api::concesion-acceso.concesion-acceso.update',
        customAction: `api::derecho-acompanamiento.derecho-acompanamiento.${op}`,
      })),
      ...['find', 'findOne', 'create', 'update', 'delete'].map((op) => ({
        baseAction: 'api::concesion-acceso.concesion-acceso.update',
        customAction: `api::movimiento-derecho.movimiento-derecho.${op}`,
      })),
      ...['find', 'findOne', 'create', 'update', 'delete'].map((op) => ({
        baseAction: 'api::recurso-conocimiento.recurso-conocimiento.update',
        customAction: `api::habilitacion-especialista.habilitacion-especialista.${op}`,
      })),
      ...['find', 'findOne', 'create', 'update', 'delete'].map((op) => ({
        baseAction: 'api::recurso-conocimiento.recurso-conocimiento.update',
        customAction: `api::expediente-acompanamiento.expediente-acompanamiento.${op}`,
      })),
      ...['find', 'findOne', 'create', 'update', 'delete'].map((op) => ({
        baseAction: 'api::leccion.leccion.update',
        customAction: `api::insignia-emitida.insignia-emitida.${op}`,
      })),
    ];

    for (const { baseAction, customAction } of tokenActionGrants) {
      try {
        const eligibleTokens = await knex('strapi_api_tokens as t')
          .select('t.id', 't.name')
          .where('t.type', 'custom')
          .whereExists(function (this: any) {
            this.select(knex.raw('1'))
              .from('strapi_api_token_permissions_token_lnk as lnk')
              .join('strapi_api_token_permissions as p', 'p.id', 'lnk.api_token_permission_id')
              .whereRaw('lnk.api_token_id = t.id')
              .where('p.action', baseAction);
          })
          .whereNotExists(function (this: any) {
            this.select(knex.raw('1'))
              .from('strapi_api_token_permissions_token_lnk as lnk')
              .join('strapi_api_token_permissions as p', 'p.id', 'lnk.api_token_permission_id')
              .whereRaw('lnk.api_token_id = t.id')
              .where('p.action', customAction);
          });

        for (const token of eligibleTokens) {
          const now = new Date();
          await knex.transaction(async (trx: any) => {
            const maxRow = await trx('strapi_api_token_permissions_token_lnk')
              .where('api_token_id', token.id)
              .max('api_token_permission_ord as max_ord')
              .first();
            const nextOrd = Number(maxRow?.max_ord || 0) + 1;
            const inserted = await trx('strapi_api_token_permissions')
              .insert({
                document_id: randomBytes(12).toString('hex'),
                action: customAction,
                created_at: now,
                updated_at: now,
                published_at: now,
              })
              .returning(['id']);
            const permId = inserted?.[0]?.id;
            if (permId) {
              await trx('strapi_api_token_permissions_token_lnk').insert({
                api_token_permission_id: permId,
                api_token_id: token.id,
                api_token_permission_ord: nextOrd,
              });
            }
          });
          strapi.log.info(`[kh-02 bootstrap] Granted ${customAction} to custom API token id=${token.id}`);
        }
      } catch (err: any) {
        strapi.log.warn(`[kh-02 bootstrap] No se pudo sincronizar permiso ${customAction}: ${err?.message || err}`);
      }
    }
  },
};
