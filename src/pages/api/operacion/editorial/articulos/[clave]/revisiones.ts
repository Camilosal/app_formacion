import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES, buildNuevaRevision, buildAuditEntry } from '../../../../../../lib/kh13-editorial-core.mjs';
import { strapiCreate, strapiFetch } from '../../../../../../lib/strapi';

/**
 * Carrera perdida (RH-13-08): dos POST concurrentes leen el máximo con `sort: 'numero:desc'`
 * (líneas 46-51) y derivan el MISMO `numero` por la vía max+1; la perdedora choca contra el
 * índice UNIQUE `uq_revisiones_articulo_numero` (strapi/src/index.ts:72-74). `strapiCreate` arma
 * el mensaje con el cuerpo de la respuesta (src/lib/strapi.ts:111-113, recortado a 250 caracteres),
 * así que
 * cuando Strapi incluye el texto de PostgreSQL la firma es reconocible aquí.
 *
 * Se traduce al 409 canónico del ciclo — el mismo `code` que produce `checkConcurrency`
 * (src/lib/kh13-editorial-core.mjs:73-79; la cadena no está exportada como constante, se
 * reutiliza tal cual) — y se registra la causa, porque el 500 no la dejaba a la vista del
 * operador. Ningún otro error se degrada: sin firma, la ruta sigue respondiendo 500 igual
 * que antes. Sin reintentos: un 409 honesto es preferible a reescribir.
 *
 * LÍMITE MEDIDO (f1-lab-report.md §3-§8, imagen candidata + PostgreSQL 16): por el handler real
 * compilado del BFF, 0 de 5 carreras produjeron 409; la perdedora llega como 500 con el cuerpo
 * exacto {"data":null,"error":{"status":500,"name":"InternalServerError","message":"Internal Server Error"}}
 * — sin la firma de PostgreSQL ni el nombre del índice. La redacción NO depende de `NODE_ENV`:
 * `@strapi/core/dist/services/errors.js:66-75` → `http-errors/index.js:94` fija
 * `expose = status < 500` y una sonda dentro de la imagen redacta igual en `development`. La causa
 * vive en el log del contenedor de Strapi: 5 líneas `error:` nombrando `uq_revisiones_articulo_numero`,
 * por la rama `@strapi/core/dist/middlewares/errors.js:35-36` (`strapi.log.error` +
 * `formatInternalError`) y no por la de `isDatabaseInputError` (`:29`). Quién garantiza la integridad
 * es el índice UNIQUE — 1 fila por `(articulo, numero)` y 0 duplicados en la base —, no este bloque:
 * aquí se traduce best-effort una firma que hoy nunca llega, y se conserva como defensa en profundidad
 * por si algún día Strapi señala el 23505 con un 4xx que la lleve. El texto no se inventa: ver
 * docs/kh-13/14-runbook §3.5.
 */
const FIRMA_DUPLICADO = /duplicate key value violates unique constraint|uq_revisiones_articulo_numero/i;

function esViolacionDeUnicidad(err: any): boolean {
  return FIRMA_DUPLICADO.test(String(err?.message || ''));
}

export const POST: APIRoute = async ({ request, params }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.CREATE_DRAFT);
  if (denied) return denied;
  const clave = String(params.clave || '').trim().toUpperCase();
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return opJson({ ok: false, error: 'JSON inválido' }, 400); }
  try {
    const arts = await strapiFetch('articulos-editoriales', { filters: { clave } });
    const art: any = arts.data?.[0];
    if (!art) return opJson({ ok: false, error: 'Artículo no encontrado' }, 404);
    // Secuencia por MÁXIMO, no por conteo: la lista trae página de 50 y el conteo
    // reproduciría un numero ya usado (unique (articulo, numero), spec §2.2).
    const ultimas = await strapiFetch('revisiones-articulo', {
      filters: { articulo_document_id: art.documentId },
      sort: 'numero:desc',
      pagination: { page: 1, pageSize: 1 },
    });
    const numero = (Number(ultimas.data?.[0]?.numero) || 0) + 1;
    const built = buildNuevaRevision({
      articuloClave: clave, numero, titulo: body.titulo || art.titulo,
      resumen: body.resumen, cuerpo: body.cuerpo, autorUsername: auth.session.username,
    });
    if (!built.ok) return opJson({ ok: false, error: built.error }, built.status);
    const created = await strapiCreate('revisiones-articulo', {
      ...built.data, articulo: art.documentId, articulo_document_id: art.documentId,
      fuentes_json: body.fuentes_json || null,
    });
    await strapiCreate('registros-editoriales', buildAuditEntry({
      accion: 'creacion_revision', actorUsername: auth.session.username,
      actorRole: auth.session.role, clave, estadoAnterior: null, estadoNuevo: 'borrador',
      motivo: body.motivo || null, metadata: { numero, lock_version: 0 },
    }));
    return opJson({ ok: true, data: created.data }, 201);
  } catch (err: any) {
    if (esViolacionDeUnicidad(err)) {
      // El mensaje crudo va al log (recortado) y nunca al cliente.
      console.error('[kh13][revisiones] carrera perdida contra uq_revisiones_articulo_numero', {
        clave,
        error: String(err?.message || err).slice(0, 500),
      });
      return opJson({
        ok: false,
        error: 'El documento cambió desde tu última lectura. Recarga y reintenta.',
        code: 'conflicto_concurrencia',
      }, 409);
    }
    return opJson({ ok: false, error: err?.message || 'Error creando revisión' }, 500);
  }
};
