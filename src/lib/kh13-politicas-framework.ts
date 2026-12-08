/**
 * KH-13.4.01 — Mapa de políticas: CF-01 a CF-12 y POL-01 a POL-25.
 *
 * Estructura de trabajo para la consolidación del Centro de Confianza.
 * Cada política tiene: id, título, alcance, responsable propuesto,
 * conceptos POL asociados, trazabilidad MCN y clasificación (informativa/contractual).
 *
 * ESTADO: Borrador de trabajo. Requiere revisión y aprobación de JUR antes de publicar.
 */

export type ClasificacionPolitica = 'informativa' | 'contractual' | 'mixta';
export type EstadoPolitica = 'borrador' | 'en_revision_juridica' | 'aprobada' | 'publicada' | 'retirada';

export interface PoliticaDefinicion {
  id: string;
  titulo: string;
  alcance: string;
  responsablePropuesto: string;
  conceptosPol: string[];
  trazabilidadMCN: string[];
  clasificacion: ClasificacionPolitica;
  estado: EstadoPolitica;
  slugPropuesto: string;
  familiaRelacionada?: string;
}

export const POLITICAS: PoliticaDefinicion[] = [
  {
    id: 'CF-01',
    titulo: 'Transparencia y cambios',
    alcance: 'Versiones, vigencia, comunicación de cambios y historial de políticas.',
    responsablePropuesto: 'JUR/DIR',
    conceptosPol: ['POL-25'],
    trazabilidadMCN: ['MCN-JUR-01', 'MCN-JUR-02'],
    clasificacion: 'informativa',
    estado: 'borrador',
    slugPropuesto: 'transparencia-y-cambios',
  },
  {
    id: 'CF-02',
    titulo: 'Privacidad y tratamiento de datos personales',
    alcance: 'Finalidades, bases legales, titulares, proveedores, países, retención, menores y derechos.',
    responsablePropuesto: 'DAT/JUR',
    conceptosPol: ['POL-01', 'POL-02', 'POL-03'],
    trazabilidadMCN: ['MCN-DAT-01', 'MCN-DAT-02', 'MCN-DAT-03', 'MCN-DAT-04'],
    clasificacion: 'contractual',
    estado: 'borrador',
    slugPropuesto: 'privacidad-y-datos-personales',
  },
  {
    id: 'CF-03',
    titulo: 'Consentimientos y autorizaciones',
    alcance: 'Autorizaciones por finalidad: necesarias, evidencias, comunicaciones, cookies y opcionales.',
    responsablePropuesto: 'DAT/JUR',
    conceptosPol: ['POL-04', 'POL-05', 'POL-06'],
    trazabilidadMCN: ['MCN-DAT-05', 'MCN-DAT-06'],
    clasificacion: 'contractual',
    estado: 'borrador',
    slugPropuesto: 'consentimientos-y-autorizaciones',
  },
  {
    id: 'CF-04',
    titulo: 'Términos y condiciones de uso',
    alcance: 'Condiciones de acceso, uso de la plataforma, cuentas y responsabilidades del usuario.',
    responsablePropuesto: 'JUR',
    conceptosPol: ['POL-07', 'POL-08', 'POL-09', 'POL-10'],
    trazabilidadMCN: ['MCN-JUR-03', 'MCN-JUR-04', 'MCN-JUR-05'],
    clasificacion: 'contractual',
    estado: 'borrador',
    slugPropuesto: 'terminos-y-condiciones',
  },
  {
    id: 'CF-05',
    titulo: 'Derechos del consumidor y retracto',
    alcance: 'Retrato, reversión, devoluciones, plazos y procedimiento de reclamaciones.',
    responsablePropuesto: 'JUR/FIN',
    conceptosPol: ['POL-11', 'POL-12'],
    trazabilidadMCN: ['MCN-JUR-06', 'MCN-FIN-01', 'MCN-FIN-02'],
    clasificacion: 'contractual',
    estado: 'borrador',
    slugPropuesto: 'derechos-consumidor-y-retracto',
  },
  {
    id: 'CF-06',
    titulo: 'Acompañamiento especializado',
    alcance: 'Habilitación de especialistas, asignación, sesiones, deberes y límites.',
    responsablePropuesto: 'OP/JUR',
    conceptosPol: ['POL-20'],
    trazabilidadMCN: ['MCN-OP-01', 'MCN-OP-02'],
    clasificacion: 'mixta',
    estado: 'borrador',
    slugPropuesto: 'acompanamiento-especializado',
  },
  {
    id: 'CF-07',
    titulo: 'Certificaciones, insignias y constancias',
    alcance: 'Naturaleza de reconocimientos, criterios, alcance y límites; no acreditación oficial automática.',
    responsablePropuesto: 'PED/JUR',
    conceptosPol: ['POL-13', 'POL-14'],
    trazabilidadMCN: ['MCN-PED-01', 'MCN-PED-02'],
    clasificacion: 'informativa',
    estado: 'borrador',
    slugPropuesto: 'certificaciones-y-constancias',
  },
  {
    id: 'CF-08',
    titulo: 'Portafolio y evidencias',
    alcance: 'Publicación de evidencias, permisos, alcance y revocación.',
    responsablePropuesto: 'DAT/PED',
    conceptosPol: ['POL-15'],
    trazabilidadMCN: ['MCN-DAT-07', 'MCN-PED-03'],
    clasificacion: 'mixta',
    estado: 'borrador',
    slugPropuesto: 'portafolio-y-evidencias',
  },
  {
    id: 'CF-09',
    titulo: 'Propiedad intelectual y licencias',
    alcance: 'Titularidad, licencia por recurso, atribución de autores y límites de reproducción.',
    responsablePropuesto: 'JUR/ED',
    conceptosPol: ['POL-17', 'POL-19'],
    trazabilidadMCN: ['MCN-JUR-07', 'MCN-JUR-08'],
    clasificacion: 'contractual',
    estado: 'borrador',
    slugPropuesto: 'propiedad-intelectual-y-licencias',
  },
  {
    id: 'CF-10',
    titulo: 'Conducta comunitaria y moderación',
    alcance: 'Convivencia, moderación, denuncias, conflictos y medidas.',
    responsablePropuesto: 'COMU/JUR',
    conceptosPol: ['POL-18', 'POL-21'],
    trazabilidadMCN: ['MCN-COMU-01'],
    clasificacion: 'mixta',
    estado: 'borrador',
    slugPropuesto: 'conducta-comunitaria',
  },
  {
    id: 'CF-11',
    titulo: 'IA responsable e interoperabilidad',
    alcance: 'Límites de IA, fuentes, datos privados; finalidades de interoperabilidad y minimización.',
    responsablePropuesto: 'TEC/JUR',
    conceptosPol: ['POL-22', 'POL-23'],
    trazabilidadMCN: ['MCN-TEC-01', 'MCN-TEC-02'],
    clasificacion: 'informativa',
    estado: 'borrador',
    slugPropuesto: 'ia-responsable-e-interoperabilidad',
  },
  {
    id: 'CF-12',
    titulo: 'Aliados y terceros',
    alcance: 'Relaciones de colaboración y comercialización; alcance contextual, no autorización universal.',
    responsablePropuesto: 'DIR/COM',
    conceptosPol: ['POL-24'],
    trazabilidadMCN: ['MCN-COM-01', 'MCN-COM-02'],
    clasificacion: 'mixta',
    estado: 'borrador',
    slugPropuesto: 'aliados-y-terceros',
  },
];

export function findPolitica(id: string): PoliticaDefinicion | undefined {
  return POLITICAS.find((p) => p.id === id);
}

export function findPoliticaBySlug(slug: string): PoliticaDefinicion | undefined {
  return POLITICAS.find((p) => p.slugPropuesto === slug);
}

export function politicasContractuales(): PoliticaDefinicion[] {
  return POLITICAS.filter((p) => p.clasificacion === 'contractual' || p.clasificacion === 'mixta');
}

export function politicasPorConcepto(polId: string): PoliticaDefinicion | undefined {
  return POLITICAS.find((p) => p.conceptosPol.includes(polId));
}
