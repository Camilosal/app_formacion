import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES, buildNuevaRevision, buildAuditEntry, esViolacionDeIndiceUnico } from '../../../../../../lib/kh13-editorial-core.mjs';
import { canonizarClaveEditorial } from '../../../../../../lib/kh13-editorial-taxonomia.mjs';
import { strapiCreate, strapiFetch } from '../../../../../../lib/strapi';

/**
 * Carrera perdida (RH-13-08): dos POST concurrentes leen el máximo con `sort: 'numero:desc'` (el
 * `strapiFetch` de `revisiones-articulo` más abajo) y derivan el MISMO `numero` por la vía max+1; la
 * perdedora choca contra el índice UNIQUE `uq_revisiones_articulo_numero` (strapi/src/index.ts:72-74).
 * `strapiCreate` arma el mensaje con el cuerpo de la respuesta
 * (src/lib/strapi.ts:111-113, recortado a 250 caracteres), así que cuando Strapi incluye el texto de
 * PostgreSQL la firma es reconocible aquí.
 *
 * Se traduce al 409 canónico del ciclo — el mismo `code` que produce `checkConcurrency`
 * (src/lib/kh13-editorial-core.mjs:73-79; la cadena no está exportada como constante, se
 * reutiliza tal cual) — y se registra la causa, porque el 500 no la dejaba a la vista del
 * operador. Ningún otro error se degrada: sin firma, la ruta sigue respondiendo 500 igual
 * que antes. Sin reintentos: un 409 honesto es preferible a reescribir.
 *
 * LÍMITE MEDIDO (f1-lab-report.md §3, §4, §5 y §8; imagen candidata + PostgreSQL 16). Por el handler
 * real compilado del BFF se lanzaron 3 carreras (E4 y E6 x2, más la variante E5 con solapamiento
 * forzado) y 0 produjeron 409: las tres salieron por el `catch` de esta ruta como 500 con el sobre
 * `opJson` — nunca con la firma. El literal
 * `{"data":null,"error":{"status":500,"name":"InternalServerError","message":"Internal Server Error"}}`
 * es la respuesta que **Strapi** da a su llamador (§3 E2/E3, §4), no lo que esta ruta entrega: el
 * cliente del BFF ve `{"ok":false,"error":…}` con el `err.message` que arma `strapiCreate` — en E6 el
 * eco del 500 redactado, y en E4 el mensaje español del lifecycle cuando la temporización hace que
 * pare el `SELECT` de la app antes que el índice. El "5" de otros párrafos es el recuento de
 * perdedoras de **nivel PG en todo el run** (§5), incluidas 2 obtenidas por el camino corto sin pasar
 * por este handler; no son 5 carreras medidas por el BFF. La redacción NO depende de `NODE_ENV`:
 * `@strapi/core/dist/services/errors.js:66-75` → `http-errors/index.js:94` fija
 * `expose = status < 500` y una sonda dentro de la imagen redacta igual en `development` que en
 * `production` (§8). La causa vive en el log del contenedor de Strapi: 5 líneas `error:` nombrando
 * `uq_revisiones_articulo_numero`, por la rama `@strapi/core/dist/middlewares/errors.js:35-36`
 * (`strapi.log.error` + `formatInternalError`) y no por la de `isDatabaseInputError` (`:29`). Quién
 * garantiza la integridad es el índice UNIQUE — 1 fila por `(articulo, numero)` y 0 duplicados en la
 * base (§6) —, no este bloque: aquí se traduce best-effort una firma que hoy nunca llega, y se conserva
 * como defensa en profundidad por si algún día Strapi señala el 23505 con un 4xx que la lleve. Por la
 * misma razón el `console.error('[kh13][revisiones] carrera perdida …')` de abajo no apareció en el
 * stderr de ninguna corrida medida (§3 E4-E6, §9): vive dentro de la rama que exige la firma, así que
 * en un incidente hay que ir al log de Strapi, no al de Astro. Ver docs/kh-13/14-runbook §3.5.
 */
const INDICE_CARRERA_PERDIDA = 'uq_revisiones_articulo_numero';

function esViolacionDeUnicidad(err: any): boolean {
  // R1/Minor-6 + R1/Important-5 (KH-13.1-R1): el helper ya no está copiado aquí con la firma
  // genérica; vive en src/lib/kh13-editorial-core.mjs y casa por NOMBRE de índice, de modo que un
  // duplicado de otro UNIQUE del INSERT no pueda disfrazarse de carrera perdida.
  return esViolacionDeIndiceUnico(err, INDICE_CARRERA_PERDIDA);
}

export const POST: APIRoute = async ({ request, params }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.CREATE_DRAFT);
  if (denied) return denied;
  const clavePedido = String(params.clave || '').trim().toUpperCase();
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return opJson({ ok: false, error: 'JSON inválido' }, 400); }
  try {
    let arts = await strapiFetch('articulos-editoriales', { filters: { clave: clavePedido } });
    let art: any = arts.data?.[0];
    // VE-01: sin coincidencia exacta, buscar por identidad canónica para no desdoblar el
    // documento. R1/Minor-2: la vuelta corre también cuando la grafía pedida ya es canónica
    // (`AY-042` sobre la fila `AY-42`); la condición `canon !== clave` dejaba ese caso en 404.
    // R1/Minor-8: el `.catch` mantiene el 404 que había antes del fallback. Si el Strapi en marcha
    // aún no tiene la columna (ventana de despliegue, el `find` por un atributo inexistente falla),
    // `strapiFetch` lanza (src/lib/strapi.ts:74-77) y el `catch` de la ruta lo convertía en un 500
    // donde siempre hubo 404: un recurso inexistente no puede volverse «error del servidor».
    const canon = canonizarClaveEditorial(clavePedido);
    if (!art && canon) {
      arts = await strapiFetch('articulos-editoriales', { filters: { clave_canonica: canon } })
        .catch(() => ({ data: [] as Array<Record<string, any>> }));
      art = arts.data?.[0];
    }
    if (!art) return opJson({ ok: false, error: 'Artículo no encontrado' }, 404);
    // R1/Important-1: la bitácora y la revisión se escriben con la forma externa ALMACENADA
    // (`art.clave`), no con la grafía del llamante. Un `POST /articulos/AY-001` sobre la fila
    // `AY-01` resolvía canónicamente bien pero dejaba `recurso_slug: 'AY-001'` y
    // `event_key: kh13:AY-001:…`: el mismo documento con dos identidades en la bitácora.
    // Esto no canoniza la bitácora — deja de copiar en ella lo que tecleó el cliente.
    const clave = String(art.clave || clavePedido).trim().toUpperCase();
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
        clave: clavePedido,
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
