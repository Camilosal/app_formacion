// HU-02-02 · Una sola fuente para el nombre con el que el portal se presenta a sí mismo.
//
// Reglas que sostienen este archivo:
// - La marca legal es Iwagé; "Iwagé Conocimiento" es el nombre del producto en la interfaz. No se
//   sustituye el nombre de una sub-marca comercial: cuando existe, manda `marca.nombre` de Strapi.
// - El correo transaccional (src/lib/correo.ts) NO se unifica aquí: sigue pendiente junto con la
//   recuperación del correo de bienvenida y su verificación en staging (pendiente de lanzamiento).
// - El tipograma del encabezado enlaza a "/": cambiar el nombre no puede cambiar el destino.
export const MARCA_LEGAL = 'Iwagé';
export const NOMBRE_PRODUCTO = 'Iwagé Conocimiento';
export const LEMA = 'Conocimiento abierto, aplicación real.';
export const DESCRIPTOR_PRODUCTO = 'Formación para campo, taller y territorio.';

// Título por defecto del <head>: es la voz con la que el portal se presenta a sí mismo.
export const TITULO_PORTAL = `${NOMBRE_PRODUCTO} · Aprender haciendo`;
export const DESCRIPCION_PORTAL =
  'Herramientas, experiencias y personas para pasar de una inquietud a una solución en el territorio. Rutas, guías y talleres para aprender haciendo.';

// Nombre visible de una marca: la del registro si viene cargada, el producto si no.
export function nombreDeMarca(marca, respaldo = NOMBRE_PRODUCTO) {
  const crudo = typeof marca === 'string' ? marca : (marca?.nombre || marca?.slug || '');
  const limpio = String(crudo).trim();
  return limpio || respaldo;
}

// `<Sección> · Iwagé Conocimiento`, sin duplicar el producto si la sección ya lo nombra.
export function tituloDePagina(seccion) {
  const s = String(seccion || '').trim();
  if (!s) return TITULO_PORTAL;
  if (s.includes(NOMBRE_PRODUCTO)) return s;
  return `${s} · ${NOMBRE_PRODUCTO}`;
}
