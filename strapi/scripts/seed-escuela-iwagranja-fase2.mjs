#!/usr/bin/env node
/**
 * Siembra idempotente de la Fase 2 (Escuela BioCorral) en formacion_strapi:
 *   - 1 programa integral: `escuela-operacion-iwagranja` (8 módulos ordenados + 8 lecciones con plantilla 10 bloques)
 *   - 8 programas individuales por ruta: `iwg-ruta-<route-id>` (cada uno con su módulo y microlección)
 *
 * Uso:
 *   node data/app_formacion/strapi/scripts/seed-escuela-iwagranja-fase2.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

function loadEnvToken() {
  if (process.env.STRAPI_TOKEN || process.env.STRAPI_FORMACION_TOKEN) {
    return (process.env.STRAPI_TOKEN || process.env.STRAPI_FORMACION_TOKEN || '').trim();
  }
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    '/home/ubuntu/negocio/.env',
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const m = text.match(/^STRAPI_FORMACION_TOKEN=(.*)$/m);
    if (m?.[1]) return m[1].trim().replace(/^['"]|['"]$/g, '');
  }
  return '';
}

const FORMACION_URL = (process.env.STRAPI_URL || 'http://127.0.0.1:1341').replace(/\/+$/, '');
const FORMACION_TOKEN = loadEnvToken();

if (!FORMACION_TOKEN) {
  console.error('❌ Falta STRAPI_TOKEN o STRAPI_FORMACION_TOKEN');
  process.exit(1);
}

async function fApi(apiPath, options = {}) {
  const res = await fetch(`${FORMACION_URL}/api${apiPath}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${FORMACION_TOKEN}`,
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    // ignore parse error
  }
  if (!res.ok) {
    throw new Error(`Formacion HTTP ${res.status} ${apiPath}: ${text.slice(0, 400)}`);
  }
  return json;
}

async function getMarcaDocId(slug) {
  const res = await fApi(`/marcas-origen?status=published&filters[slug][$eq]=${encodeURIComponent(slug)}&pagination[pageSize]=1`);
  const docId = res?.data?.[0]?.documentId;
  if (!docId) throw new Error(`Marca ${slug} no encontrada. Ejecuta primero seed-marcas.mjs`);
  return docId;
}

async function upsertPrograma(slug, data) {
  const found = await fApi(`/programas?status=draft&filters[slug][$eq]=${encodeURIComponent(slug)}&pagination[pageSize]=1`);
  const existing = found?.data?.[0];
  if (existing?.documentId) {
    const upd = await fApi(`/programas/${existing.documentId}?status=published`, {
      method: 'PUT',
      body: JSON.stringify({ data }),
    });
    return upd.data;
  }
  const created = await fApi('/programas?status=published', {
    method: 'POST',
    body: JSON.stringify({ data }),
  });
  return created.data;
}

async function upsertModulo(programaDocId, orden, titulo, descripcion) {
  const found = await fApi(
    `/modulos?status=draft&filters[programa][documentId][$eq]=${encodeURIComponent(programaDocId)}&filters[orden][$eq]=${orden}&pagination[pageSize]=1`,
  );
  const existing = found?.data?.[0];
  const data = { titulo, descripcion, orden, programa: programaDocId };
  if (existing?.documentId) {
    const upd = await fApi(`/modulos/${existing.documentId}?status=published`, {
      method: 'PUT',
      body: JSON.stringify({ data }),
    });
    return upd.data;
  }
  const created = await fApi('/modulos?status=published', {
    method: 'POST',
    body: JSON.stringify({ data }),
  });
  return created.data;
}

async function upsertLeccion(moduloDocId, leccion) {
  const found = await fApi(
    `/lecciones?status=draft&filters[slug][$eq]=${encodeURIComponent(leccion.slug)}&pagination[pageSize]=1`,
  );
  const existing = found?.data?.[0];
  const data = { ...leccion, modulo: moduloDocId };
  if (existing?.documentId) {
    const upd = await fApi(`/lecciones/${existing.documentId}?status=published`, {
      method: 'PUT',
      body: JSON.stringify({ data }),
    });
    return upd.data;
  }
  const created = await fApi('/lecciones?status=published', {
    method: 'POST',
    body: JSON.stringify({ data }),
  });
  return created.data;
}

const ROUTES = [
  {
    id: 'manejo_bienestar',
    title: 'Manejo animal y bienestar',
    objective: 'Evaluar espacio, agua, ventilación y comodidad de cada alojamiento para prevenir estrés y pérdidas.',
    defaultLevel: 'L2_intro_gratis',
    inauguralLessonId: 'esc-manejo-espacio-v1',
  },
  {
    id: 'nutricion_bodega',
    title: 'Nutrición y bodega',
    objective: 'Reducir desperdicio en comederos, conservar el concentrado/forraje y calcular cobertura real de bodega.',
    defaultLevel: 'L2_intro_gratis',
    inauguralLessonId: 'esc-nutricion-comederos-v1',
  },
  {
    id: 'sanidad_bioseguridad',
    title: 'Sanidad y bioseguridad',
    objective: 'Reconocer señales tempranas de alerta, respetar tiempos de retiro y documentar bioseguridad sin improvisar.',
    defaultLevel: 'L0_esencial',
    inauguralLessonId: 'esc-sanidad-observacion-v1',
  },
  {
    id: 'produccion_calidad',
    title: 'Producción y calidad',
    objective: 'Interpretar variación de postura NTC 1240 o ganancia de peso contra la curva calibrada de la propia finca.',
    defaultLevel: 'L3_microleccion',
    inauguralLessonId: 'esc-produccion-lectura-v1',
  },
  {
    id: 'gestion_economica',
    title: 'Gestión económica',
    objective: 'Distinguir flujo de caja, costo directo por lote, margen parcial y rentabilidad neta real.',
    defaultLevel: 'L3_microleccion',
    inauguralLessonId: 'esc-economia-margen-v1',
  },
  {
    id: 'comercializacion_red',
    title: 'Comercialización y red',
    objective: 'Fijar precios con respaldo de costos reales, controlar entregas fiadas y preparar oferta comercial.',
    defaultLevel: 'L3_microleccion',
    inauguralLessonId: 'esc-comercio-oferta-v1',
  },
  {
    id: 'tecnologia_campo',
    title: 'Tecnología de campo',
    objective: 'Operar sin señal con PWA preparada, leer códigos QR/IwaTags en ronda de campo y verificar sincronización.',
    defaultLevel: 'L2_intro_gratis',
    inauguralLessonId: 'esc-tech-offline-qr-v1',
  },
  {
    id: 'sostenibilidad_mejora',
    title: 'Sostenibilidad y mejora',
    objective: 'Convertir gallinaza y bajas en compostaje seguro, valorar el autoconsumo y detectar oportunidades en registros.',
    defaultLevel: 'L2_intro_gratis',
    inauguralLessonId: 'esc-sostenibilidad-mermas-v1',
  },
];

const LESSONS = [
  {
    id: 'esc-manejo-espacio-v1',
    routeId: 'manejo_bienestar',
    title: 'Cómo revisar el espacio y bienestar donde viven mis animales',
    level: 'L2_intro_gratis',
    durationMinutes: 4,
    purposes: ['hogar', 'aprendizaje', 'reproduccion'],
    species: ['gallina', 'pollo', 'codorniz', 'pato', 'conejo', 'cuy'],
    block1FieldQuestion: '¿Están cómodos mis animales con el espacio, agua y aire que tienen hoy?',
    block2LearningBenefit: 'Detectar hacinamiento o bebederos mal regulados previene picaje, caídas de postura y enfermedades.',
    block3PlainExplanation: 'Un animal con agua fresca a la altura correcta y suficiente espacio por metro cuadrado aprovecha mejor el alimento y enferma mucho menos.',
    block4SpeciesStageExample: 'En gallinas ponedoras en piso verifica densidad recomendada y altura de bebederos al nivel del dorso; en cuyes o conejos revisa cama seca, ventilación sin corrientes directas y acceso constante a agua.',
    block5Checklist: [
      'Agua limpia y bebederos al alcance de todos los animales sin charcos en la cama.',
      'Sin olor fuerte a amoníaco ni animales amontonados en una esquina por frío o calor.',
      'Espacio suficiente para comer al mismo tiempo sin peleas ni picaje.',
    ],
    block6PracticeTask: 'Haz una ronda por el galpón o corral principal, verifica altura de agua/cama y actualiza capacidad o estado.',
    block7PracticeModuleHref: '/ubicaciones',
    block8FollowUpInsightFamily: 'reproduccion',
    block9NetworkCategory: 'tecnicos',
    block10EditorialMeta: {
      version: '1.0.0',
      sources: ['Manual Maestro Flujo Onbarding v2.3 §80', 'Guías de bienestar ICA por especie'],
      reviewedBy: 'Pendiente validación zootécnica final',
      lastReviewedAt: '2026-11-22',
      normCode: 'Res. ICA 3651 / Bienestar Animal',
      appGuideSlug: 'lugares-manejo',
    },
  },
  {
    id: 'esc-nutricion-comederos-v1',
    routeId: 'nutricion_bodega',
    title: 'Cómo identificar desperdicio en comederos y cuidar la bodega',
    level: 'L2_intro_gratis',
    durationMinutes: 5,
    purposes: ['hogar', 'ingresos', 'sostenibilidad'],
    species: ['gallina', 'pollo', 'codorniz', 'pato', 'conejo', 'cuy'],
    block1FieldQuestion: '¿El alimento está llegando realmente al animal o se pierde en la cama y la bodega?',
    block2LearningBenefit: 'Bajar desperdicio en tolvas y planificar pedidos antes de quedar sin stock evita sobrecostos y cambios bruscos de dieta.',
    block3PlainExplanation: 'Gran parte del costo diario está en la comida. Llenar comederos por encima de un tercio o apoyarlos sobre tarimas húmedas dispara pérdidas silenciosas.',
    block4SpeciesStageExample: 'En aves de postura y engorde regula la tolva al nivel del dorso del ave; en conejos y cuyes orea el forraje verde antes de servir y balancea con concentrado sobre estiba limpia.',
    block5Checklist: [
      'Comederos regulados a la altura del dorso y llenos máximo hasta 1/3–1/2 de su plato.',
      'Bultos en bodega sobre estibas separados de pared y suelo, rotando primero lo más antiguo (PEPS).',
      'Sin presencia visible de roedores ni alimento regado en la cama alrededor de tolvas.',
    ],
    block6PracticeTask: 'Pesa o mide una ración real hoy y registra la salida en bodega para verificar cuántos días de cobertura quedan.',
    block7PracticeModuleHref: '/inventarios/alimentacion',
    block8FollowUpInsightFamily: 'alimentacion',
    block9NetworkCategory: 'proveedores',
    block10EditorialMeta: {
      version: '1.0.0',
      sources: ['Manual Maestro Flujo Onbarding v2.3 §80', 'Protocolo de manejo de bodega agropecuaria'],
      reviewedBy: 'Pendiente validación nutricional',
      lastReviewedAt: '2026-11-22',
      appGuideSlug: 'alimentar-aves',
    },
  },
  {
    id: 'esc-sanidad-observacion-v1',
    routeId: 'sanidad_bioseguridad',
    title: 'Qué observar ante cambios y cómo documentar bioseguridad',
    level: 'L0_esencial',
    durationMinutes: 4,
    purposes: ['hogar', 'ingresos', 'aprendizaje', 'proyecto'],
    species: ['gallina', 'pollo', 'codorniz', 'pato', 'conejo', 'cuy'],
    block1FieldQuestion: '¿Qué señales tempranas debo anotar y cuándo detener venta/consumo por tiempo de retiro?',
    block2LearningBenefit: 'Anotar causas observables y tiempos de carencia protege la salud de tu familia, compradores y evita sanciones.',
    block3PlainExplanation: 'Observar cambios en consumo de agua, respiración o heces permite actuar temprano. Todo medicamento o antiparasitario exige respetar sus días de retiro antes de consumir o vender huevo o carne.',
    block4SpeciesStageExample: 'Si aplicas un tratamiento con 7 días de retiro a un galpón de gallinas o lote de engorde, marca la fecha de liberación en Sanidad y separa o descarta productos durante la ventana activa.',
    block5Checklist: [
      'Pediluvio o desinfección en entrada limpia y registro de ingreso de personas ajenas al corral.',
      'Revisión visual de plumaje/pelaje, secreciones, diarreas y consumo anormal de agua.',
      'Fecha límite de retiro sanitario verificada antes de despachar huevos, leche o carne.',
    ],
    block6PracticeTask: 'Verifica las alertas activas y completa la lista de chequeo sanitaria del módulo vigente (sin sustituir concepto veterinario).',
    block7PracticeModuleHref: '/sanidad/bioseguridad',
    block8FollowUpInsightFamily: 'sanidad',
    block9NetworkCategory: 'tecnicos',
    block10EditorialMeta: {
      version: '1.0.0',
      sources: ['Manual Maestro Flujo Onbarding v2.3 §80', 'Resoluciones ICA 3650–3652'],
      reviewedBy: 'Pendiente validación veterinaria',
      lastReviewedAt: '2026-11-22',
      normCode: 'ICA 3650 / Retiros',
      appGuideSlug: 'bioseguridad-bienestar',
    },
  },
  {
    id: 'esc-produccion-lectura-v1',
    routeId: 'produccion_calidad',
    title: 'Cómo leer un resultado de postura o crecimiento sin sesgos',
    level: 'L3_microleccion',
    durationMinutes: 5,
    purposes: ['hogar', 'ingresos', 'reproduccion'],
    species: ['gallina', 'pollo', 'codorniz', 'pato', 'conejo', 'cuy'],
    block1FieldQuestion: '¿Mi lote está rindiendo según su edad, su clima y el destino real de lo que produce?',
    block2LearningBenefit: 'Separar huevos/kilos rotos, reservados al hogar y disponibles para venta evita decisiones equivocadas por conteo incompleto.',
    block3PlainExplanation: 'Un descenso en la recolección puede deberse a menor número real de aves tras bajas no descontadas, calor extremo (ITH) o rotura dentro del nidal. Compara siempre contra aves activas reales y tu curva calibrada.',
    block4SpeciesStageExample: 'En ponedoras clasifica por peso según NTC 1240 y registra cuánto va al hogar vs. venta; en pollo o cuy pesa una muestra semanal en la misma hora del día para vigilar uniformidad (CV%).',
    block5Checklist: [
      'Aves o ejemplares activos al día antes de calcular porcentaje de postura o consumo por animal.',
      'Separación clara entre merma (rotos/descarte), destino al hogar y saldo comercializable.',
      'Comparación frente a la curva autocalibrada de tu propia finca en Análisis → Curvas.',
    ],
    block6PracticeTask: 'Registra hoy una recolección o muestra de peso y compara el resultado contra la curva autocalibrada en Análisis.',
    block7PracticeModuleHref: '/analisis/razas',
    block8FollowUpInsightFamily: 'huevos',
    block9NetworkCategory: 'compradores',
    block10EditorialMeta: {
      version: '1.0.0',
      sources: ['Manual Maestro Flujo Onbarding v2.3 §80', 'Norma Técnica NTC 1240'],
      reviewedBy: 'Pendiente validación zootécnica final',
      lastReviewedAt: '2026-11-22',
      normCode: 'NTC 1240',
      appGuideSlug: 'recoger-huevos',
    },
  },
  {
    id: 'esc-economia-margen-v1',
    routeId: 'gestion_economica',
    title: 'Ingreso, costo directo y margen: qué sabemos y qué falta',
    level: 'L3_microleccion',
    durationMinutes: 6,
    purposes: ['ingresos', 'aprendizaje', 'proyecto'],
    species: ['gallina', 'pollo', 'codorniz', 'pato', 'conejo', 'cuy'],
    block1FieldQuestion: '¿El dinero que entró hoy por ventas es ganancia neta o solo recuperación de caja?',
    block2LearningBenefit: 'Separar inversión de equipos, compra de inventario en bodega y costo consumido evita gastar capital de trabajo pensando que es utilidad.',
    block3PlainExplanation: 'Comprar bultos de concentrado o comederos reduce la plata en efectivo hoy, pero su costo entra al resultado solo cuando se consume o amortiza. Tampoco confundas ingreso bruto ni ahorro estimado con ganancia neta.',
    block4SpeciesStageExample: 'Si vendes 3 cubetas hoy y solo descontaste el concentrado del día, obtienes un margen parcial estimado; para conocer utilidad real debes sumar sanidad, empaque, mano de obra y servicios del lote.',
    block5Checklist: [
      'Egresos clasificados por especie/lote (directos) o marcados para reparto (indirectos).',
      'Compras de bultos ingresadas a bodega y no cargadas completas como pérdida instantánea.',
      'Revisión de qué costos faltan cuando la tarjeta muestre "margen parcial estimado".',
    ],
    block6PracticeTask: 'Anota un egreso menor o gasto directo del día asignándole especie/lote y revisa el reporte analítico.',
    block7PracticeModuleHref: '/finanzas/egresos',
    block8FollowUpInsightFamily: 'gasto',
    block9NetworkCategory: 'financiacion',
    block10EditorialMeta: {
      version: '1.0.0',
      sources: ['Manual Maestro Flujo Onbarding v2.3 §65 y §80'],
      reviewedBy: 'Pendiente validación financiero-contable',
      lastReviewedAt: '2026-11-22',
      normCode: 'Costeo Analítico Agro',
      appGuideSlug: 'balance-financiero',
    },
  },
  {
    id: 'esc-comercio-oferta-v1',
    routeId: 'comercializacion_red',
    title: 'Cómo preparar una oferta clara y revisar canales antes de vender',
    level: 'L3_microleccion',
    durationMinutes: 5,
    purposes: ['ingresos', 'proyecto'],
    species: ['gallina', 'pollo', 'codorniz', 'pato', 'conejo', 'cuy'],
    block1FieldQuestion: '¿Con qué precio mínimo cubro mis costos y cómo controlo ventas fiadas o por calibre?',
    block2LearningBenefit: 'Vender sobre costo real conocido y registrar fecha límite de cobro protege el capital de trabajo de la granja.',
    block3PlainExplanation: 'Mezclar huevos grandes en cubeta genérica o entregar a crédito sin fecha límite es una de las fugas más frecuentes de margen. Define unidad, calibre/peso, condición de pago y compara tu precio con SIPSA.',
    block4SpeciesStageExample: 'Antes de pactar entrega de huevos o aves en pie, revisa el inventario disponible real y la referencia de plaza local en Fuentes Externas; si fías, registra fecha de vencimiento en Cuentas por Cobrar.',
    block5Checklist: [
      'Cantidad disponible confirmada en inventario (sin incluir huevos rotos ni reservados al hogar).',
      'Precio unitario contrastado contra costo estimado y referencia SIPSA de la región.',
      'Si es crédito, comprador vinculado con fecha límite en Cuentas por Cobrar.',
    ],
    block6PracticeTask: 'Registra una venta real (contado o crédito) con comprador y verifica el resumen del módulo de ventas.',
    block7PracticeModuleHref: '/finanzas/ventas',
    block8FollowUpInsightFamily: 'venta',
    block9NetworkCategory: 'compradores',
    block10EditorialMeta: {
      version: '1.0.0',
      sources: ['Manual Maestro Flujo Onbarding v2.3 §80 y §82.3'],
      reviewedBy: 'Pendiente validación comercial',
      lastReviewedAt: '2026-11-22',
      appGuideSlug: 'registrar-venta',
    },
  },
  {
    id: 'esc-tech-offline-qr-v1',
    routeId: 'tecnologia_campo',
    title: 'Trabajar sin señal, usar placas QR/IwaTags y revisar pendientes',
    level: 'L2_intro_gratis',
    durationMinutes: 3,
    purposes: ['aprendizaje', 'proyecto'],
    species: ['gallina', 'pollo', 'codorniz', 'pato', 'conejo', 'cuy'],
    block1FieldQuestion: '¿Cómo aseguro que mis registros en campo sin internet queden guardados y no se pierdan?',
    block2LearningBenefit: 'Preparar la copia offline antes de salir al galpón y distinguir "guardado local" de "sincronizado" evita pérdidas y duplicados.',
    block3PlainExplanation: 'Un dato anotado en modo avión se guarda en el teléfono, no todavía en el servidor. Mantén la sesión activa, verifica el botón de copia offline en la barra superior y escanea placas QR dentro de la app.',
    block4SpeciesStageExample: 'En zonas sin cobertura en la tarde, abre la PWA instalada, escanea la placa de la puerta del galpón con Escáner QR para preseleccionar ubicación/lote y sincroniza al volver a señal.',
    block5Checklist: [
      'Copia offline descargada mientras tenías señal antes de entrar al galpón.',
      'Indicador de pendientes revisado al regresar a cobertura hasta confirmar envío.',
      'No cerrar sesión ni borrar caché del navegador mientras existan registros pendientes.',
    ],
    block6PracticeTask: 'Abre el Escáner QR de campo o revisa el estado de sincronización en la barra superior.',
    block7PracticeModuleHref: '/escanear',
    block8FollowUpInsightFamily: 'incubacion',
    block9NetworkCategory: 'formacion',
    block10EditorialMeta: {
      version: '1.0.0',
      sources: ['Manual Maestro Flujo Onbarding v2.3 Cap. XII y XVIII'],
      reviewedBy: 'Equipo Ingeniería & Campo Iwagé',
      lastReviewedAt: '2026-11-22',
      appGuideSlug: 'modo-offline-voz',
    },
  },
  {
    id: 'esc-sostenibilidad-mermas-v1',
    routeId: 'sostenibilidad_mejora',
    title: 'Aprovechar gallinaza, compostaje y consumo familiar con registros',
    level: 'L2_intro_gratis',
    durationMinutes: 4,
    purposes: ['hogar', 'sostenibilidad'],
    species: ['gallina', 'pollo', 'codorniz', 'pato', 'conejo', 'cuy'],
    block1FieldQuestion: '¿Qué valor dejan los residuos estabilizados y los productos destinados al hogar?',
    block2LearningBenefit: 'Compostar adecuadamente corta olores/moscas y documentar el destino al hogar hace visible cuánto aporta el predio.',
    block3PlainExplanation: 'La gallinaza fresca quema cultivos y dispersa patógenos, pero estabilizada térmicamente a 55–65 °C se convierte en abono aprovechable o vendible. Igual ocurre al registrar por separado lo que consume la familia.',
    block4SpeciesStageExample: 'Si destinas 12 huevos al hogar y compostas mortalidad o cama en pila 7:2:2, regístralo en Soberanía y Compostaje sin sumarlo como venta de efectivo.',
    block5Checklist: [
      'Pila de compostaje aireada y volteada según banda térmica (55–65 °C).',
      'Mortalidades retiradas en la primera ronda hacia compostera cerrada, nunca a cielo abierto.',
      'Registro separado del autoconsumo familiar en Soberanía sin mezclarlo con ventas.',
    ],
    block6PracticeTask: 'Registra un lote/evento de compostaje o el destino de autoconsumo real de hoy en Soberanía.',
    block7PracticeModuleHref: '/operaciones/compostaje',
    block8FollowUpInsightFamily: 'mortalidad',
    block9NetworkCategory: 'programas',
    block10EditorialMeta: {
      version: '1.0.0',
      sources: ['Manual Maestro Flujo Onbarding v2.3 §80 y §112', 'Protocolo POE compostaje térmico'],
      reviewedBy: 'Pendiente validación ambiental/zootécnica',
      lastReviewedAt: '2026-11-22',
      appGuideSlug: 'compostaje',
    },
  },
];

function buildBloques(lesson) {
  return [
    {
      __component: 'leccion.campo-10-pasos',
      lesson_key: lesson.id,
      purposes_json: lesson.purposes,
      species_json: lesson.species,
      block1_field_question: lesson.block1FieldQuestion,
      block2_learning_benefit: lesson.block2LearningBenefit,
      block3_plain_explanation: lesson.block3PlainExplanation,
      block4_species_stage_example: lesson.block4SpeciesStageExample,
      block5_checklist_json: lesson.block5Checklist,
      block6_practice_task: lesson.block6PracticeTask,
      block7_practice_module_href: lesson.block7PracticeModuleHref,
      block8_follow_up_insight_family: lesson.block8FollowUpInsightFamily,
      block9_network_category: lesson.block9NetworkCategory,
      block10_editorial_meta_json: lesson.block10EditorialMeta,
    },
    {
      __component: 'leccion.checklist',
      titulo: 'Lista de verificación observable en campo',
      items_json: lesson.block5Checklist,
    },
    {
      __component: 'leccion.referencia-externa',
      titulo: 'Guía paso a paso en la app BioCorral',
      fuente: 'guia_iwagranja',
      url: `https://biocorral.iwage.co/guia/${lesson.block10EditorialMeta.appGuideSlug}`,
      resumen: `Manual operativo del módulo conectado (${lesson.block7PracticeModuleHref}).`,
    },
  ];
}

async function run() {
  const marcaId = await getMarcaDocId('app_iwagranja');

  // 1. Programa integral de las 8 rutas de la Escuela BioCorral
  const flagshipSlug = 'escuela-operacion-iwagranja';
  const flagshipProg = await upsertPrograma(flagshipSlug, {
    titulo: 'Escuela de Operación de Granja BioCorral: 8 Rutas de Campo',
    slug: flagshipSlug,
    subtitulo: 'Manejo animal, nutrición, sanidad, producción, economía, comercialización, tecnología offline y sostenibilidad',
    descripcion_corta:
      'Formación práctica en campo diseñada con plantilla de 10 bloques y conectada directamente a los módulos operativos de biocorral.iwage.co.',
    descripcion:
      'Aprende a operar tu granja apoyándote en BioCorral. Cada ruta traduce buenas prácticas zootécnicas, sanitarias, financieras y de sostenibilidad en acciones concretas dentro de tu finca.',
    marca: marcaId,
    modalidad: 'microleccion_ruta',
    nivel: 'basico',
    nivel_acceso: 'L2_intro_gratis',
    requiere_pago: false,
    certificable: true,
    horas_certificadas: 8,
    fuente_externa_tipo: 'app_iwagranja_escuela',
    fuente_externa_id: flagshipSlug,
    url_vitrina_origen: 'https://biocorral.iwage.co/escuela',
    reglas_certificado_json: {
      minProgresoPct: 100,
      requiereAsistencia: false,
      requierePracticaAprobada: false,
    },
  });

  const lessonsById = new Map(LESSONS.map((l) => [l.id, l]));

  for (let i = 0; i < ROUTES.length; i++) {
    const route = ROUTES[i];
    const lesson = lessonsById.get(route.inauguralLessonId);
    const mod = await upsertModulo(flagshipProg.documentId, i + 1, route.title, route.objective);
    await upsertLeccion(mod.documentId, {
      titulo: lesson.title,
      slug: lesson.id,
      orden: 1,
      duracion_minutos: lesson.durationMinutes,
      nivel_acceso: lesson.level,
      es_preview_gratis: true,
      external_lesson_key: lesson.id,
      bloques: buildBloques(lesson),
    });

    // 2. Programa individual por ruta (para enlazar desde micro-insights o rutas temáticas)
    const routeSlug = `iwg-ruta-${route.id.replace(/_/g, '-')}`;
    const routeProg = await upsertPrograma(routeSlug, {
      titulo: `Ruta BioCorral: ${route.title}`,
      slug: routeSlug,
      subtitulo: lesson.title,
      descripcion_corta: route.objective,
      descripcion: `${route.objective}\n\nPregunta central: ${lesson.block1FieldQuestion}\n\n${lesson.block3PlainExplanation}`,
      marca: marcaId,
      modalidad: 'microleccion_ruta',
      nivel: lesson.level === 'L3_microleccion' ? 'intermedio' : 'basico',
      nivel_acceso: route.defaultLevel,
      requiere_pago: false,
      certificable: true,
      horas_certificadas: 1,
      fuente_externa_tipo: 'app_iwagranja_escuela',
      fuente_externa_id: route.id,
      url_vitrina_origen: `https://biocorral.iwage.co/escuela/${route.id}/${lesson.id}`,
      reglas_certificado_json: {
        minProgresoPct: 100,
        requiereAsistencia: false,
        requierePracticaAprobada: false,
      },
    });
    const rMod = await upsertModulo(routeProg.documentId, 1, route.title, route.objective);
    await upsertLeccion(rMod.documentId, {
      titulo: lesson.title,
      slug: `${lesson.id}-ruta`,
      orden: 1,
      duracion_minutos: lesson.durationMinutes,
      nivel_acceso: lesson.level,
      es_preview_gratis: true,
      external_lesson_key: lesson.id,
      bloques: buildBloques(lesson),
    });
  }

  console.log('✅ Fase 2 sembrada: 1 programa integral (8 módulos/8 lecciones) + 8 rutas individuales de Escuela BioCorral.');
}

run().catch((err) => {
  console.error('❌ Error sembrando Fase 2:', err);
  process.exit(1);
});
