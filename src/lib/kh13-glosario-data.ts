export interface GloEntry {
  id: string;
  termino: string;
  slug: string;
  definicion: string;
  fuente: string;
  relacion: string;
  fase: 'L0' | 'TAX/F2' | 'L1';
}

export const GLO_ENTRIES: GloEntry[] = [
  { id: 'GLO-01', termino: 'Recurso de conocimiento', slug: 'recurso-conocimiento', definicion: 'Unidad autónoma de identidad, propósito y alcance delimitados.', fuente: 'WP §9/TAX', relacion: 'AY-02, INS-05', fase: 'L0' },
  { id: 'GLO-02', termino: 'Versión', slug: 'version', definicion: 'Revisión identificable de un recurso o documento; no equivale a nueva compra.', fuente: 'Esquema/versionado, CF-04', relacion: 'AY-14, AY-15', fase: 'L0' },
  { id: 'GLO-03', termino: 'Licencia', slug: 'licencia', definicion: 'Condiciones jurídicas de uso, reproducción y adaptación.', fuente: 'CF-09', relacion: 'AY-15, CF-09', fase: 'L0' },
  { id: 'GLO-04', termino: 'Concesión de acceso', slug: 'concesion-acceso', definicion: 'Derecho de acceso según alcance y condiciones aplicables.', fuente: 'ADR-009', relacion: 'AY-13, CF-04', fase: 'L0' },
  { id: 'GLO-05', termino: 'Oferta comercial', slug: 'oferta-comercial', definicion: 'Condiciones concretas de adquisición de recursos o prestaciones.', fuente: 'ADR-009', relacion: 'AY-07, CF-04', fase: 'L0' },
  { id: 'GLO-06', termino: 'Derecho de acompañamiento', slug: 'derecho-acompanamiento', definicion: 'Derecho consumible a prestaciones adquiridas según sus condiciones.', fuente: 'ADR-009', relacion: 'AY-20, CF-06', fase: 'L0' },
  { id: 'GLO-07', termino: 'Sesión', slug: 'sesion', definicion: 'Encuentro programado de acompañamiento o actividad según contexto; no equivale a competencia.', fuente: 'ADR-009', relacion: 'AY-21, AY-27', fase: 'L0' },
  { id: 'GLO-08', termino: 'Especialista habilitado', slug: 'especialista-habilitado', definicion: 'Persona autorizada para un servicio específico, no mero perfil registrado.', fuente: 'ADR-009', relacion: 'AY-19, AY-33', fase: 'L0' },
  { id: 'GLO-09', termino: 'Conocimiento adquirido', slug: 'conocimiento-adquirido', definicion: 'Comprensión y apropiación; no mera adquisición comercial.', fuente: 'WP §8', relacion: 'INS-04', fase: 'L0' },
  { id: 'GLO-10', termino: 'Conocimiento aplicado', slug: 'conocimiento-aplicado', definicion: 'Uso situado de lo aprendido, con observación y reflexión.', fuente: 'WP §8', relacion: 'INS-04', fase: 'L0' },
  { id: 'GLO-11', termino: 'Proyecto', slug: 'proyecto', definicion: 'Contexto de aplicación con propósito, objetivos y acciones.', fuente: 'WP §§8–9', relacion: 'AY-25', fase: 'L0' },
  { id: 'GLO-12', termino: 'Hito', slug: 'hito', definicion: 'Resultado o condición verificable de avance del proyecto.', fuente: 'WP §8', relacion: 'AY-25, AY-41', fase: 'L0' },
  { id: 'GLO-13', termino: 'Evidencia', slug: 'evidencia', definicion: 'Registro pertinente de actividad o resultado, con contexto y permisos.', fuente: 'WP §§8,15; CF-08', relacion: 'AY-26', fase: 'L0' },
  { id: 'GLO-14', termino: 'Insignia', slug: 'insignia', definicion: 'Reconocimiento digital asociado a criterios definidos; no acreditación oficial automática.', fuente: 'CF-07', relacion: 'AY-27', fase: 'L0' },
  { id: 'GLO-15', termino: 'Constancia', slug: 'constancia', definicion: 'Documento de participación o asistencia según naturaleza y requisitos; no título oficial por defecto.', fuente: 'CF-07', relacion: 'AY-27', fase: 'L0' },
  { id: 'GLO-16', termino: 'Ruta de conocimiento aplicado', slug: 'ruta-conocimiento', definicion: 'Composición de recursos y actividades alrededor de un objetivo o proyecto; no tipo autónomo.', fuente: 'TAX, WP §9, F2', relacion: 'AY-36–41, INS-05', fase: 'TAX/F2' },
  { id: 'GLO-17', termino: 'Curso', slug: 'curso', definicion: 'Recurso formativo autónomo estructurado en lecciones y actividades.', fuente: 'TAX', relacion: 'AY-02, AY-16', fase: 'TAX/F2' },
  { id: 'GLO-18', termino: 'Guía', slug: 'guia', definicion: 'Recurso explicativo o procedimental que orienta comprensión o ejecución.', fuente: 'TAX', relacion: 'AY-02, INS-05', fase: 'TAX/F2' },
  { id: 'GLO-19', termino: 'Plantilla', slug: 'plantilla', definicion: 'Recurso instrumental reutilizable para estructurar una tarea o información.', fuente: 'TAX', relacion: 'AY-02, INS-05', fase: 'TAX/F2' },
  { id: 'GLO-20', termino: 'Objetivo', slug: 'objetivo', definicion: 'Resultado buscado, explícito y verificable dentro de un contexto.', fuente: 'WP §8, F2', relacion: 'AY-37, AY-41', fase: 'TAX/F2' },
  { id: 'GLO-21', termino: 'Formato', slug: 'formato', definicion: 'Estructura para registrar información de manera consistente.', fuente: 'Taxonomía efectiva', relacion: 'AY-02', fase: 'L1' },
  { id: 'GLO-22', termino: 'Protocolo', slug: 'protocolo', definicion: 'Procedimiento definido con condiciones, criterios y límites.', fuente: 'Taxonomía efectiva', relacion: 'AY-02', fase: 'L1' },
  { id: 'GLO-23', termino: 'Curaduría', slug: 'curaduria', definicion: 'Selección y revisión responsable de conocimiento, fuentes y pertinencia.', fuente: 'WP §15', relacion: 'INS-06', fase: 'L1' },
  { id: 'GLO-24', termino: 'Competencia', slug: 'competencia', definicion: 'Capacidad demostrada según criterios y alcance definidos.', fuente: 'WP §§8,15; CF-07', relacion: 'AY-27', fase: 'L1' },
  { id: 'GLO-25', termino: 'Misión Viva', slug: 'mision-viva', definicion: 'Experiencia orientada a retos contextualizados en el modelo pedagógico.', fuente: 'KH-PED-01; WP §10', relacion: 'INS-04', fase: 'L1' },
  { id: 'GLO-26', termino: 'Laboratorio vivo', slug: 'laboratorio-vivo', definicion: 'Entorno de experimentación y colaboración real; no certificación por sí mismo.', fuente: 'WP §12', relacion: 'INS-07', fase: 'L1' },
  { id: 'GLO-27', termino: 'Acompañamiento especializado', slug: 'acompanamiento-especializado', definicion: 'Prestación humana que apoya comprensión, contextualización o aplicación.', fuente: 'ADR-009; WP §11', relacion: 'AY-19', fase: 'L1' },
  { id: 'GLO-28', termino: 'Mentoría', slug: 'mentoria', definicion: 'Orientación contextual basada en experiencia dentro de alcance definido.', fuente: 'ADR-009', relacion: 'AY-19', fase: 'L1' },
  { id: 'GLO-29', termino: 'Asesoría técnica', slug: 'asesoria-tecnica', definicion: 'Orientación especializada dentro de competencias y límites aplicables.', fuente: 'ADR-009', relacion: 'AY-19', fase: 'L1' },
  { id: 'GLO-30', termino: 'Prestador', slug: 'prestador', definicion: 'Actor operativo responsable de una prestación autorizada.', fuente: 'ADR-009; Reservas', relacion: 'AY-33', fase: 'L1' },
  { id: 'GLO-31', termino: 'Aliado', slug: 'aliado', definicion: 'Actor con relación contextual de colaboración o comercialización; no autorización universal.', fuente: 'WP §13', relacion: 'AY-34', fase: 'L1' },
  { id: 'GLO-32', termino: 'Portafolio', slug: 'portafolio', definicion: 'Selección autorizada de evidencias y experiencias de aplicación.', fuente: 'CF-08', relacion: 'AY-26', fase: 'L1' },
  { id: 'GLO-33', termino: 'Retrato', slug: 'retracto', definicion: 'Derecho del consumidor cuando se cumplen los presupuestos legales aplicables.', fuente: 'CF-05', relacion: 'AY-12', fase: 'L1' },
  { id: 'GLO-34', termino: 'Reversión del pago', slug: 'reversion-pago', definicion: 'Mecanismo legal específico, distinto de una devolución contractual.', fuente: 'CF-05', relacion: 'AY-12', fase: 'L1' },
  { id: 'GLO-35', termino: 'Iwagé Conecta', slug: 'iwage-conecta', definicion: 'Recurso transversal de articulación de actores, capacidades y oportunidades; en diseño.', fuente: 'WP §13', relacion: 'INS-08, INS-09', fase: 'L1' },
];

export function findGloBySlug(slug: string): GloEntry | undefined {
  return GLO_ENTRIES.find((e) => e.slug === slug);
}
