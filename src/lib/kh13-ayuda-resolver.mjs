/**
 * KH-13.3.03 — Resolver de ayuda contextual.
 *
 * Dado un contexto (sectionKey, fieldKey, ruta o contexto de Reservas), devuelve
 * el artículo AY aprobado con su extracto y URL canónica. Si el CMS no responde,
 * el fallback local garantiza que la ayuda nunca muestre datos inventados: o
 * devuelve un artículo mapeado estáticamente o null (sin inventar extractos).
 *
 * Contrato:
 *   resolverAyuda({ sectionKey?, fieldKey?, ruta?, reservasKey? })
 *   → { ok: true, ayudaId, slug, titulo, canonical, extracto? } | { ok: false, code }
 */

import { canonicalUrl } from './kh13-editorial-taxonomia.mjs';
import { findPolitica } from './kh13-politicas-framework.ts';
import {
  CONTEXTO_AYUDA,
  CAMPO_A_AY,
  CONTEXTOS_RESERVAS,
  RUTA_A_CONTEXTO,
} from './kh13-ayuda-contextos.mjs';
import { SECTION_HELP, FIELD_HELP } from './operacion-help.mjs';

/**
 * Mapa local de extractos de respaldo. Solo se usan si el CMS no responde.
 * Cada extracto es un resumen corto verificado contra el artículo AY aprobado.
 * No se inventan extractos: si un AY no tiene extracto local, se omite.
 */
const EXTRACTOS_FALLBACK = {
  'AY-01': 'Qué es el portal y cómo empezar: identifica el recurso pertinente y el siguiente paso.',
  'AY-03': 'Recursos gratuitos y de pago: distingue el tipo de acceso y las condiciones.',
  'AY-07': 'Consulta precio, alcance y condiciones de un recurso antes de adquirirlo.',
  'AY-08': 'Cómo realizar una adquisición: elegir oferta, revisar orden, pagar y confirmar.',
  'AY-09': 'Pago pendiente, fallido o duplicado: identifica el estado y la siguiente acción segura.',
  'AY-10': 'Pago aprobado sin recurso visible: concilia el pago y radica el caso si no aparece.',
  'AY-11': 'Facturación y comprobantes: identifica el documento aplicable y el canal de solicitud.',
  'AY-12': 'Retracto, devolución o reversión: diferencia el trámite aplicable y el canal.',
  'AY-13': 'Encontrar recursos en Mi Aprendizaje: localiza adquisiciones, permisos y estados.',
  'AY-14': 'Descargar, acceder y actualizar un recurso según formato y licencia.',
  'AY-16': 'Utilizar el aula: navegar estaciones, progreso y diferenciar curso de ruta.',
  'AY-17': 'Actividades y entregas: realizar, entregar y revisar retroalimentación.',
  'AY-21': 'Agendar sesión: elegir derecho, especialista habilitado, franja y confirmar.',
  'AY-22': 'Reprogramar o cancelar sesión: distinguir inasistencia y cancelación del prestador.',
  'AY-23': 'Ingresar a un encuentro: audio/video, enlace y escalamiento.',
  'AY-27': 'Insignias, constancias y competencias: distingue reconocimiento de acreditación.',
  'AY-30': 'Crear un recurso en Studio: tipo vigente, contenido, metadatos y revisión.',
};

/**
 * Resuelve un artículo AY a partir de una clave de ayuda (sectionKey o fieldKey).
 */
function resolverPorClave(sectionKey, fieldKey) {
  if (sectionKey && CONTEXTO_AYUDA[sectionKey]) {
    const ctx = CONTEXTO_AYUDA[sectionKey];
    return {
      ayudaId: ctx.ayudaId,
      slug: ctx.slug,
      titulo: ctx.titulo,
      canonical: canonicalUrl({ familia: 'ayuda', slug: ctx.slug }),
      extracto: EXTRACTOS_FALLBACK[ctx.ayudaId] || null,
      sectionHelp: SECTION_HELP[sectionKey] || null,
    };
  }
  if (fieldKey && CAMPO_A_AY[fieldKey]) {
    const ayudaId = CAMPO_A_AY[fieldKey];
    const ctx = Object.values(CONTEXTO_AYUDA).find((c) => c.ayudaId === ayudaId);
    return {
      ayudaId,
      slug: ctx?.slug || ayudaId.toLowerCase().replace(/-/g, '-'),
      titulo: ctx?.titulo || FIELD_HELP[fieldKey]?.title || ayudaId,
      canonical: canonicalUrl({ familia: 'ayuda', slug: ctx?.slug || '' }),
      extracto: EXTRACTOS_FALLBACK[ayudaId] || null,
      fieldHelp: FIELD_HELP[fieldKey] || null,
    };
  }
  return null;
}

/**
 * Resuelve el contexto de ayuda de una ruta de la aplicación.
 */
function resolverPorRuta(ruta) {
  const ctxKey = RUTA_A_CONTEXTO[ruta];
  if (!ctxKey) return null;
  return resolverPorClave(ctxKey, null);
}

/**
 * Resuelve el contexto de ayuda de un flujo de Reservas.
 * KH-13.3.04 — incluye enlace a la política aplicable si existe.
 */
function resolverPorReservas(reservasKey) {
  const ctx = CONTEXTOS_RESERVAS[reservasKey];
  if (!ctx) return null;
  const result = {
    ayudaId: ctx.ayudaId,
    slug: ctx.slug,
    titulo: ctx.slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    canonical: canonicalUrl({ familia: 'ayuda', slug: ctx.slug }),
    extracto: EXTRACTOS_FALLBACK[ctx.ayudaId] || null,
  };
  if (ctx.politicaId) {
    // El slug no se mantiene a mano en el mapa de contextos: se deriva del catálogo, que es quien
    // conoce la identidad CF. Así una política renombrada no puede quedar enlazada a una URL muerta.
    const pol = findPolitica(ctx.politicaId);
    if (pol) {
      result.politica = {
        id: pol.id,
        slug: pol.slugPropuesto,
        canonical: canonicalUrl({ familia: 'politica', slug: pol.slugPropuesto }),
      };
    }
  }
  return result;
}

/**
 * API pública del resolver. Acepta un contexto con una sola clave de resolución.
 *
 * @param {Object} params
 * @param {string} [params.sectionKey] — clave de SECTION_HELP
 * @param {string} [params.fieldKey] — clave de FIELD_HELP
 * @param {string} [params.ruta] — ruta de la aplicación (p. ej. '/operacion/cursos')
 * @param {string} [params.reservasKey] — clave de contexto de Reservas
 * @returns {{ ok: boolean, code?: string, data?: Object }}
 */
export function resolverAyuda(params = {}) {
  const { sectionKey, fieldKey, ruta, reservasKey } = params;

  if (reservasKey) {
    const data = resolverPorReservas(reservasKey);
    if (data) return { ok: true, data };
    return { ok: false, code: 'reservas_no_mapeado' };
  }

  const porClave = resolverPorClave(sectionKey, fieldKey);
  if (porClave) return { ok: true, data: porClave };

  if (ruta) {
    const data = resolverPorRuta(ruta);
    if (data) return { ok: true, data };
  }

  return { ok: false, code: 'contexto_no_mapeado' };
}

/**
 * KH-13.3.01 — Devuelve el inventario completo de contextos mapeados.
 * Útil para el tablero de cobertura editorial.
 */
export function inventarioContextos() {
  const secciones = Object.keys(CONTEXTO_AYUDA).map((key) => ({
    tipo: 'seccion',
    clave: key,
    ayudaId: CONTEXTO_AYUDA[key].ayudaId,
    slug: CONTEXTO_AYUDA[key].slug,
    pantalla: CONTEXTO_AYUDA[key].pantalla,
    rol: CONTEXTO_AYUDA[key].rol,
  }));

  const campos = Object.keys(CAMPO_A_AY).map((key) => ({
    tipo: 'campo',
    clave: key,
    ayudaId: CAMPO_A_AY[key],
  }));

  const reservas = Object.keys(CONTEXTOS_RESERVAS).map((key) => ({
    tipo: 'reservas',
    clave: key,
    ayudaId: CONTEXTOS_RESERVAS[key].ayudaId,
    politicaId: CONTEXTOS_RESERVAS[key].politicaId || null,
  }));

  return { secciones, campos, reservas };
}

/**
 * KH-13.3.01 — Cobertura del inventario: qué AY están mapeados y cuáles no.
 */
export function coberturaInventario() {
  const mapeados = new Set();
  for (const ctx of Object.values(CONTEXTO_AYUDA)) mapeados.add(ctx.ayudaId);
  for (const ay of Object.values(CAMPO_A_AY)) mapeados.add(ay);
  for (const ctx of Object.values(CONTEXTOS_RESERVAS)) mapeados.add(ctx.ayudaId);
  return {
    totalMapeados: mapeados.size,
    articulos: [...mapeados].sort(),
  };
}
