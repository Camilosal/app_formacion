export interface InsPage {
  id: string;
  titulo: string;
  slug: string;
  ruta: string;
  mensaje: string;
  fuente: string;
  fase: 'L0' | 'TAX/F2' | 'L1';
}

export const INS_PAGES: InsPage[] = [
  { id: 'INS-01', titulo: 'Qué es Iwagé Conocimiento', slug: '', ruta: '/nosotros/', mensaje: 'Presentación y propuesta de valor: formación práctica para operar con intención en campo, taller y territorio.', fuente: 'WP §§1,4–5,20,22', fase: 'L0' },
  { id: 'INS-02', titulo: 'Nuestro origen', slug: 'origen', ruta: '/nosotros/origen/', mensaje: 'Origen, motivaciones y evolución del proyecto. Solo hitos con fuente verificable.', fuente: 'WP §2,22.3', fase: 'L0' },
  { id: 'INS-03', titulo: 'Filosofía y manifiesto', slug: 'filosofia', ruta: '/nosotros/filosofia/', mensaje: 'Principios, autonomía, responsabilidad, sostenibilidad y colaboración.', fuente: 'WP §§5–7,20', fase: 'L0' },
  { id: 'INS-04', titulo: 'Modelo pedagógico', slug: 'modelo-pedagogico', ruta: '/nosotros/modelo-pedagogico/', mensaje: 'Ciclo comprender–contextualizar–experimentar–aplicar–evaluar–compartir; no lineal.', fuente: 'WP §§7–8,10; KH-PED-01', fase: 'L0' },
  { id: 'INS-05', titulo: 'Metodología y tipos de recursos', slug: 'metodologia', ruta: '/nosotros/metodologia/', mensaje: 'Unidades autónomas y composición por objetivos: curso, guía, plantilla, acompañamiento.', fuente: 'WP §§9–11; TAX', fase: 'L0' },
  { id: 'INS-06', titulo: 'Calidad, curaduría y validación', slug: 'calidad', ruta: '/nosotros/calidad/', mensaje: 'Curaduría, fuentes, madurez, revisión por pares, límites y mejora continua.', fuente: 'WP §§7,15–16,18', fase: 'L0' },
  { id: 'INS-07', titulo: 'Laboratorio vivo', slug: 'laboratorio-vivo', ruta: '/nosotros/laboratorio-vivo/', mensaje: 'La Granja Iwagé como laboratorio vivo: observación, experimentación y transferencia.', fuente: 'WP §12', fase: 'L0' },
  { id: 'INS-08', titulo: 'Ecosistema Iwagé', slug: 'ecosistema', ruta: '/nosotros/ecosistema/', mensaje: 'Seis negocios, Formación, Reservas y Conecta como transversal en diseño.', fuente: 'WP §13', fase: 'L0' },
  { id: 'INS-09', titulo: 'Comunidad, autores y especialistas', slug: 'comunidad-y-aliados', ruta: '/nosotros/comunidad-y-aliados/', mensaje: 'Roles, productores, autores, facilitadores y especialistas; colaboración abierta.', fuente: 'WP §§11,13–14', fase: 'L0' },
  { id: 'INS-10', titulo: 'Nuestro futuro y contacto', slug: 'futuro', ruta: '/nosotros/futuro/', mensaje: 'Fases y visión, avances verificados y próximos objetivos.', fuente: 'WP §§19,23', fase: 'L0' },
  { id: 'INS-11', titulo: 'Arquitectura del conocimiento', slug: 'arquitectura-conocimiento', ruta: '/nosotros/arquitectura-conocimiento/', mensaje: 'Identidades, versiones, relaciones y ofertas vs rutas de composición.', fuente: 'WP §§8–9; TAX/F2', fase: 'L1' },
  { id: 'INS-12', titulo: 'Tipos de conocimiento', slug: 'tipos-de-conocimiento', ruta: '/nosotros/tipos-de-conocimiento/', mensaje: 'Procedencia científica, técnica, experiencial y territorial; límites de evidencia.', fuente: 'WP §7', fase: 'L1' },
  { id: 'INS-13', titulo: 'Manifiesto ampliado', slug: 'manifiesto', ruta: '/nosotros/manifiesto/', mensaje: 'Compromisos y razones; extensión de INS-03 con contenido diferenciado.', fuente: 'WP §6.1', fase: 'L1' },
  { id: 'INS-14', titulo: 'Autores y especialistas', slug: 'autores-y-especialistas', ruta: '/nosotros/autores-y-especialistas/', mensaje: 'Perfiles, contribuciones, habilitaciones y contacto autorizado.', fuente: 'WP §§11,14', fase: 'L1' },
  { id: 'INS-15', titulo: 'Impacto y aprendizajes', slug: 'impacto', ruta: '/nosotros/impacto/', mensaje: 'Teoría de cambio, casos, indicadores y límites; distinguir metas de resultados.', fuente: 'WP §18', fase: 'L1' },
  { id: 'INS-16', titulo: 'Contacto institucional', slug: '', ruta: '/contacto/', mensaje: 'Operador jurídico, canales oficiales y reclamaciones.', fuente: 'CF-01/02/05', fase: 'L0' },
];

export function findInsBySlug(slug: string): InsPage | undefined {
  return INS_PAGES.find((p) => p.slug === slug);
}

export function insSubpages(): InsPage[] {
  return INS_PAGES.filter((p) => p.slug !== '' && p.id !== 'INS-16');
}
