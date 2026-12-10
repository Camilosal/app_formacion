// KH-UX: agenda de encuentros del home, derivada del catálogo público ya cargado.
//
// El home no puede pagarse otra consulta a Strapi ni duplicar las reglas del encuentro (estado
// vigente, ventana de caducidad, acción de reserva). Lo que sí puede hacer es adaptar la forma que
// `projectPublicResource` ya expone en `item.edicionesAbiertas` —camelCase y sin matrículas— a la
// fila que consume `projectEncuentroCard`, y dejar en ese proyector canónico toda la decisión.
//
// Consecuencia honesta de usar el catálogo: como no llegan las matrículas, `cuposDisponibles` queda
// en null. La agenda del home muestra aforo (`cupoMaximo`), que sí es un dato real, y nunca afirma
// cuántos cupos quedan.

import { projectEncuentroCard } from './comunidad-tabs-core.mjs';
import { formatBogotaDateParts } from './kh-events-core.mjs';

/** Tarjetas que caben en el home antes de saturar la página. */
export const AGENDA_HOME_LIMIT = 6;

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

// La fecha se fija en hora de Colombia (kh-events-core): una edición que arranca 2027-01-16T02:00Z
// sigue siendo 15 de enero para quien la lee en Bogotá, y ese es el día que hay que anunciar.
function fechaLegible(valor) {
  const partes = formatBogotaDateParts(valor);
  if (!partes) return '';
  const dia = Number(partes.ymd.slice(8, 10));
  const mes = MESES[Number(partes.ymd.slice(5, 7)) - 1];
  return `${dia} de ${mes} de ${partes.ymd.slice(0, 4)}`;
}

/** `horario_texto` editorial de estas ediciones ya incluye el día escrito; duplicarlo ensucia la tarjeta. */
function horarioTraeLaFecha(horario, partes) {
  if (!horario || !partes) return false;
  const plano = horario.toLowerCase();
  const dia = Number(partes.ymd.slice(8, 10));
  return new RegExp(`\\b${dia}\\b`).test(plano) && plano.includes(MESES[Number(partes.ymd.slice(5, 7)) - 1]);
}

function etiquetaCuando(edicion) {
  const partes = formatBogotaDateParts(edicion.fechaInicio);
  const horario = String(edicion.horarioTexto || '').trim();
  if (!partes) return horario;
  if (horarioTraeLaFecha(horario, partes)) return horario;
  const fecha = fechaLegible(edicion.fechaInicio);
  return horario ? `${fecha} · ${horario}` : fecha;
}

/** Fila camelCase del catálogo → fila cruda que espera el proyector de comunidad. */
function aFilaEdicion(edicion, item) {
  return {
    // La edición proyectada no trae documentId; el codigo sirve de clave estable de la tarjeta.
    documentId: edicion.codigo || null,
    codigo: edicion.codigo || '',
    estado: edicion.estado,
    titulo: edicion.titulo,
    tipo_evento: edicion.tipoEvento,
    modalidad: edicion.modalidad,
    fecha_inicio: edicion.fechaInicio,
    horario_texto: edicion.horarioTexto,
    ubicacion_o_url: edicion.ubicacion,
    instructor_nombre: edicion.instructor,
    cupo_maximo: edicion.cupoMaximo,
    reservas_recurso_slug: edicion.reservasRecursoSlug,
    // El recurso de origen es el ítem del catálogo: de él salen el slug de la ficha y la marca visible.
    recurso: { slug: item?.slug || '', titulo: item?.titulo || '', marca: item?.marca || null },
  };
}

/**
 * Encuentros próximos listos para pintar en el home.
 * @returns tarjetas ya proyectadas, ordenadas por fecha y con `cuandoLabel` resuelto.
 */
export function derivarAgendaHome(
  items,
  { now = new Date(), limit = AGENDA_HOME_LIMIT, reservasPublicUrl } = {},
) {
  const vistos = new Set();
  const tarjetas = [];

  for (const item of Array.isArray(items) ? items : []) {
    for (const edicion of Array.isArray(item?.edicionesAbiertas) ? item.edicionesAbiertas : []) {
      // Sin fecha no hay agenda: una tarjeta sin cuándo solo ocupa espacio en la portada.
      if (!edicion?.fechaInicio) continue;
      const clave = edicion.codigo || `${item?.slug}|${edicion.titulo}|${edicion.fechaInicio}`;
      // La misma edición puede colgar de varios ítems (recurso y programa comparten ediciones).
      if (vistos.has(clave)) continue;
      vistos.add(clave);

      const card = projectEncuentroCard(aFilaEdicion(edicion, item), { now, reservasPublicUrl });
      if (!card) continue;
      tarjetas.push({ ...card, cuandoLabel: etiquetaCuando(edicion) });
    }
  }

  tarjetas.sort((a, b) => new Date(a.fechaInicio).getTime() - new Date(b.fechaInicio).getTime());
  const tope = Math.max(0, Math.round(Number(limit) || 0));
  return tarjetas.slice(0, tope);
}
