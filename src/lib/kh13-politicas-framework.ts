/**
 * KH-13.4 — Mapa de políticas del Centro de Confianza (respaldo del núcleo editorial).
 *
 * Doce documentos CF-01 a CF-12. La identidad de cada entrada —id, título, slug y cobertura— NO se
 * decide aquí: reproduce `03-matriz-maestra-contenidos.md` §4 (documento por CF) y §4.1 (POL → CF),
 * más `04-matriz-cumplimiento-normativo.md` §5 (CF → controles MCN y revisor). El `contenido` es un
 * resumen del documento autorizado correspondiente en `docs/kh-13/contenidos/confianza/CF-*.md`.
 *
 * Este catálogo solo se muestra cuando el núcleo editorial no tiene una revisión publicada y vigente
 * para la clave; la autoridad de publicación es esa revisión, con su número y su sello. La paridad
 * catálogo ↔ matriz ↔ corpus la vigila `tests/kh13-politicas-matriz-identidad.test.mjs`.
 *
 * El contenido es la expresión de voluntad del operador; no sustituye dictamen de profesional
 * habilitado cuando la ley lo exija (DN-01 a DN-14 en 16-registro-firmas-kh13.md §4). El estado
 * "autorizada" significa que Dirección aprueba su publicación como posición del operador.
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
    titulo: 'Términos generales y condiciones de uso',
    contenido: `El acceso y uso del portal se rige por estos términos, en la versión vigente al momento de su uso. La cuenta es personal e intransferible y el usuario responde por la veracidad de sus datos y por el uso de sus credenciales. El portal ofrece recursos de conocimiento aplicado en el marco de la educación informal: no sustituye asesoría profesional, médica, legal o financiera habilitada. Las condiciones aplicables a una contratación son las vigentes al momento de la compra; ninguna modificación es retroactiva sin consentimiento expreso. Cada cambio se registra con número de revisión y versión, y se notifica a los usuarios activos cuando altera condiciones contractuales.`,
    alcance: 'Identificación del operador, objeto, naturaleza del servicio, acceso, obligaciones del usuario, límites, modificaciones, controversias y contacto.',
    responsablePropuesto: 'JUR/DIR',
    conceptosPol: ['POL-01', 'POL-25'],
    trazabilidadMCN: [
      'MCN-COM-01', 'MCN-COM-05', 'MCN-COM-06', 'MCN-COM-09', 'MCN-COM-10',
      'MCN-REC-06', 'MCN-FIN-01', 'MCN-FIN-06', 'MCN-FIN-08',
    ],
    clasificacion: 'contractual',
    estado: 'autorizada',
    slugPropuesto: 'terminos',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-02',
    titulo: 'Política de tratamiento de datos y aviso de privacidad',
    contenido: `Los datos personales se tratan solo para finalidades específicas: registro de cuenta, procesamiento de pagos, seguimiento de aprendizaje, publicación de portafolio (con consentimiento), comunicaciones (opt-in) y datos técnicos operativos. Las autorizaciones se separan por finalidad: los datos necesarios para la contratación no requieren consentimiento adicional, mientras que evidencias, comunicaciones y cookies sí requieren una autorización expresa y revocable; rechazar una autorización opcional no impide contratar. Cada consentimiento se registra con fecha, versión de política y canal. El portal no vende datos personales: los encargados con acceso están identificados en el aviso y se limitan a la pasarela de pagos y al alojamiento de la plataforma, en Colombia. El titular puede solicitar acceso, rectificación, supresión y portabilidad a través del formulario de contacto. Los datos se conservan mientras la cuenta esté activa o la ley lo exija. No se tratan datos de menores de 14 años sin autorización verificable del titular de la patria potestad.`,
    alcance: 'Responsable, marco normativo, categorías de datos, encargados, finalidades, bases y autorizaciones, derechos del titular, conservación, seguridad y transferencias.',
    responsablePropuesto: 'JUR/DAT',
    conceptosPol: ['POL-02', 'POL-03', 'POL-06'],
    trazabilidadMCN: [
      'MCN-DAT-01', 'MCN-DAT-02', 'MCN-DAT-03', 'MCN-DAT-04', 'MCN-DAT-05', 'MCN-DAT-06',
      'MCN-DAT-07', 'MCN-DAT-08', 'MCN-DAT-10', 'MCN-DAT-11', 'MCN-DAT-13', 'MCN-DAT-17',
    ],
    clasificacion: 'contractual',
    estado: 'autorizada',
    slugPropuesto: 'tratamiento-datos',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-03',
    titulo: 'Cookies, almacenamiento y preferencias',
    contenido: `El portal usa cookies técnicas necesarias para mantener la sesión, proteger contra falsificación de solicitudes y recordar las preferencias elegidas; su finalidad y duración están inventariadas en el documento íntegro. Al momento no emplea cookies de análisis ni de publicidad comportamental. El almacenamiento local guarda preferencias de visualización y el estado de formularios todavía no enviados. Recursos de terceros embebidos, como la videoconferencia, pueden establecer sus propias cookies conforme a su política. Las cookies técnicas no requieren consentimiento previo; si más adelante se incorporan cookies que lo exijan, se mostrará un banner con opciones claras de aceptación, rechazo y configuración, sin casillas premarcadas. El usuario puede consultar, bloquear o eliminar las cookies desde su navegador.`,
    alcance: 'Inventario de cookies y almacenamiento local, terceros, finalidades y duraciones, preferencias, consentimiento y gestión desde el navegador.',
    responsablePropuesto: 'DAT/TEC',
    conceptosPol: ['POL-04'],
    trazabilidadMCN: ['MCN-DAT-12', 'MCN-DAT-13'],
    clasificacion: 'mixta',
    estado: 'autorizada',
    slugPropuesto: 'cookies',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-04',
    titulo: 'Condiciones de compra y acceso',
    contenido: `El vendedor de los recursos y servicios ofrecidos en el portal es Estrategias Orion, salvo que una oferta particular indique otro vendedor, que entonces aparece identificado. Antes de pagar, el comprador puede consultar características, precio total con impuestos, licencia, vigencia y disponibilidad; esas condiciones quedan congeladas en el snapshot de la orden. El pago se procesa a través de la pasarela Wompi: los datos de la tarjeta no pasan por los servidores del portal y la transacción se registra para conciliación. Tras un pago exitoso el comprador recibe confirmación con el número de orden y el acceso desde Mi aprendizaje. La factura electrónica se expide conforme a la normativa vigente. Un cobro duplicado se reversa. El acceso y sus actualizaciones se rigen por la licencia de la oferta contratada y no afectan derechos ya adquiridos.`,
    alcance: 'Operador y vendedor, pasarela, información precontractual, proceso de compra, precio total, medios de pago, condiciones congeladas, acceso, vigencia, doble cobro, factura y derechos previos.',
    responsablePropuesto: 'COM/FIN/JUR',
    conceptosPol: ['POL-07', 'POL-09', 'POL-11'],
    trazabilidadMCN: [
      'MCN-COM-01', 'MCN-COM-02', 'MCN-COM-03', 'MCN-COM-04', 'MCN-COM-05', 'MCN-COM-06',
      'MCN-COM-07', 'MCN-COM-08', 'MCN-COM-11', 'MCN-COM-12', 'MCN-EDU-03', 'MCN-PI-03',
      'MCN-FIN-01', 'MCN-FIN-02', 'MCN-FIN-03', 'MCN-FIN-04', 'MCN-FIN-05', 'MCN-FIN-08',
    ],
    clasificacion: 'contractual',
    estado: 'autorizada',
    slugPropuesto: 'condiciones-de-compra',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-05',
    titulo: 'Retracto, devoluciones, reversión y reclamaciones',
    contenido: `El usuario puede solicitar retracto dentro de los 5 días hábiles siguientes a la contratación, salvo que haya iniciado el servicio con consentimiento expreso. La reversión total se procesa en máximo 3 días hábiles mediante void en la pasarela de pago. Las devoluciones parciales no se simulan con void total: se registran como ajuste con trazabilidad. Las reclamaciones se radican a través del canal PQR con número de radicado y plazo de respuesta de 5 días hábiles. La conciliación se realiza el mismo día de la decisión. Retracto, devolución contractual, reversión y garantía son mecanismos distintos y se describen por separado.`,
    alcance: 'Diferencia entre mecanismos, retracto legal, devolución contractual, reversión, garantía, radicación, plazos, conciliación y preservación de derechos.',
    responsablePropuesto: 'JUR/SOP/FIN',
    conceptosPol: ['POL-08'],
    trazabilidadMCN: [
      'MCN-COM-08', 'MCN-COM-09', 'MCN-COM-11', 'MCN-REC-01', 'MCN-REC-02', 'MCN-REC-03',
      'MCN-REC-04', 'MCN-REC-05', 'MCN-REC-06', 'MCN-REC-07', 'MCN-REC-08', 'MCN-REC-09',
      'MCN-REC-10', 'MCN-FIN-05', 'MCN-FIN-08',
    ],
    clasificacion: 'contractual',
    estado: 'autorizada',
    slugPropuesto: 'retracto-devoluciones',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-06',
    titulo: 'Acompañamientos, cancelación y reprogramación',
    contenido: `Los especialistas asignados a acompañamientos tienen formación verificada en su área y no acceden a datos financieros del estudiante. Las sesiones se programan según disponibilidad y se documentan en el expediente, con la confidencialidad propia del acompañamiento. El acompañamiento no garantiza resultados específicos: el avance depende del trabajo del estudiante. Las cancelaciones y reprogramaciones —por el beneficiario o por el especialista— siguen las condiciones de la oferta contratada y se liquidan según el saldo real registrado; no se publica un plazo único universal para todos los casos. Las reclamaciones sobre la prestación se radican por el canal indicado.`,
    alcance: 'Alcance de la sesión, vigencia, disponibilidad, cancelación y reprogramación por ambas partes, liquidación, videoconferencia, expediente, confidencialidad y habilitación.',
    responsablePropuesto: 'COM/PED/JUR',
    conceptosPol: ['POL-10', 'POL-14'],
    trazabilidadMCN: [
      'MCN-COM-12', 'MCN-REC-02', 'MCN-REC-08', 'MCN-REC-09', 'MCN-DAT-15', 'MCN-EDU-05',
      'MCN-EDU-06', 'MCN-EDU-07', 'MCN-FIN-05', 'MCN-FIN-07',
    ],
    clasificacion: 'mixta',
    estado: 'autorizada',
    slugPropuesto: 'acompanamientos',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-07',
    titulo: 'Calidad, evaluación y reconocimientos',
    contenido: `El contenido publicado pasa por un proceso de curaduría y revisión antes de su publicación, con criterios pedagógicos definidos por el operador. Los reconocimientos que emite la plataforma (constancias, insignias) acreditan participación y cumplimiento de esos criterios; no constituyen titulación oficial ni acreditación ante el Estado colombiano. La intensidad horaria, los contenidos y los criterios de evaluación están documentados en cada programa. Los reconocimientos son verificables por terceros mediante un enlace público con sello de integridad, y su corrección se solicita por el canal de soporte.`,
    alcance: 'Naturaleza educativa, curaduría y revisión de contenido, evaluación y criterios, reconocimientos, límites y corrección de constancias.',
    responsablePropuesto: 'PED/JUR',
    conceptosPol: ['POL-12', 'POL-13'],
    trazabilidadMCN: [
      'MCN-COM-04', 'MCN-COM-11', 'MCN-EDU-01', 'MCN-EDU-02', 'MCN-EDU-03', 'MCN-EDU-04',
      'MCN-EDU-07', 'MCN-EDU-08', 'MCN-EDU-09',
    ],
    clasificacion: 'informativa',
    estado: 'autorizada',
    slugPropuesto: 'calidad-evaluacion',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-08',
    titulo: 'Evidencias, proyectos y portafolio',
    contenido: `Las evidencias de aprendizaje (proyectos, ejercicios, entregas) pertenecen al estudiante y son privadas por defecto. La plataforma solo las publica en el portafolio con consentimiento expreso, revocable en cualquier momento desde Mi aprendizaje. Al revocar, la evidencia se retira del portafolio público en máximo 24 horas. El estudiante puede descargar sus evidencias cuando lo necesite. Las evidencias no se eliminan del expediente interno mientras la cuenta exista o la ley exija conservación.`,
    alcance: 'Titularidad y finalidad de la evidencia, visibilidad por defecto, autorización y consentimiento, conservación, retiro de publicación y portafolio.',
    responsablePropuesto: 'PED/DAT',
    conceptosPol: ['POL-15'],
    trazabilidadMCN: [
      'MCN-DAT-04', 'MCN-DAT-07', 'MCN-DAT-08', 'MCN-DAT-14', 'MCN-DAT-15', 'MCN-EDU-09', 'MCN-PI-04',
    ],
    clasificacion: 'mixta',
    estado: 'autorizada',
    slugPropuesto: 'evidencias-proyectos',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-09',
    titulo: 'Autoría, propiedad intelectual y licencias',
    contenido: `El contenido del portal es propiedad del operador o de sus autores, que conservan la autoría y aparecen atribuidos. El estudiante recibe una licencia personal, no exclusiva e intransferible para acceder al contenido durante la vigencia de su inscripción. No se permite la reproducción, distribución o transformación del contenido sin autorización escrita, salvo las citas con fines académicos conforme al derecho de autor vigente. Los recursos de código abierto mantienen su licencia original. Las reclamaciones por infracción de derechos se radican por el canal indicado y los derechos adquiridos en una contratación previa se preservan.`,
    alcance: 'Titularidad y atribución, contenido propio y de autores, modalidades de licencia por recurso, descarga, límite de reproducción y reclamaciones.',
    responsablePropuesto: 'ED/JUR',
    conceptosPol: ['POL-17', 'POL-19'],
    trazabilidadMCN: ['MCN-FIN-07', 'MCN-PI-01', 'MCN-PI-02', 'MCN-PI-03', 'MCN-PI-04', 'MCN-PI-05'],
    clasificacion: 'contractual',
    estado: 'autorizada',
    slugPropuesto: 'autoria-propiedad-intelectual',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-10',
    titulo: 'Comunidad, moderación y prestadores',
    contenido: `La participación en la comunidad exige respeto a otros miembros, lenguaje apropiado y contribución constructiva. No se toleran ataques personales, discriminación, spam ni contenido ilegal. La moderación puede retirar contenido y suspender cuentas que violen estas reglas; las denuncias se radican por el canal PQR con clasificación de severidad y las decisiones son apelables ante Dirección. La habilitación de autores y especialistas, sus deberes y los límites de su prestación constan en el documento íntegro. La participación comunitaria no crea por sí misma una relación contractual con el operador ni transfiere a la plataforma la responsabilidad de un servicio prestado por un tercero.`,
    alcance: 'Convivencia, moderación, reportes y medidas, revisión de decisiones, habilitación de autores y especialistas, límites de la prestación y retención de contenido.',
    responsablePropuesto: 'COMU/JUR',
    conceptosPol: ['POL-18', 'POL-20', 'POL-21'],
    trazabilidadMCN: [
      'MCN-COM-10', 'MCN-COMU-01', 'MCN-DAT-14', 'MCN-EDU-05', 'MCN-FIN-03', 'MCN-FIN-07', 'MCN-PI-04',
    ],
    clasificacion: 'mixta',
    estado: 'autorizada',
    slugPropuesto: 'comunidad-moderacion',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-11',
    titulo: 'Seguridad, IA e interoperabilidad',
    contenido: `El portal aplica controles de seguridad proporcionales a su arquitectura y no afirma un nivel de seguridad absoluto. Las vulnerabilidades se reportan por el canal indicado y se atienden con registro de la radicación y su cierre. Esta plataforma no utiliza IA para tomar decisiones que afecten derechos del usuario sin supervisión humana; las funciones de IA que se implementen no accederán a datos privados sin consentimiento específico, citarán fuentes cuando generen contenido, se abstendrán cuando no haya evidencia suficiente y derivarán a soporte humano en decisiones contractuales. La interoperabilidad con sistemas externos se realiza por referencia y finalidad, sin duplicar datos ni crear dependencias ocultas. Los secretos de configuración no se publican en interfaz, registros ni documentos.`,
    alcance: 'Seguridad del portal, reporte responsable de vulnerabilidades, límites y fuentes de IA, proveedores, interoperabilidad por finalidad y prohibiciones.',
    responsablePropuesto: 'TEC/DAT/JUR',
    conceptosPol: ['POL-05', 'POL-22', 'POL-23'],
    trazabilidadMCN: [
      'MCN-COM-07', 'MCN-DAT-01', 'MCN-DAT-08', 'MCN-DAT-09', 'MCN-DAT-11', 'MCN-DAT-16',
      'MCN-DAT-17', 'MCN-PI-05',
    ],
    clasificacion: 'mixta',
    estado: 'autorizada',
    slugPropuesto: 'seguridad-ia',
    version: '1.0',
    autorizadaEn: '2026-12-08',
  },
  {
    id: 'CF-12',
    titulo: 'Accesibilidad, inclusión y participación',
    contenido: `El operador busca que el portal sea accesible para el mayor número de personas, independientemente de sus capacidades, dispositivo o conexión. El objetivo de diseño es WCAG 2.1 nivel AA: no se afirma conformidad certificada porque no se ha realizado una auditoría completa, y las barreras que afecten compra o soporte se priorizan para corrección. Cuando una función resulte inaccesible se ofrece una alternativa razonable por un canal real. Los formatos disponibles y las condiciones de diseño móvil y de conectividad limitada se documentan en el documento íntegro. Los aliados y colaboradores aparecen identificados en la plataforma: la relación con ellos no transfiere datos personales sin consentimiento separado, cada oferta indica su vendedor y el operador no responde por servicios prestados directamente por terceros ajenos al portal.`,
    alcance: 'Compromiso y objetivo de accesibilidad, principios de diseño, formatos disponibles, ajustes y alternativas razonables, participación inclusiva y alcance respecto de aliados.',
    responsablePropuesto: 'ED/TEC/JUR',
    conceptosPol: ['POL-16', 'POL-24'],
    trazabilidadMCN: ['MCN-ACC-01', 'MCN-ACC-02', 'MCN-EDU-07'],
    clasificacion: 'mixta',
    estado: 'autorizada',
    slugPropuesto: 'accesibilidad',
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

// El mapa KH-13.4 original numeró cinco asuntos que no son los documentos de la matriz (defecto 9).
// Al re alinearlos, los slugs que el catálogo usaba dejan de existir; estas URLs se sirvieron con 200
// y canónica propia, así que se clausuran con 301 a la entrada que hoy lleva su asunto. La tabla es
// historia, no identidad: ningún slug aquí coincide con un `slugPropuesto` vigente.
export const SLUGS_JUBILADOS: Record<string, string> = {
  'transparencia-y-cambios': 'CF-01',
  'terminos-y-condiciones': 'CF-01',
  'privacidad-y-datos-personales': 'CF-02',
  'consentimientos-y-autorizaciones': 'CF-02',
  'derechos-consumidor-y-retracto': 'CF-05',
  'acompanamiento-especializado': 'CF-06',
  'certificaciones-y-constancias': 'CF-07',
  'portafolio-y-evidencias': 'CF-08',
  'propiedad-intelectual-y-licencias': 'CF-09',
  'conducta-comunitaria': 'CF-10',
  'ia-responsable-e-interoperabilidad': 'CF-11',
  'aliados-y-terceros': 'CF-12',
};

export function politicaPorSlugJubilado(slug: string): PoliticaDefinicion | undefined {
  const id = SLUGS_JUBILADOS[String(slug || '').trim().toLowerCase()];
  return id ? findPolitica(id) : undefined;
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
