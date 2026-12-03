#!/usr/bin/env node
/**
 * Siembra idempotente de Fase 3 en formacion_strapi:
 * 10 programas reales (2 por cada una de las 5 marcas restantes de Iwagé):
 *   - iwage_meliponas
 *   - iwage_naturaleza
 *   - iwage_cafe
 *   - iwage_hospeda
 *   - iwage_tierras
 *
 * Uso:
 *   node data/app_formacion/strapi/scripts/seed-iwage-marcas-fase3.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

function loadEnvToken() {
  if (process.env.STRAPI_TOKEN || process.env.STRAPI_FORMACION_TOKEN) {
    return (process.env.STRAPI_TOKEN || process.env.STRAPI_FORMACION_TOKEN || '').trim();
  }
  const candidates = [path.resolve(process.cwd(), '.env'), '/home/ubuntu/negocio/.env'];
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

async function upsertEdicion(codigo, data) {
  const found = await fApi(`/ediciones-cohortes?status=draft&filters[codigo][$eq]=${encodeURIComponent(codigo)}&pagination[pageSize]=1`);
  const existing = found?.data?.[0];
  if (existing?.documentId) {
    const upd = await fApi(`/ediciones-cohortes/${existing.documentId}?status=published`, {
      method: 'PUT',
      body: JSON.stringify({ data }),
    });
    return upd.data;
  }
  const created = await fApi('/ediciones-cohortes?status=published', {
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

const CATALOGO_FASE3 = [
  // 1. iwage_meliponas
  {
    marcaSlug: 'iwage_meliponas',
    slug: 'meli-prae-educativo-escolar',
    titulo: 'Guía PRAE: Diseño de Meliponarios Escolares y Polinización Nativa',
    subtitulo: 'Educación ambiental segura con abejas sin aguijón para colegios y fincas pedagógicas',
    descripcion_corta:
      'Criterios pedagógicos, de seguridad y gestión institucional para implementar proyectos escolares con abejas angelita.',
    descripcion:
      'Aprende a estructurar un Proyecto Ambiental Escolar (PRAE) alrededor de abejas nativas sin aguijón, cubriendo evaluación de riesgos, roles docentes y bitácora de polinización.',
    modalidad: 'guia_kit',
    nivel: 'basico',
    nivel_acceso: 'L2_intro_gratis',
    requiere_pago: false,
    precio_cop: null,
    certificable: true,
    horas_certificadas: 2,
    url_vitrina_origen: 'https://meliponas.iwage.co/meliponas/proyectos/lineas/prae-educativo',
    reglas_certificado_json: { minProgresoPct: 100, requiereAsistencia: false, requierePracticaAprobada: false },
    modulos: [
      {
        orden: 1,
        titulo: 'Viabilidad institucional y montaje seguro',
        descripcion: 'Del propósito educativo a la evaluación del sitio y control de visitantes.',
        lecciones: [
          {
            slug: 'meli-prae-evaluacion-sitio',
            titulo: 'Evaluación del sitio escolar y matriz de riesgos',
            orden: 1,
            duracion_minutos: 20,
            es_preview_gratis: true,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Criterios base antes de llevar colmenas a un colegio',
                contenido:
                  'Un meliponario escolar exitoso comienza definiendo cobertura sombreada, distancia a zonas de juego, especies sin aguijón (como Tetragonisca angustula) y un protocolo firmado con la coordinación académica.',
              },
              {
                __component: 'leccion.checklist',
                titulo: 'Verificación de condiciones del aula viva',
                items_json: [
                  'Especie confirmada sin aguijón y de bajo comportamiento defensivo.',
                  'Soporte techado protegido de lluvia directa, viento frío y hormigas.',
                  'Autorización institucional y responsable adulto asignado para revisiones.',
                ],
              },
              {
                __component: 'leccion.referencia-externa',
                titulo: 'Línea PRAE Educativo en Meliponas Iwagé',
                fuente: 'bitacora_iwage',
                url: 'https://meliponas.iwage.co/meliponas/proyectos/lineas/prae-educativo',
                resumen: 'Alcance técnico y pasos de evaluación institucional.',
              },
            ],
          },
          {
            slug: 'meli-prae-guia-observacion-estudiantes',
            titulo: 'Protocolo de observación pedagógica y evaluación',
            orden: 2,
            duracion_minutos: 25,
            es_preview_gratis: false,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Registro sin perturbar el nido',
                contenido:
                  'Con estudiantes se prioriza la observación externa del flujo de vuelo y la floración del jardín polinizador antes que la apertura frecuente de cajas.',
              },
              {
                __component: 'leccion.quiz',
                titulo: 'Comprobación de aprendizaje PRAE',
                puntaje_minimo: 70,
                preguntas_json: [
                  {
                    pregunta: '¿Qué se recomienda priorizar en las prácticas semanales con estudiantes?',
                    opciones: [
                      'Abrir las cajas a diario para revisar la reina',
                      'Observar el tráfico de entrada, carga de polen y floración externa',
                      'Trasladar las colmenas cada semana de salón',
                    ],
                    correcta: 1,
                    explicacion: 'Abrir el nido con demasiada frecuencia enfría la cría y atrae fóridos.',
                  },
                  {
                    pregunta: '¿Qué requisito va primero antes de instalar el meliponario?',
                    opciones: [
                      'Comprar tarros de miel',
                      'Evaluar riesgos del sitio y acordar alcance institucional',
                      'Instalar las cajas bajo sol directo',
                    ],
                    correcta: 1,
                    explicacion: 'La seguridad del entorno y los acuerdos institucionales preceden al montaje.',
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    marcaSlug: 'iwage_meliponas',
    slug: 'meli-trazabilidad-cosecha-miel',
    titulo: 'Curso de Cosecha Higiénica y Trazabilidad de Miel de Angelita',
    subtitulo: 'Buenas prácticas de extracción sin contaminación y registro por lote',
    descripcion_corta:
      'Aprende cuándo cosechar potes maduros, cómo mantener baja humedad y cómo emitir lotes trazables de miel.',
    descripcion:
      'Curso práctico orientado a meliponicultores que buscan estandarizar su cosecha higiénica con jeringas o succión limpia, maduración y trazabilidad por colmena.',
    modalidad: 'curso_asincrono',
    nivel: 'intermedio',
    nivel_acceso: 'L3_microleccion',
    requiere_pago: true,
    precio_cop: 45000,
    certificable: true,
    horas_certificadas: 4,
    url_vitrina_origen: 'https://meliponas.iwage.co/meliponas/trazabilidad/miel',
    reglas_certificado_json: { minProgresoPct: 100, requiereAsistencia: false, requierePracticaAprobada: false },
    modulos: [
      {
        orden: 1,
        titulo: 'Madurez de potes e inocuidad en cosecha',
        descripcion: 'Identificación de potes operculados y prevención de fermentación.',
        lecciones: [
          {
            slug: 'meli-cosecha-potes-operculados',
            titulo: 'Selección de potes de miel vs. potes de polen',
            orden: 1,
            duracion_minutos: 30,
            es_preview_gratis: true,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Principio de cosecha selectiva',
                contenido:
                  'Solo se extraen potes completamente cerrados (operculados) en el alza melaria, evitando perforar potes de polen o la cámara de cría.',
              },
              {
                __component: 'leccion.checklist',
                titulo: 'Lista previa a la extracción',
                items_json: [
                  'Utensilios en acero inoxidable o jeringas estériles de un solo uso.',
                  'Colmena con reservas suficientes para no comprometer el nido.',
                  'Registro del código de caja y fecha de cosecha.',
                ],
              },
            ],
          },
        ],
      },
      {
        orden: 2,
        titulo: 'Refrigeración, envasado y etiqueta de lote',
        descripcion: 'Control de humedad y cadena de frío para miel de meliponas.',
        lecciones: [
          {
            slug: 'meli-trazabilidad-cadena-frio',
            titulo: 'Conservación en frío y ficha de trazabilidad',
            orden: 1,
            duracion_minutos: 30,
            es_preview_gratis: false,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Por qué la miel de meliponas requiere refrigeración',
                contenido:
                  'Su humedad natural (23–28 %) hace indispensable la higiene estricta, el envase hermético de vidrio y almacenamiento refrigerado o deshumidificado controlado.',
              },
              {
                __component: 'leccion.referencia-externa',
                titulo: 'Sistema de trazabilidad de miel en Meliponas Iwagé',
                fuente: 'bitacora_iwage',
                url: 'https://meliponas.iwage.co/meliponas/trazabilidad/miel',
                resumen: 'Ejemplo de ficha pública de lote de miel.',
              },
            ],
          },
        ],
      },
    ],
  },

  // 2. iwage_naturaleza
  {
    marcaSlug: 'iwage_naturaleza',
    slug: 'nat-anfitrion-turismo-regenerativo',
    titulo: 'Ruta para Anfitriones de Turismo Regenerativo e Interpretación Ambiental',
    subtitulo: 'Estándares de acogida, capacidad de carga y seguridad en senderos del Tolima',
    descripcion_corta:
      'Prepara tu finca y tu equipo para recibir viajeros con protocolos claros de senderismo, interpretación y hospitalidad.',
    descripcion:
      'Formación base para nuevos anfitriones aliados de Iwagé Naturaleza: diseño de guion interpretativo, gestión de grupos pequeños y protocolos de contingencia.',
    modalidad: 'microleccion_ruta',
    nivel: 'basico',
    nivel_acceso: 'L2_intro_gratis',
    requiere_pago: false,
    precio_cop: null,
    certificable: true,
    horas_certificadas: 3,
    url_vitrina_origen: 'https://naturaleza.iwage.co/naturaleza/se-anfitrion',
    reglas_certificado_json: { minProgresoPct: 100, requiereAsistencia: false, requierePracticaAprobada: false },
    modulos: [
      {
        orden: 1,
        titulo: 'Anfitrionía responsable e interpretación del territorio',
        descripcion: 'Cómo transformar la cotidianidad rural en experiencia segura.',
        lecciones: [
          {
            slug: 'nat-preparacion-senderos-briefing',
            titulo: 'Checklist de senderos, botiquín y charla de bienvenida',
            orden: 1,
            duracion_minutos: 25,
            es_preview_gratis: true,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Los primeros 10 minutos definen la experiencia',
                contenido:
                  'Un anfitrión profesional verifica el estado del sendero el día previo, revisa hidratación disponible, señala límites claros y comunica el nivel real de exigencia física.',
              },
              {
                __component: 'leccion.checklist',
                titulo: 'Verificación pre-visita',
                items_json: [
                  'Revisión climática e hidratación lista antes de la llegada del grupo.',
                  'Botiquín básico accesible y contacto de emergencia local verificado.',
                  'Definición del cupo máximo para proteger suelo y fauna local.',
                ],
              },
            ],
          },
          {
            slug: 'nat-evaluacion-anfitrion-iwage',
            titulo: 'Evaluación de estándares de anfitrionía regenerativa',
            orden: 2,
            duracion_minutos: 20,
            es_preview_gratis: false,
            bloques: [
              {
                __component: 'leccion.quiz',
                titulo: 'Quiz de anfitrionía segura',
                puntaje_minimo: 70,
                preguntas_json: [
                  {
                    pregunta: '¿Qué criterio define el tamaño máximo de un grupo en sendero de montaña?',
                    opciones: [
                      'Llenar la finca lo más posible sin límite',
                      'La capacidad de carga del sendero y la atención segura del guía',
                      'Solo la cantidad de sillas del comedor',
                    ],
                    correcta: 1,
                    explicacion: 'El turismo regenerativo prioriza bajo impacto ambiental y seguridad.',
                  },
                ],
              },
              {
                __component: 'leccion.referencia-externa',
                titulo: 'Programa Sé Anfitrión en Iwagé Naturaleza',
                fuente: 'bitacora_iwage',
                url: 'https://naturaleza.iwage.co/naturaleza/se-anfitrion',
                resumen: 'Requisitos y vinculación a la red de anfitriones.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    marcaSlug: 'iwage_naturaleza',
    slug: 'nat-diseno-experiencias-bosque-niebla',
    titulo: 'Taller de Diseño de Experiencias Sensoriales en Bosque de Niebla',
    subtitulo: 'Inmersión de campo en el corredor Ambalá para crear itinerarios memorables',
    descripcion_corta:
      'Taller presencial para diseñar estaciones interpretativas, ritmos de caminata, gastronomía local y modelo operativo.',
    descripcion:
      'Sesión presencial guiada en terreno para co-diseñar experiencias de naturaleza rentables y sostenibles, desde el mapeo de puntos de interés hasta su ficha en Reservas Hub.',
    modalidad: 'taller_presencial',
    nivel: 'intermedio',
    nivel_acceso: 'L5_cohorte',
    requiere_pago: true,
    precio_cop: 85000,
    certificable: true,
    horas_certificadas: 6,
    url_vitrina_origen: 'https://naturaleza.iwage.co/naturaleza/programas',
    reglas_certificado_json: { minProgresoPct: 0, requiereAsistencia: true, requierePracticaAprobada: false },
    edicion: {
      codigo: 'NAT-2026-12',
      titulo: 'Cohorte Diciembre 2026 · Corredor Ambalá',
      fecha_inicio: '2026-12-05T08:00:00.000Z',
      fecha_fin: '2026-12-05T15:00:00.000Z',
      horario_texto: 'Sábado 8:00 a. m. – 3:00 p. m.',
      ubicacion_o_url: 'Corredor Bosque de Niebla · Ambalá, Ibagué',
      cupo_maximo: 12,
      estado: 'abierta',
    },
    modulos: [
      {
        orden: 1,
        titulo: 'Mapeo de estaciones y guion de recorrido',
        descripcion: 'Preparación previa al taller de campo.',
        lecciones: [
          {
            slug: 'nat-mapeo-estaciones-bosque',
            titulo: 'Estructura en 4 actos de una caminata interpretativa',
            orden: 1,
            duracion_minutos: 25,
            es_preview_gratis: true,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Del sendero al relato territorial',
                contenido:
                  'Cada salida se organiza en apertura sensorial, lectura ecológica del estrato arbóreo, encuentro con el productor/saber local y cierre reflexivo con merienda de origen.',
              },
              {
                __component: 'leccion.checklist',
                titulo: 'Equipamiento recomendado para el taller presencial',
                items_json: [
                  'Calzado de buen agarre para terreno húmedo e impermeable ligero.',
                  'Libreta de campo o celular cargado con GPS offline.',
                  'Botella reutilizable para hidratación en punto limpio.',
                ],
              },
            ],
          },
          {
            slug: 'nat-ficha-comercial-experiencia',
            titulo: 'Publicación de cupos y logística en Reservas Hub',
            orden: 2,
            duracion_minutos: 20,
            es_preview_gratis: false,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Cómo fijar cupo, tarifa neta y políticas de cancelación',
                contenido:
                  'Después del recorrido presencial validamos el costo por visitante, el punto de encuentro y la franja horaria segura para publicar la ficha en Iwagé Naturaleza.',
              },
            ],
          },
        ],
      },
    ],
  },

  // 3. iwage_cafe
  {
    marcaSlug: 'iwage_cafe',
    slug: 'cafe-metodos-extraccion-origen',
    titulo: 'Guía Práctica de Métodos de Extracción y Trazabilidad de Café de Origen',
    subtitulo: 'Proporciones, molienda, agua y recetas base para prensa, V60 y método tradicional',
    descripcion_corta:
      'Domina ratios agua/café, temperatura y curva de extracción para aprovechar cafés especiales del Tolima.',
    descripcion:
      'Guía práctica conectada al recetario de Café Iwagé para calibrar preparaciones consistentes en casa o barra rural sin equipo costoso.',
    modalidad: 'guia_kit',
    nivel: 'basico',
    nivel_acceso: 'L2_intro_gratis',
    requiere_pago: false,
    precio_cop: null,
    certificable: true,
    horas_certificadas: 2,
    url_vitrina_origen: 'https://cafe.iwage.co/cafe/recetas',
    reglas_certificado_json: { minProgresoPct: 100, requiereAsistencia: false, requierePracticaAprobada: false },
    modulos: [
      {
        orden: 1,
        titulo: 'Variables esenciales de extracción',
        descripcion: 'Molienda, temperatura, tiempo y proporción en gramos.',
        lecciones: [
          {
            slug: 'cafe-variables-extraccion-ratio',
            titulo: 'Ratio 1:15 a 1:16 y diagnóstico rápido en taza',
            orden: 1,
            duracion_minutos: 20,
            es_preview_gratis: true,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Ajustar una sola variable a la vez',
                contenido:
                  'Si la taza sabe amarga o astringente, engruesa un punto la molienda o acorta el tiempo. Si sabe ácida o aguada, afina ligeramente la molienda manteniendo agua entre 90 y 94 °C.',
              },
              {
                __component: 'leccion.checklist',
                titulo: 'Checklist de barra antes de preparar',
                items_json: [
                  'Café molido al instante según el método (grueso prensa, medio V60).',
                  'Agua limpia sin cloro y precalentado del filtro o prensa.',
                  'Pre-infusión de 30–40 segundos con doble peso de agua frente al café.',
                ],
              },
              {
                __component: 'leccion.referencia-externa',
                titulo: 'Recetario de Café Iwagé',
                fuente: 'bitacora_iwage',
                url: 'https://cafe.iwage.co/cafe/recetas',
                resumen: 'Recetas de temporada y maridajes con origen Tolima.',
              },
            ],
          },
          {
            slug: 'cafe-control-molienda-quiz',
            titulo: 'Comprobación de calibración de molienda y agua',
            orden: 2,
            duracion_minutos: 15,
            es_preview_gratis: false,
            bloques: [
              {
                __component: 'leccion.quiz',
                titulo: 'Quiz rápido de extracción',
                puntaje_minimo: 70,
                preguntas_json: [
                  {
                    pregunta: 'Para 20 g de café en V60 con ratio 1:15, ¿cuántos ml/g de agua totales se vierten?',
                    opciones: ['150 ml', '300 ml', '450 ml'],
                    correcta: 1,
                    explicacion: '20 g × 15 = 300 g (ml) de agua total.',
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    marcaSlug: 'iwage_cafe',
    slug: 'cafe-cata-calibracion-taza',
    titulo: 'Taller de Catación Sensorial y Calibración de Taza Iwagé',
    subtitulo: 'Sesión presencial para identificar atributos, defectos y perfiles de beneficio',
    descripcion_corta:
      'Catación guiada en barra con muestras lavadas, honey y naturales del corredor cafetero.',
    descripcion:
      'Experiencia formativa presencial orientada a productores, baristas y aficionados que desean entrenar memoria olfativa, evaluar fragancia/acidez/cuerpo y diferenciar calidades en mesa.',
    modalidad: 'taller_presencial',
    nivel: 'intermedio',
    nivel_acceso: 'L5_cohorte',
    requiere_pago: true,
    precio_cop: 70000,
    certificable: true,
    horas_certificadas: 4,
    url_vitrina_origen: 'https://cafe.iwage.co/cafe/visitantes',
    reglas_certificado_json: { minProgresoPct: 0, requiereAsistencia: true, requierePracticaAprobada: false },
    edicion: {
      codigo: 'CAFE-2026-12',
      titulo: 'Mesa de Catación Diciembre 2026 · Café Iwagé',
      fecha_inicio: '2026-12-06T09:00:00.000Z',
      fecha_fin: '2026-12-06T13:00:00.000Z',
      horario_texto: 'Domingo 9:00 a. m. – 1:00 p. m.',
      ubicacion_o_url: 'Barra Café Iwagé · Corredor Ambalá, Ibagué',
      cupo_maximo: 10,
      estado: 'abierta',
    },
    modulos: [
      {
        orden: 1,
        titulo: 'Protocolo de catación SCA simplificado',
        descripcion: 'Fragancia, ruptura de costra, temperaturas de evaluación y hoja sensorial.',
        lecciones: [
          {
            slug: 'cafe-protocolo-mesa-catacion',
            titulo: 'Pasos de la mesa: seco, costra y tres temperaturas',
            orden: 1,
            duracion_minutos: 25,
            es_preview_gratis: true,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Por qué evaluamos en caliente, tibio y frío',
                contenido:
                  'Los compuestos volátiles dominan en caliente, mientras que la dulzura, la limpieza en taza y eventuales defectos de fermentación se revelan con claridad cuando la infusión enfría.',
              },
              {
                __component: 'leccion.checklist',
                titulo: 'Preparación del participante para la mesa',
                items_json: [
                  'Evitar perfumes intensos o comidas muy picantes 2 horas antes.',
                  'Mantener silencio durante la ronda de evaluación en seco y ruptura.',
                  'Registrar atributos objetivos antes de compartir comentarios en voz alta.',
                ],
              },
            ],
          },
          {
            slug: 'cafe-diferenciacion-procesos-beneficio',
            titulo: 'Lavado, Honey y Natural: lectura de dulzura y acidez',
            orden: 2,
            duracion_minutos: 20,
            es_preview_gratis: false,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Impacto del beneficio en taza',
                contenido:
                  'Comparamos en mesa un mismo origen sometido a fermentación lavada limpia frente a secado con mucílago (honey) y cereza entera (natural).',
              },
            ],
          },
        ],
      },
    ],
  },

  // 4. iwage_hospeda
  {
    marcaSlug: 'iwage_hospeda',
    slug: 'hosp-estandar-operacion-turistica-rural',
    titulo: 'Protocolo de Operación Turística Rural y Hospitalidad Regenerativa',
    subtitulo: 'Estándares diarios de alistamiento, check-in autónomo y mantenimiento preventivo para fincas',
    descripcion_corta:
      'Sistematiza limpieza, inventario de amenidades, manual del huésped y comunicación con cero improvisación.',
    descripcion:
      'Ruta diseñada para propietarios y equipos de campo vinculados a Iwagé Hospeda que buscan mantener reseñas sobresalientes y vida útil prolongada de su propiedad.',
    modalidad: 'microleccion_ruta',
    nivel: 'basico',
    nivel_acceso: 'L2_intro_gratis',
    requiere_pago: false,
    precio_cop: null,
    certificable: true,
    horas_certificadas: 3,
    url_vitrina_origen: 'https://hospeda.iwage.co/hospeda/propietarios/operacion-turistica',
    reglas_certificado_json: { minProgresoPct: 100, requiereAsistencia: false, requierePracticaAprobada: false },
    modulos: [
      {
        orden: 1,
        titulo: 'Alistamiento de estancia y prevención de incidentes',
        descripcion: 'Checklist de cambio entre reservas y respuesta temprana.',
        lecciones: [
          {
            slug: 'hosp-checklist-turnaround-estancia',
            titulo: 'Ronda de alistamiento 24h antes de la llegada del huésped',
            orden: 1,
            duracion_minutos: 25,
            es_preview_gratis: true,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Inspección de agua, energía, internet y descanso',
                contenido:
                  'En zonas rurales, verificar presión de agua caliente, respaldo eléctrico, señal Wi-Fi y ventilación el día previo elimina el 90 % de reclamos durante la estadía.',
              },
              {
                __component: 'leccion.checklist',
                titulo: 'Verificación obligatoria pre check-in',
                items_json: [
                  'Agua caliente, gas y bomba hidráulica probados 24 horas antes.',
                  'Lencería sin humedad ni manchas y cocina inventariada completa.',
                  'Instrucciones de acceso, parqueo y emergencia enviadas por WhatsApp.',
                ],
              },
            ],
          },
          {
            slug: 'hosp-quiz-protocolo-anfitrion',
            titulo: 'Comprobación del estándar operativo Hospeda',
            orden: 2,
            duracion_minutos: 20,
            es_preview_gratis: false,
            bloques: [
              {
                __component: 'leccion.quiz',
                titulo: 'Quiz de operación hotelera rural',
                puntaje_minimo: 70,
                preguntas_json: [
                  {
                    pregunta: '¿Qué es lo más efectivo para evitar sorpresas negativas al llegar el huésped de noche?',
                    opciones: [
                      'Revisar solo cuando el huésped llama',
                      'Ejecutar checklist de servicios e instrucciones claras al menos 24h antes',
                      'Dejar la luz apagada en el acceso',
                    ],
                    correcta: 1,
                    explicacion: 'La prevención 24h antes permite resolver cualquier falla técnica con margen.',
                  },
                ],
              },
              {
                __component: 'leccion.referencia-externa',
                titulo: 'Operación Turística para Propietarios en Iwagé Hospeda',
                fuente: 'bitacora_iwage',
                url: 'https://hospeda.iwage.co/hospeda/propietarios/operacion-turistica',
                resumen: 'Modelo completo de operación e integración con Naturaleza.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    marcaSlug: 'iwage_hospeda',
    slug: 'hosp-modelo-renta-corta-finca',
    titulo: 'Curso de Gestión y Rentabilidad en Renta Corta Rural',
    subtitulo: 'Estructura de tarifas dinámicas, ocupación real, gastos operativos y RNT en Colombia',
    descripcion_corta:
      'Calcula punto de equilibrio, comisiones de canales, reserva de mantenimiento y cumplimiento normativo.',
    descripcion:
      'Curso orientado a propietarios de cabañas y fincas que desean profesionalizar su estrategia comercial de renta corta con métricas financieras claras.',
    modalidad: 'curso_asincrono',
    nivel: 'intermedio',
    nivel_acceso: 'L3_microleccion',
    requiere_pago: true,
    precio_cop: 95000,
    certificable: true,
    horas_certificadas: 5,
    url_vitrina_origen: 'https://hospeda.iwage.co/hospeda/propietarios/renta-corta',
    reglas_certificado_json: { minProgresoPct: 100, requiereAsistencia: false, requierePracticaAprobada: false },
    modulos: [
      {
        orden: 1,
        titulo: 'Estructura de ingresos, costos variables y tarifa piso',
        descripcion: 'Tarifa mínima por noche para no perder margen.',
        lecciones: [
          {
            slug: 'hosp-calculo-tarifa-piso-noche',
            titulo: 'Cómo calcular tarifa piso y reserva de reposición',
            orden: 1,
            duracion_minutos: 30,
            es_preview_gratis: true,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Nunca compitas bajando por debajo de tu costo marginal',
                contenido:
                  'Cada reserva consume lavandería, aseo, servicios públicos, comisiones y desgaste de mobiliario. Sumar un 8–10 % de fondo de reposición protege el activo a largo plazo.',
              },
            ],
          },
        ],
      },
      {
        orden: 2,
        titulo: 'Cumplimiento normativo y distribución directa sin comisiones',
        descripcion: 'RNT, SIRE/TRA y conversión hacia canal propio Reservas Hub.',
        lecciones: [
          {
            slug: 'hosp-canal-directo-rnt-tra',
            titulo: 'Registro Nacional de Turismo, TRA y reserva directa',
            orden: 1,
            duracion_minutos: 25,
            es_preview_gratis: false,
            bloques: [
              {
                __component: 'leccion.referencia-externa',
                titulo: 'Modelo de Renta Corta en Iwagé Hospeda',
                fuente: 'bitacora_iwage',
                url: 'https://hospeda.iwage.co/hospeda/propietarios/renta-corta',
                resumen: 'Detalle del acompañamiento para propietarios.',
              },
            ],
          },
        ],
      },
    ],
  },

  // 5. iwage_tierras
  {
    marcaSlug: 'iwage_tierras',
    slug: 'tierras-protocolo-vap-propietarios',
    titulo: 'Guía de Autoevaluación VAP: Documentación y Valoración de Predios Rurales',
    subtitulo: 'Cómo organizar certificado de tradición, uso del suelo y evidencia física antes de vender',
    descripcion_corta:
      'Prepara el expediente completo de tu finca o lote bajo el Protocolo VAP para acelerar negociaciones transparentes.',
    descripcion:
      'Guía práctica de Iwagé Tierras que explica paso a paso qué documentos legales, ambientales y productivos hacen verificable un predio rural en el mercado.',
    modalidad: 'guia_kit',
    nivel: 'basico',
    nivel_acceso: 'L2_intro_gratis',
    requiere_pago: false,
    precio_cop: null,
    certificable: true,
    horas_certificadas: 2,
    url_vitrina_origen: 'https://tierras.iwage.co/tierras/protocolo-vap',
    reglas_certificado_json: { minProgresoPct: 100, requiereAsistencia: false, requierePracticaAprobada: false },
    modulos: [
      {
        orden: 1,
        titulo: 'Los pilares del expediente VAP',
        descripcion: 'Orden jurídico, contexto ambiental, acceso y capacidad productiva.',
        lecciones: [
          {
            slug: 'tierras-vap-expediente-basico',
            titulo: 'Carpeta jurídica y técnica mínima antes de publicar un predio',
            orden: 1,
            duracion_minutos: 20,
            es_preview_gratis: true,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Transparencia desde el día uno',
                contenido:
                  'Contar con folio de matrícula reciente, levantamiento topográfico concordante con linderos, concesiones de agua o servidumbres claras evita caídas en promesa de compraventa.',
              },
              {
                __component: 'leccion.checklist',
                titulo: 'Documentos clave para la autoevaluación VAP',
                items_json: [
                  'Certificado de Tradición y Libertad vigente (< 30 días).',
                  'Paz y salvo predial y ficha catastral / plano georreferenciado.',
                  'Soporte de vías de acceso, servidumbres y disponibilidad hídrica real.',
                ],
              },
              {
                __component: 'leccion.referencia-externa',
                titulo: 'Protocolo VAP en Iwagé Tierras',
                fuente: 'bitacora_iwage',
                url: 'https://tierras.iwage.co/tierras/protocolo-vap',
                resumen: 'Autoevaluación en 3 pasos para propietarios.',
              },
            ],
          },
          {
            slug: 'tierras-vap-quiz-validacion',
            titulo: 'Quiz de preparación documental predial',
            orden: 2,
            duracion_minutos: 15,
            es_preview_gratis: false,
            bloques: [
              {
                __component: 'leccion.quiz',
                titulo: 'Comprobación del Protocolo VAP',
                puntaje_minimo: 70,
                preguntas_json: [
                  {
                    pregunta: '¿Qué documento permite verificar gravámenes, hipotecas o limitaciones vigentes de un predio?',
                    opciones: [
                      'Una factura de servicios públicos',
                      'El Certificado de Tradición y Libertad vigente',
                      'Una foto aérea sin coordenadas',
                    ],
                    correcta: 1,
                    explicacion: 'El Certificado de Tradición refleja la historia jurídica y gravámenes actuales.',
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    marcaSlug: 'iwage_tierras',
    slug: 'tierras-debida-diligencia-compra-rural',
    titulo: 'Curso de Debida Diligencia Predial, Uso del Suelo y Compra Rural Segura',
    subtitulo: 'Checklist técnico, notarial y ambiental para evaluar fincas antes de ofertar',
    descripcion_corta:
      'Evita vicios ocultos en compra de tierra rural: revisa EOT/POT, rondas hídricas, gastos de cierre y título.',
    descripcion:
      'Curso práctico dirigido a compradores e inversionistas rurales para contrastar linderos físicos contra escritura, restricciones ambientales (Cortolima/POMCA) y costos notariales reales.',
    modalidad: 'curso_asincrono',
    nivel: 'intermedio',
    nivel_acceso: 'L3_microleccion',
    requiere_pago: true,
    precio_cop: 120000,
    certificable: true,
    horas_certificadas: 6,
    url_vitrina_origen: 'https://tierras.iwage.co/tierras/comprar',
    reglas_certificado_json: { minProgresoPct: 100, requiereAsistencia: false, requierePracticaAprobada: false },
    modulos: [
      {
        orden: 1,
        titulo: 'Lectura jurídica y verificación física de cabida y linderos',
        descripcion: 'Cómo cruzar escritura, folio y levantamiento topográfico.',
        lecciones: [
          {
            slug: 'tierras-diligencia-linderos-servidumbres',
            titulo: 'Verificación de cabida, linderos y servidumbres de tránsito',
            orden: 1,
            duracion_minutos: 30,
            es_preview_gratis: true,
            bloques: [
              {
                __component: 'leccion.texto-enriquecido',
                titulo: 'Lo que ves en campo debe coincidir con la escritura',
                contenido:
                  'Las discrepancias de área superiores al margen catastral o vías de ingreso sin servidumbre constituida en folio son las causas más frecuentes de litigio rural.',
              },
            ],
          },
        ],
      },
      {
        orden: 2,
        titulo: 'Uso del suelo, determinantes ambientales y gastos de cierre',
        descripcion: 'POT/EOT, aislamientos hídricos y presupuesto notarial.',
        lecciones: [
          {
            slug: 'tierras-uso-suelo-gastos-cierre',
            titulo: 'Determinantes ambientales y cálculo de escritura y registro',
            orden: 1,
            duracion_minutos: 30,
            es_preview_gratis: false,
            bloques: [
              {
                __component: 'leccion.referencia-externa',
                titulo: 'Herramientas de compra en Iwagé Tierras',
                fuente: 'bitacora_iwage',
                url: 'https://tierras.iwage.co/tierras/comprar',
                resumen: 'Calculadoras notariales y guía de compra segura.',
              },
            ],
          },
        ],
      },
    ],
  },
];

async function run() {
  for (const item of CATALOGO_FASE3) {
    const marcaId = await getMarcaDocId(item.marcaSlug);
    const prog = await upsertPrograma(item.slug, {
      titulo: item.titulo,
      slug: item.slug,
      subtitulo: item.subtitulo,
      descripcion_corta: item.descripcion_corta,
      descripcion: item.descripcion,
      marca: marcaId,
      modalidad: item.modalidad,
      nivel: item.nivel,
      nivel_acceso: item.nivel_acceso,
      requiere_pago: item.requiere_pago,
      precio_cop: item.precio_cop,
      moneda: 'COP',
      certificable: item.certificable,
      horas_certificadas: item.horas_certificadas,
      fuente_externa_tipo: 'app_iwage_fase3',
      fuente_externa_id: item.slug,
      url_vitrina_origen: item.url_vitrina_origen,
      reglas_certificado_json: item.reglas_certificado_json,
    });

    if (item.edicion) {
      await upsertEdicion(item.edicion.codigo, {
        ...item.edicion,
        programa: prog.documentId,
      });
    }

    for (const modDef of item.modulos) {
      const mod = await upsertModulo(prog.documentId, modDef.orden, modDef.titulo, modDef.descripcion);
      for (const lecDef of modDef.lecciones) {
        await upsertLeccion(mod.documentId, lecDef);
      }
    }

    console.log(`✅ Sembrado [${item.marcaSlug}] ${item.slug}`);
  }
}

run().catch((err) => {
  console.error('❌ Error sembrando Fase 3:', err);
  process.exit(1);
});
