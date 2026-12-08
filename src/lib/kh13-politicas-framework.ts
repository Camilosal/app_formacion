/**
 * KH-13.4 — Mapa de políticas del Centro de Confianza.
 *
 * CF-01 a CF-12 con contenido autorizado por Dirección (DIR) el 2026-12-08.
 * El contenido es la expresión de voluntad del operador; no sustituye dictamen
 * de profesional habilitado cuando la ley lo exija (DN-01 a DN-14 en
 * 16-registro-firmas-kh13.md §4). El estado "autorizada" significa que
 * Dirección aprueba su publicación como posición del operador.
 */

export type ClasificacionPolitica = 'informativa' | 'contractual' | 'mixta';
export type EstadoPolitica = 'borrador' | 'autorizada' | 'publicada' | 'retirada';

export interface PoliticaDefinicion {
  id: string;
  titulo: string;
  contenido: string;
  alcance: string;
  responsablePropuesto: string;
  conceptosPol: string[];
  trazabilidadMCN: string[];
  clasificacion: ClasificacionPolitica;
  estado: EstadoPolitica;
  slugPropuesto: string;
  familiaRelacionada?: string;
  version: string;
  autorizadaEn: string;
}

export const POLITICAS: PoliticaDefinicion[] = [
  {
    id: 'CF-01',
    titulo: 'Transparencia y cambios',
    contenido: `Esta plataforma publica sus políticas con versión, fecha y sello de integridad. Cada cambio se registra con número de revisión y se notifica a los usuarios activos cuando altera condiciones contractuales. El historial completo está disponible en este centro de confianza. Las condiciones aplicables son las vigentes al momento de cada contratación; ninguna modificación es retroactiva sin consentimiento expreso.`,
    alcance: 'Versiones, vigencia, comunicación de cambios y historial de políticas.',
    responsablePropuesto: 'DIR',
    conceptosPol: ['POL-25'],
    trazabilidadMCN: ['MCN-JUR-01', 'MCN-JUR-02'],
    clasificacion: 'informativa',
    estado: 'autorizada',
    slugPropuesto: 'transparencia-y-cambios',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-02',
    titulo: 'Privacidad y tratamiento de datos personales',
    contenido: `Los datos personales se recopilan solo para finalidades específicas: registro de cuenta, procesamiento de pagos, seguimiento de aprendizaje, publicación de portafolio (con consentimiento), comunicaciones (opt-in) y datos técnicos operativos. No se venden datos a terceros. Los proveedores con acceso son: Wompi (pagos, Colombia), Strapi/PostgreSQL (alojamiento, Colombia). Los datos se conservan mientras la cuenta esté activa o la ley lo exija. El titular puede solicitar acceso, rectificación, supresión y portabilidad escribiendo a través del formulario de contacto, sección "Derechos y reclamaciones". No se procesan datos de menores de 14 años sin autorización verificable del titular de la patria potestad.`,
    alcance: 'Finalidades, bases legales, titulares, proveedores, países, retención, menores y derechos.',
    responsablePropuesto: 'DIR',
    conceptosPol: ['POL-01', 'POL-02', 'POL-03', 'POL-16'],
    trazabilidadMCN: ['MCN-DAT-01', 'MCN-DAT-02', 'MCN-DAT-03', 'MCN-DAT-04'],
    clasificacion: 'contractual',
    estado: 'autorizada',
    slugPropuesto: 'privacidad-y-datos-personales',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-03',
    titulo: 'Consentimientos y autorizaciones',
    contenido: `Las autorizaciones se separan por finalidad. Los datos necesarios para la contratación no requieren consentimiento adicional (base legal: ejecución contractual). La publicación de evidencias en el portafolio requiere consentimiento expreso y revocable. Las comunicaciones comerciales requieren opt-in activo (sin casillas preseleccionadas). Las cookies técnicas son necesarias; las analíticas requieren aceptación. Rechazar un consentimiento opcional no impide la contratación. Cada consentimiento se registra con fecha, versión de política y canal.`,
    alcance: 'Autorizaciones por finalidad: necesarias, evidencias, comunicaciones, cookies y opcionales.',
    responsablePropuesto: 'DIR',
    conceptosPol: ['POL-04', 'POL-05', 'POL-06'],
    trazabilidadMCN: ['MCN-DAT-05', 'MCN-DAT-06'],
    clasificacion: 'contractual',
    estado: 'autorizada',
    slugPropuesto: 'consentimientos-y-autorizaciones',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-04',
    titulo: 'Términos y condiciones de uso',
    contenido: `El acceso a la plataforma implica aceptar estas condiciones. La cuenta es personal e intransferible. El usuario es responsable de la veracidad de sus datos y del uso de sus credenciales. El contenido de los cursos es para uso personal; está prohibida su redistribución. La plataforma puede suspender cuentas que violen estas condiciones o la ley. El operador se reserva el derecho de modificar la oferta educativa; los cambios no afectan inscripciones ya confirmadas.`,
    alcance: 'Condiciones de acceso, uso de la plataforma, cuentas y responsabilidades del usuario.',
    responsablePropuesto: 'DIR',
    conceptosPol: ['POL-07', 'POL-08', 'POL-09', 'POL-10'],
    trazabilidadMCN: ['MCN-JUR-03', 'MCN-JUR-04', 'MCN-JUR-05'],
    clasificacion: 'contractual',
    estado: 'autorizada',
    slugPropuesto: 'terminos-y-condiciones',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-05',
    titulo: 'Derechos del consumidor y retracto',
    contenido: `El usuario puede solicitar retracto dentro de los 5 días hábiles siguientes a la contratación, salvo que haya iniciado el servicio con consentimiento expreso. La reversión total se procesa en máximo 3 días hábiles mediante void en la pasarela de pago. Las devoluciones parciales no se simulan con void total: se registran como ajuste fuera de sistema con trazabilidad. Las reclamaciones se radican a través del canal PQR con número de radicado y plazo de respuesta de 5 días hábiles. La conciliación se realiza el mismo día de la decisión.`,
    alcance: 'Retrato, reversión, devoluciones, plazos y procedimiento de reclamaciones.',
    responsablePropuesto: 'DIR',
    conceptosPol: ['POL-11', 'POL-12'],
    trazabilidadMCN: ['MCN-JUR-06', 'MCN-FIN-01', 'MCN-FIN-02'],
    clasificacion: 'contractual',
    estado: 'autorizada',
    slugPropuesto: 'derechos-consumidor-y-retracto',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-06',
    titulo: 'Acompañamiento especializado',
    contenido: `Los especialistas asignados a acompañamientos tienen formación verificada en su área. Las sesiones se programan según disponibilidad y se documentan en el expediente del estudiante. El acompañamiento no garantiza resultados específicos; el avance depende del compromiso del estudiante. El especialista no accede a datos financieros del estudiante. Las sesiones se cancelan con mínimo 24 horas de anticipación.`,
    alcance: 'Habilitación de especialistas, asignación, sesiones, deberes y límites.',
    responsablePropuesto: 'DIR',
    conceptosPol: ['POL-20'],
    trazabilidadMCN: ['MCN-OP-01', 'MCN-OP-02'],
    clasificacion: 'mixta',
    estado: 'autorizada',
    slugPropuesto: 'acompanamiento-especializado',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-07',
    titulo: 'Certificaciones, insignias y constancias',
    contenido: `Los reconocimientos que emite esta plataforma (constancias, insignias, certificados de_completion) acreditan participación y cumplimiento de criterios pedagógicos definidos por el operador. No constituyen titulación oficial ni acreditación ante el Estado colombiano salvo que se indique explícitamente. La intensidad horaria, los contenidos y los criterios de evaluación están documentados en cada programa. Los reconocimientos son verificables por terceros mediante un enlace público con sello de integridad.`,
    alcance: 'Naturaleza de reconocimientos, criterios, alcance y límites; no acreditación oficial automática.',
    responsablePropuesto: 'DIR',
    conceptosPol: ['POL-13', 'POL-14'],
    trazabilidadMCN: ['MCN-PED-01', 'MCN-PED-02'],
    clasificacion: 'informativa',
    estado: 'autorizada',
    slugPropuesto: 'certificaciones-y-constancias',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-08',
    titulo: 'Portafolio y evidencias',
    contenido: `Las evidencias de aprendizaje (proyectos, ejercicios, entregas) pertenecen al estudiante. La plataforma puede publicarlas en el portafolio público solo con consentimiento expreso, revocable en cualquier momento desde "Mi aprendizaje". Al revocar, la evidencia se retira del portafolio público en máximo 24 horas. El estudiante puede descargar sus evidencias en cualquier momento. Las evidencias no se eliminan del expediente interno mientras la cuenta exista o la ley exija conservación.`,
    alcance: 'Publicación de evidencias, permisos, alcance y revocación.',
    responsablePropuesto: 'DIR',
    conceptosPol: ['POL-15'],
    trazabilidadMCN: ['MCN-DAT-07', 'MCN-PED-03'],
    clasificacion: 'mixta',
    estado: 'autorizada',
    slugPropuesto: 'portafolio-y-evidencias',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-09',
    titulo: 'Propiedad intelectual y licencias',
    contenido: `El contenido de los cursos (textos, videos, materiales) es propiedad del operador o de sus autores con licencia de uso. El estudiante recibe una licencia personal, no exclusiva e intransferible para acceder al contenido durante la vigencia de su inscripción. No se permite la reproducción, distribución o transformación del contenido sin autorización escrita. Las citas con fines académicos siguen las reglas de derecho de autor vigentes. Los recursos de código abierto mantienen su licencia original.`,
    alcance: 'Titularidad, licencia por recurso, atribución de autores y límites de reproducción.',
    responsablePropuesto: 'DIR',
    conceptosPol: ['POL-17', 'POL-19'],
    trazabilidadMCN: ['MCN-JUR-07', 'MCN-JUR-08'],
    clasificacion: 'contractual',
    estado: 'autorizada',
    slugPropuesto: 'propiedad-intelectual-y-licencias',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-10',
    titulo: 'Conducta comunitaria y moderación',
    contenido: `La participación en la comunidad exige respeto a otros miembros, lenguaje apropiado y contribución constructiva. No se toleran ataques personales, discriminación, spam ni contenido ilegal. La moderación puede retirar contenido y suspender cuentas que violen estas reglas. Las denuncias se radican por el canal PQR con clasificación de severidad. El moderador actúa como árbitro; sus decisiones son apelables ante Dirección.`,
    alcance: 'Convivencia, moderación, denuncias, conflictos y medidas.',
    responsablePropuesto: 'DIR',
    conceptosPol: ['POL-18', 'POL-21'],
    trazabilidadMCN: ['MCN-COMU-01'],
    clasificacion: 'mixta',
    estado: 'autorizada',
    slugPropuesto: 'conducta-comunitaria',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-11',
    titulo: 'IA responsable e interoperabilidad',
    contenido: `Esta plataforma no utiliza IA para tomar decisiones que afecten derechos del usuario sin supervisión humana. Las funciones de IA que se implementen en el futuro: (1) no accederán a datos privados sin consentimiento específico, (2) citarán fuentes cuando generen contenido, (3) se abstendrán cuando no haya evidencia suficiente, (4) derivarán a soporte humano para decisiones contractuales. La interoperabilidad con sistemas externos (Iwagé Conecta) se realiza por referencia y finalidad, sin duplicar datos ni crear dependencias ocultas.`,
    alcance: 'Límites de IA, fuentes, datos privados; finalidades de interoperabilidad y minimización.',
    responsablePropuesto: 'DIR',
    conceptosPol: ['POL-22', 'POL-23'],
    trazabilidadMCN: ['MCN-TEC-01', 'MCN-TEC-02'],
    clasificacion: 'informativa',
    estado: 'autorizada',
    slugPropuesto: 'ia-responsable-e-interoperabilidad',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-12',
    titulo: 'Aliados y terceros',
    contenido: `Los aliados comerciales y colaboradores aparecen identificados en la plataforma. La relación con aliados no transfiere datos personales sin consentimiento separado ni constituye autorización universal de representación. Cada oferta de tercero identifica claramente al vendedor y al operador de la plataforma. Los contratos de intermediación con aliados definen responsabilidades de cada parte. El operador no responde por servicios prestados directamente por terceros ajenos a la plataforma.`,
    alcance: 'Relaciones de colaboración y comercialización; alcance contextual, no autorización universal.',
    responsablePropuesto: 'DIR',
    conceptosPol: ['POL-24'],
    trazabilidadMCN: ['MCN-COM-01', 'MCN-COM-02'],
    clasificacion: 'mixta',
    estado: 'autorizada',
    slugPropuesto: 'aliados-y-terceros',
    version: '1.0',
    autorizadaEn: '2026-12-08',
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

export function politicasPublicadas(): PoliticaDefinicion[] {
  return POLITICAS.filter((p) => p.estado === 'autorizada' || p.estado === 'publicada');
}
