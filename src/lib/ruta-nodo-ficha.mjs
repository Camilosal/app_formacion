// Ficha de un nodo de ruta en el mismo modelo de "ficha de producto" que usa /explorar.
//
// Regla única: cuando el nodo apunta a un recurso publicado, la ficha base es EXACTAMENTE la que
// pinta el catálogo (derivarFichaRecurso sobre el ítem proyectado por projectPublicResource) y acá
// solo se le agrega el contexto de la ruta (paso, objeto, etapa). Cuando el nodo no tiene recurso
// de origen —insumo o servicio de tienda, hito en campo o cierre— la ficha sale de lo que el nodo
// realmente trae y sin portada: el azulejo pinta el glifo registrado del tipo de nodo en lugar de
// una fotografía inventada. No se clona información del recurso ni del precio de la tienda.

import { ROUTE_NODE_TYPE_LABELS } from './kh12-routes-core.mjs';
import { camposFichaRecurso, derivarFichaRecurso } from './recurso-ficha.mjs';

const CRITICIDAD_LABELS = {
  obligatorio: 'Requerido',
  recomendado: 'Recomendado',
  opcional: 'Opcional',
};

// Glifos del registro compartido (src/lib/ui-iconos.mjs) para los nodos que no traen portada.
const ICONO_NODO = {
  bien_fisico_tienda: 'entregables',
  servicio_fisico_tienda: 'personas',
  hito_aplicacion: 'resultados',
  cierre_logro: 'estrella',
};

const TIPOS_TIENDA = ['bien_fisico_tienda', 'servicio_fisico_tienda'];

const limpia = (valor) => (typeof valor === 'string' && valor.trim() ? valor.trim() : '');

const estadoLegible = (estado) => limpia(estado).replace(/_/g, ' ');

// Etiqueta de estado de una ficha de tienda en el catálogo de Reservas. Sin confirmación no se
// inventa un estado: se pinta lo que realmente se sabe (la badge genérica del catálogo diría
// "en preparación", que no lo es).
function badgeTienda(nodo) {
  if (nodo.noDisponibleTemporalmente) return { texto: 'Elemento en actualización', tono: 'warning' };
  if (nodo.disponibleTienda) {
    return {
      texto: nodo.tipo_nodo === 'bien_fisico_tienda' ? 'Disponible en tienda' : 'Disponible para reserva',
      tono: 'success',
    };
  }
  return { texto: 'Disponibilidad por confirmar', tono: 'neutral' };
}

function badgeNodoSinRecurso(nodo) {
  const tipo = String(nodo?.tipo_nodo || '');
  if (TIPOS_TIENDA.includes(tipo)) return badgeTienda(nodo);
  if (tipo === 'cierre_logro') {
    if (nodo.completado) return { texto: nodo.estadoPersonal === 'publicado' ? 'Logro publicado' : 'Logro cerrado', tono: 'success' };
    if (nodo.canCloseLogro) return { texto: 'Listo para cerrar', tono: 'info' };
    return { texto: 'Requiere hitos verificados', tono: 'neutral' };
  }
  if (nodo.completado) return { texto: 'Completado', tono: 'success' };
  if (estadoLegible(nodo.estadoPersonal) && nodo.estadoPersonal !== 'pendiente') {
    return { texto: estadoLegible(nodo.estadoPersonal), tono: 'info' };
  }
  if (nodo.disponibleEnCuenta) return { texto: 'En tu cuenta', tono: 'success' };
  return {
    texto: tipo === 'hito_aplicacion' ? 'Pendiente de evidencia' : 'Aún no lo has empezado',
    tono: 'neutral',
  };
}

// Datos de ficha para los nodos que no remiten a un recurso del catálogo.
function fichaPropiaDelNodo({ nodo, etapa, categoriaLabel, criticidadLabel, fmtPrecio }) {
  const tipo = String(nodo?.tipo_nodo || '');
  const config = nodo?.config_json && typeof nodo.config_json === 'object' ? nodo.config_json : {};
  const ext = nodo?.externo && typeof nodo.externo === 'object' ? nodo.externo : {};
  const tipoLabel = ROUTE_NODE_TYPE_LABELS[tipo] || tipo;

  const campos = [
    ['Tipo', tipoLabel],
    ['Criticidad', criticidadLabel],
    ['Etapa', limpia(etapa?.titulo)],
  ];

  // Recurso cuyo haz no se pudo cargar (Strapi degradado): la ficha se arma con lo que el nodo ya trae de
  // su relación y sin portada, en vez de fingir los datos del catálogo que no se leyeron.
  if (tipo === 'recurso_interno' || tipo === 'acompanamiento') {
    const rec = nodo?.recurso && typeof nodo.recurso === 'object' ? nodo.recurso : {};
    return {
      titulo: limpia(nodo.tituloVisible) || limpia(rec.titulo),
      descripcion: '',
      imagen: '',
      icono: tipo === 'acompanamiento' ? 'personas' : 'documento',
      tipoLabel: tipo === 'acompanamiento' ? 'Acompañamiento' : 'Recurso',
      categoriaLabel: limpia(categoriaLabel),
      modalidad: criticidadLabel,
      marca: limpia(rec.marca?.nombre),
      url: limpia(nodo.href),
      ctaLabel: 'Ver recurso',
      externo: false,
      campos,
    };
  }

  if (TIPOS_TIENDA.includes(tipo)) {
    if (nodo.precioReferenciaCop != null && typeof fmtPrecio === 'function') {
      campos.push(['Referencia', `${fmtPrecio(nodo.precioReferenciaCop)} ${limpia(nodo.monedaReferencia) || 'COP'}`]);
    }
    if (nodo.estadoSincronizacionOrigen === 'webhook_reservas') campos.push(['Origen', 'Sincronizado desde Reservas']);
    if (estadoLegible(nodo.estadoPersonal) && nodo.estadoPersonal !== 'pendiente') {
      campos.push(['Tu estado', estadoLegible(nodo.estadoPersonal)]);
    }
    // Sin URL pública del aliado, el hidratador deja un ancla de reserva que no existe en la página:
    // mejor no ofrecer un CTA que no lleva a ninguna parte.
    const destino = limpia(nodo.href);
    const esExterno = /^https?:\/\//.test(destino);
    return {
      titulo: limpia(nodo.tituloVisible) || limpia(ext.nombre),
      descripcion: limpia(ext.descripcion),
      imagen: '',
      icono: ICONO_NODO[tipo] || 'documento',
      tipoLabel: tipo === 'bien_fisico_tienda' ? 'Tienda' : 'Ecosistema',
      categoriaLabel: limpia(categoriaLabel),
      modalidad: criticidadLabel,
      marca: limpia(ext.origen) ? 'Ecosistema aliado' : '',
      url: esExterno ? destino : '',
      ctaLabel: tipo === 'bien_fisico_tienda' ? 'Abrir en tienda' : 'Abrir en reservas',
      externo: esExterno,
      campos,
    };
  }

  if (tipo === 'hito_aplicacion') {
    const plantilla = config.hito_template && typeof config.hito_template === 'object' ? config.hito_template : {};
    campos.push(['Evidencia esperada', limpia(plantilla.evidencia_esperada)]);
    if (plantilla.dia_objetivo) campos.push(['Día objetivo', `Día ${Number(plantilla.dia_objetivo)}`]);
    return {
      titulo: limpia(nodo.tituloVisible) || limpia(plantilla.titulo),
      descripcion: limpia(plantilla.descripcion),
      imagen: '',
      icono: ICONO_NODO.hito_aplicacion,
      tipoLabel: 'Hito',
      categoriaLabel: limpia(categoriaLabel),
      modalidad: criticidadLabel,
      marca: '',
      url: limpia(nodo.href),
      ctaLabel: 'Registrar evidencia',
      externo: false,
      campos,
    };
  }

  // cierre_logro: lo único publicable es el título que definió editorial.
  const cierre = config.cierre && typeof config.cierre === 'object' ? config.cierre : {};
  if (limpia(nodo.estadoPersonal) && nodo.estadoPersonal !== 'pendiente') {
    campos.splice(1, 0, ['Estado', estadoLegible(nodo.estadoPersonal)]);
  }
  return {
    titulo: limpia(nodo.tituloVisible) || limpia(cierre.titulo),
    descripcion: limpia(cierre.descripcion),
    imagen: '',
    icono: ICONO_NODO.cierre_logro,
    tipoLabel: 'Cierre',
    categoriaLabel: limpia(categoriaLabel),
    modalidad: criticidadLabel,
    marca: '',
    // Sin proyecto activo el ancla #cierre-logro no existe en la página: mejor no ofrecer el CTA.
    url: nodo.canCloseLogro || nodo.completado ? limpia(nodo.href) : '',
    ctaLabel: 'Publicar logro',
    externo: false,
    campos,
  };
}

/**
 * @param {object} args
 * @param {Record<string, any>} args.nodo nodo hidratado de la ruta (con tituloVisible, rol_en_ruta, pasoNumero)
 * @param {Record<string, any>} [args.etapa] etapa a la que pertenece el nodo
 * @param {number} [args.totalNodos] total de elementos de la ruta, para "Paso n de m"
 * @param {Record<string, any>} [args.item] ítem ya proyectado del catálogo público (recurso de origen)
 * @param {string} [args.categoriaLabel] mundo de la ruta, para los nodos sin recurso propio
 * @param {(valor: number) => string} [args.fmtPrecio] formateador de moneda del invitado
 */
export function derivarFichaNodoRuta({ nodo, etapa = {}, totalNodos = 0, item = null, categoriaLabel = '', fmtPrecio = null }) {
  const tipo = String(nodo?.tipo_nodo || '');
  const criticidadLabel = CRITICIDAD_LABELS[nodo?.criticidad] || '';
  const paso = nodo?.pasoNumero
    ? `Paso ${nodo.pasoNumero}${totalNodos ? ` de ${totalNodos}` : ''}`
    : '';

  if (item) {
    const base = derivarFichaRecurso(item);
    // El nodo puede renombrar el recurso dentro de la ruta (titulo_override).
    const titulo = limpia(nodo?.tituloVisible) || base.titulo;
    // Si el elemento ya está en la cuenta, el destino útil cambia (aula, descargable, agendamiento).
    const enCuenta = Boolean(nodo?.disponibleEnCuenta) && limpia(nodo?.href);
    const campos = camposFichaRecurso(item);
    // La criticidad la decide la ruta, no el recurso: sin este par se perdería al tomar la ficha
    // tal cual la pinta el catálogo.
    if (criticidadLabel) campos.unshift(['En esta ruta', criticidadLabel]);
    return {
      ...base,
      titulo,
      clave: limpia(nodo?.codigo),
      icono: '',
      paso,
      etapa: limpia(etapa?.titulo),
      objeto: limpia(nodo?.rol_en_ruta),
      criticidadLabel,
      // Si ya está en la cuenta, ese es el dato útil de la tarjeta; el precio del catálogo sigue vivo
      // en la ficha del recurso y en el resumen del paquete.
      badge: enCuenta ? { texto: 'En tu cuenta', tono: 'success' } : null,
      url: enCuenta ? nodo.href : base.url,
      ctaLabel: enCuenta ? 'Abrir en tu cuenta' : 'Ver recurso',
      externo: false,
      campos,
      tipo,
    };
  }

  const propia = fichaPropiaDelNodo({ nodo, etapa, categoriaLabel, criticidadLabel, fmtPrecio });
  return {
    slug: '',
    descripcion: '',
    marca: '',
    tipo,
    tipoLabel: propia.tipoLabel,
    esEncuentro: false,
    esAcompanamiento: false,
    adquirible: false,
    disponibilidad: '',
    disponibilidadLabel: '',
    condicionAcceso: '',
    precioCop: null,
    moneda: 'COP',
    ...propia,
    clave: limpia(nodo?.codigo),
    paso,
    etapa: limpia(etapa?.titulo),
    objeto: limpia(nodo?.rol_en_ruta),
    criticidadLabel,
    badge: badgeNodoSinRecurso(nodo || {}),
  };
}
