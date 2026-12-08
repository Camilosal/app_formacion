import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES, esViolacionDeIndiceUnico } from '../../../../lib/kh13-editorial-core.mjs';
import { validarClaveEditorial, normalizarAudiencia } from '../../../../lib/kh13-editorial-taxonomia.mjs';
import { strapiCreate, strapiFetch } from '../../../../lib/strapi';

/**
 * R1/Minor-3: la creación de un artículo puede chocar contra los índices UNIQUE de identidad
 * (`ux_articulos_editoriales_clave` y `ux_articulos_editoriales_clave_canonica`,
 * strapi/src/index.ts:69-77). Antes eso salía por el `catch` genérico como un 500 opaco.
 *
 * R1/Important-5 (KH-13.1-R1): el criterio ya no es la firma GENÉRICA
 * `duplicate key value violates unique constraint`, sino el NOMBRE del índice. Por el mismo INSERT
 * pueden partirse otros UNIQUE del tipo de colección —el `uid` de `slug`
 * (strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json:19)— y con la
 * firma suelta ese choque respondía 409 acusando a la identidad canónica, que no es la causa. Un
 * duplicado de otro índice vuelve a ser 500 (honesto) y se registra igual.
 *
 * R1/Minor-6: el helper vive en src/lib/kh13-editorial-core.mjs (antes copiado literal aquí y en
 * `[clave]/revisiones.ts`); el nombre del índice se pasa como argumento.
 *
 * El código es `conflicto_identidad_canonica`, distinto de `conflicto_concurrencia` porque aquí
 * el choque puede ser también del inventario (dos grafías de un mismo documento), no solo de dos
 * escritoras simultáneas.
 */
const INDICES_IDENTIDAD = ['ux_articulos_editoriales_clave', 'ux_articulos_editoriales_clave_canonica'];

function esViolacionDeUnicidad(err: any): boolean {
  return esViolacionDeIndiceUnico(err, INDICES_IDENTIDAD);
}

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.VIEW_PRIVATE);
  if (denied) return denied;
  try {
    const familia = url.searchParams.get('familia') || undefined;
    const res = await strapiFetch('articulos-editoriales', {
      filters: familia ? { familia } : undefined,
      pagination: { pageSize: Number(url.searchParams.get('pageSize') || 50) },
      sort: 'clave:asc',
    });
    return opJson({ ok: true, data: res.data, meta: res.meta });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error listando artículos' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.CREATE_DRAFT);
  if (denied) return denied;
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return opJson({ ok: false, error: 'JSON inválido' }, 400); }
  const clave = String(body.clave || '').trim().toUpperCase();
  const familia = String(body.familia || '').trim().toLowerCase();
  const v = validarClaveEditorial(clave, familia);
  if (!v.ok) return opJson({ ok: false, error: v.error }, 400);
  try {
    // R1/Important-4 (KH-13.1-R1): el 409 de R1/Minor-3 NO cambiaba lo que ve el operador. Vivía
    // colgado de que el cuerpo del POST trajera la firma textual de PostgreSQL, y el repositorio
    // tiene eso medido en contra: docs/kh-13/14-runbook-despliegue-kh13-1.md:197 («traducción
    // best-effort de una firma que hoy no llega») y RH-13-14 en
    // docs/kh-13/11-diseno-kh13-1-nucleo-editorial.md:254 (0 de 3 carreras salieron por el 409).
    // A diferencia de la carrera perdida, crear la variante de una identidad EXISTENTE es
    // determinista, no una condición de carrera: por eso se consulta la identidad canónica ANTES de
    // intentar el INSERT y se responde 409 con la forma externa realmente almacenada. La firma del
    // `catch` sigue ahí como SEGUNDA capa.
    // VENTANA TOCTOU admitida (no medida en esta ronda): entre este SELECT y el INSERT otra
    // escritora puede crear la misma identidad, y ese caso lo cierra el índice UNIQUE (y la
    // atomicidad de nivel BD, que es T04 del ciclo), no esta lectura. Esto no reemplaza la
    // atomicidad: solo quita del camino determinista la dependencia de una redacción de error
    // que no se puede garantizar.
    // El `.catch` del final es el mismo criterio de Minor-8: si el Strapi en marcha aún no tiene la
    // columna `clave_canonica` (ventana de despliegue), la lectura cheap falla y se continúa al INSERT.
    const existente = await strapiFetch('articulos-editoriales', {
      filters: { clave_canonica: v.clave_canonica },
      pagination: { pageSize: 1 },
    }).catch(() => ({ data: [] as Array<Record<string, any>> }));
    if (existente.data.length > 0) {
      const almacenada = String(existente.data[0]?.clave || v.clave_canonica).trim().toUpperCase();
      console.warn('[kh13][articulos] identidad canónica ya ocupada: no se intenta el INSERT', {
        clave, clave_canonica: v.clave_canonica, almacenada,
      });
      return opJson({
        ok: false,
        error: `Ya existe un artículo con la identidad canónica ${v.clave_canonica} (fila «${almacenada}»).`,
        code: 'conflicto_identidad_canonica',
      }, 409);
    }
    const created = await strapiCreate('articulos-editoriales', {
      clave: v.clave, clave_canonica: v.clave_canonica, familia: v.familia, idioma: body.idioma || 'es',
      titulo: String(body.titulo || '').trim(), slug: body.slug || undefined,
      alias_json: body.alias_json || null,
      audiencia: normalizarAudiencia(body.audiencia).join(', ') || null,
      contexto_json: body.contexto_json || null,
      propietario: auth.session.username, estado_documento: 'activo',
    });
    return opJson({ ok: true, data: created.data }, 201);
  } catch (err: any) {
    if (esViolacionDeUnicidad(err)) {
      // El mensaje crudo va al log (recortado) y nunca al cliente.
      console.error('[kh13][articulos] choque de identidad editorial contra los índices UNIQUE', {
        clave,
        clave_canonica: v.clave_canonica,
        error: String(err?.message || err).slice(0, 500),
      });
      // R1/Important-4: segunda capa. Aquí no se conoce la forma externa almacenada (el POST no
      // respondió), así que el mensaje nombra solo la identidad canónica.
      return opJson({
        ok: false,
        error: `Ya existe un artículo con la identidad canónica ${v.clave_canonica}.`,
        code: 'conflicto_identidad_canonica',
      }, 409);
    }
    return opJson({ ok: false, error: err?.message || 'Error creando artículo' }, 500);
  }
};
