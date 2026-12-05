// Registro de iconos de línea sobre retícula 24x24.
//
// Los encabezados del portal se escanean, no se leen: el icono existe para que el ojo agrupe la
// ficha de un vistazo. Por eso son siempre decorativos (aria-hidden en Icon.astro) y van acompañados
// del mismo texto de siempre. Un nombre mal escrito devuelve cadena vacía y el componente no pinta
// caja vacía, así que el texto sigue siendo la fuente de verdad.
export const ICONOS = {
  acceso: 'M8 11V7a4 4 0 1 1 8 0M8 12.5h8a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2ZM12 16v2',
  agenda: 'M5.5 6.5h13a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18V8a1.5 1.5 0 0 1 1.5-1.5ZM8 3.5V8M16 3.5V8M4 12h16',
  aprendizaje: 'M12 4 2.5 8.5 12 13l9.5-4.5ZM6.5 10.8v4.2c0 1.5 2.5 2.8 5.5 2.8s5.5-1.3 5.5-2.8v-4.2M21.5 8.5v6',
  brujula: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM15.8 8.2l-2.1 5.5-5.5 2.1 2.1-5.5Z',
  biblioteca: 'M3.5 4.5h17v4h-17ZM5 8.5v10a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18.5v-10M10 12.5h4',
  buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16.2 16.2 20.5 20.5',
  casa: 'M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19ZM9.5 20.5v-6h5v6',
  colecciones: 'M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v15.5L12 16.5l-6.5 4V5A1.5 1.5 0 0 1 7 3.5Z',
  compartir: 'M18 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM6 12a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM18 16a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM8.7 13.5l6.6 4M15.3 8.5l-6.6 4',
  confianza: 'M12 3 4.5 6v6c0 4.4 3.2 7.6 7.5 9 4.3-1.4 7.5-4.6 7.5-9V6ZM9 12l2 2 4-4',
  contenido: 'M4 6.5A1.5 1.5 0 0 1 5.5 5H11v14H5.5A1.5 1.5 0 0 1 4 17.5ZM13 5h5.5A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5H13ZM6.5 9h2M6.5 12h2M15.5 9h2M15.5 12h2',
  contexto: 'M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11ZM12 7.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  copiar: 'M9.5 14.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1M14.5 9.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1',
  correo: 'M3.5 6.5h17v11h-17ZM3.8 7.2 12 12.8l8.2-5.6',
  descripcion: 'M12 6.5C10.5 5 8.5 4.5 4 4.5V19c4.5 0 6.5.5 8 2 1.5-1.5 3.5-2 8-2V4.5c-4.5 0-6.5.5-8 2ZM12 6.5V21',
  descargas: 'M12 3.5v11M7.5 10.5 12 15l4.5-4.5M4 19.5h16',
  documento: 'M14 3.5H7a1.5 1.5 0 0 0-1.5 1.5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8ZM14 3.5V8h4.5M9 13h6M9 16.5h6',
  entregables: 'M12 2.5 20.5 7v10L12 21.5 3.5 17V7ZM3.5 7 12 11.5 20.5 7M12 11.5V21.5',
  estrella: 'M12 3.5l2.7 5.4 6 .9-4.3 4.2 1 5.9-5.4-2.8-5.4 2.8 1-5.9L3.3 9.8l6-.9Z',
  filtro: 'M3.5 8h9M17 8h3.5M3.5 16h3.5M11 16h9.5M14.5 5.5v5M8.5 13.5v5',
  favoritos: 'M12 20s-7.5-4.4-7.5-9.4A4.1 4.1 0 0 1 8.6 6.5c1.4 0 2.7.7 3.4 1.9.7-1.2 2-1.9 3.4-1.9a4.1 4.1 0 0 1 4.1 4.1c0 5-7.5 9.4-7.5 9.4Z',
  finanzas: 'M4.5 20.5V11M10 20.5V6.5M15.5 20.5v-6M3.5 20.5h17',
  historial: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.5V12l3.5 2',
  hoja: 'M12 21v-8M12 13c0-3.3-2.7-6-6-6 0 3.3 2.7 6 6 6ZM12 13c0-3.3 2.7-6 6-6 0 3.3-2.7 6-6 6Z',
  personas: 'M15.5 20v-1.5a4 4 0 0 0-4-4H6.5a4 4 0 0 0-4 4V20M9.5 10.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21.5 20v-1.5a4 4 0 0 0-3-3.9M16 3.8a3.5 3.5 0 0 1 0 6.7',
  portafolio: 'M4 8.5h16a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19.5H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 8.5ZM9 8.5v-3A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5v3M2.5 13h19',
  progreso: 'M3.5 17 9 11.5l3.5 3.5 7-7M14 8h5.5v5.5',
  qr: 'M4 4h5.5v5.5H4ZM14.5 4H20v5.5h-5.5ZM4 14.5h5.5V20H4ZM14.5 14.5h2.2v2.2h-2.2ZM18.3 18.3H20V20h-1.7ZM14.5 18.3h2.2V20h-2.2ZM18.3 14.5H20v1.7h-1.7Z',
  rayo: 'M13 2.5 4.5 14H11l-1 7.5L18.5 10H12l1-7.5Z',
  relacionados: 'M4.5 4.5h6v6h-6ZM13.5 4.5h6v6h-6ZM4.5 13.5h6v6h-6ZM13.5 13.5h6v6h-6Z',
  requisitos: 'M9 5.5 7 7.5 5 5.5M9 12l-2 2-2-2M9 18.5l-2 2-2-2M12 6.5h8M12 13h8M12 19.5h8',
  regla: 'M4.5 19.5v-15l15 15ZM8.5 15.5h2M11.5 12.5h2',
  resultados: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM12 10.7a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z',
  taza: 'M4.5 9h12v5.5a4.5 4.5 0 0 1-4.5 4.5H9A4.5 4.5 0 0 1 4.5 14.5ZM16.5 10.5h1.8a2.2 2.2 0 0 1 0 4.4h-1.8M7.5 6.5v-2.5M10.5 6.5v-2.5M13.5 6.5v-2.5',
  temario: 'M12 3 2.5 8 12 13 21.5 8ZM4.5 11.5 2.5 12.5 12 17.5 21.5 12.5 19.5 11.5M4.5 15.5 2.5 16.5 12 21.5 21.5 16.5 19.5 15.5',
  version: 'M20.5 12.5 12 21a1.5 1.5 0 0 1-2.1 0L3 14.1a1.5 1.5 0 0 1 0-2.1L11.5 3.5H19a1.5 1.5 0 0 1 1.5 1.5ZM16 7.5h.01',
  whatsapp: 'M20.5 11.5a8 8 0 0 1-11.9 7L4 20l1.5-4.4A8 8 0 1 1 20.5 11.5ZM9 8.8c.5-.4 1.1-.2 1.4.3l.7 1.2-1 1a5.5 5.5 0 0 0 2.6 2.6l1-1 1.2.7c.5.3.7.9.3 1.4-.4.5-1.1.7-1.7.5a8.5 8.5 0 0 1-5.6-5.6c-.2-.6 0-1.3.5-1.7Z',
  x: 'M5 5 19 19M19 5 5 19',
};

// Las temáticas del marketplace venían con emoji. El emoji no combina con el trazo de línea del
// resto del portal y cambia de forma entre sistemas operativos, así que cada slug conocido tiene
// su glifo; cualquier otro slug (o ninguno) cae en el documento genérico en vez de romperse.
const CATEGORIA_ICONO = {
  'agroecologia-meliponicultura': 'hoja',
  'arquitectura-mobiliario-espacios': 'regla',
  'cafe-gastronomia-origen': 'taza',
  'turismo-hospitalidad-naturaleza': 'casa',
  'tierras-finanzas-gestion-rural': 'finanzas',
  'tecnologia-ia-sistemas': 'rayo',
};

/** Traza registrada por nombre. `''` si el nombre no existe. */
export function icono(nombre) {
  return ICONOS[String(nombre || '')] || '';
}

/** Nombre registrado para una categoría del catálogo, con caída segura a documento. */
export function iconoCategoria(slug) {
  return CATEGORIA_ICONO[String(slug || '')] || 'documento';
}
