#!/usr/bin/env node
/**
 * Siembra idempotente de los 3 pilotos de Fase 1 en formacion_strapi:
 *   1. Granja Iwagé: Taller de Meliponicultura básica + 2 módulos + 4 lecciones + edición MELI-2026-11
 *   2. Espacios Plus: recursos (guías/planos/plantillas) + actividades desde espacios_plus_strapi
 *   3. Marca Personal: productos digitales desde marca_personal_strapi
 *
 * Uso:
 *   STRAPI_URL=http://127.0.0.1:1341 STRAPI_TOKEN=... node scripts/seed-pilotos-fase1.mjs
 */

const FORMACION_URL = (process.env.STRAPI_URL || 'http://127.0.0.1:1341').replace(/\/+$/, '');
const FORMACION_TOKEN = (process.env.STRAPI_TOKEN || process.env.STRAPI_FORMACION_TOKEN || '').trim();
const ESPACIOS_URL = (process.env.ESPACIOS_STRAPI_URL || 'http://127.0.0.1:1340').replace(/\/+$/, '');
const MP_URL = (process.env.MP_STRAPI_URL || 'http://127.0.0.1:1337').replace(/\/+$/, '');

if (!FORMACION_TOKEN) {
  console.error('❌ Falta STRAPI_TOKEN o STRAPI_FORMACION_TOKEN');
  process.exit(1);
}

async function fApi(path, options = {}) {
  const res = await fetch(`${FORMACION_URL}/api${path}`, {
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
  try { json = text ? JSON.parse(text) : {}; } catch {}
  if (!res.ok) {
    throw new Error(`Formacion HTTP ${res.status} ${path}: ${text.slice(0, 350)}`);
  }
  return json;
}

async function sourceGet(base, path) {
  try {
    const res = await fetch(`${base}/api${path}`, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return [];
    const json = await res.json();
    return json.data || [];
  } catch {
    return [];
  }
}

async function getMarcaDocId(slug) {
  const res = await fApi(`/marcas-origen?status=published&filters[slug][$eq]=${encodeURIComponent(slug)}&pagination[pageSize]=1`);
  const docId = res?.data?.[0]?.documentId;
  if (!docId) throw new Error(`Marca ${slug} no encontrada. Ejecuta primero seed-marcas.mjs`);
  return docId;
}

async function upsertDraftPublished(endpoint, filterField, filterValue, data) {
  const found = await fApi(`/${endpoint}?status=draft&filters[${filterField}][$eq]=${encodeURIComponent(filterValue)}&pagination[pageSize]=1`);
  const existing = found?.data?.[0];
  if (existing?.documentId) {
    const upd = await fApi(`/${endpoint}/${existing.documentId}?status=published`, {
      method: 'PUT',
      body: JSON.stringify({ data }),
    });
    return upd.data;
  }
  const created = await fApi(`/${endpoint}?status=published`, {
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

function parsePriceCop(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw > 0 ? raw : null;
  if (!raw) return null;
  const lower = String(raw).toLowerCase();
  if (lower.includes('gratis')) return null;
  const digits = String(raw).replace(/[^0-9]/g, '');
  if (!digits) return null;
  const n = parseInt(digits, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

async function seedPilotoGranja() {
  console.log('\n🐝 Piloto 1: Granja Iwagé — Meliponicultura básica');
  const marcaDocId = await getMarcaDocId('iwage_granja');
  const prog = await upsertDraftPublished('programas', 'slug', 'taller-meliponicultura-basica', {
    titulo: 'Meliponicultura básica: tu primera colmena sin aguijón',
    slug: 'taller-meliponicultura-basica',
    subtitulo: 'Dos días entre la bitácora y el meliponario validado de la Granja Iwagé',
    descripcion_corta: 'Taller práctico de 2 días en Ambalá, Ibagué: biología de abejas meliponas, especies regionales, manejo de caja, flora melífera y primera cosecha.',
    descripcion: 'Taller derivado del experimento validado del meliponario Iwagé.\n\nIncluye estudio previo de los módulos 1 y 2 en bitácora, práctica directa en el meliponario con colmenas Angelita, materiales de práctica, refrigerios y certificado verificable.',
    marca: marcaDocId,
    modalidad: 'taller_presencial',
    nivel: 'basico',
    nivel_acceso: 'L5_cohorte',
    requiere_pago: true,
    precio_cop: 60000,
    moneda: 'COP',
    reservas_recurso_slug: 'taller-meliponicultura-basica-meli-2026-11',
    fuente_externa_tipo: 'app_iwage_taller',
    fuente_externa_id: 'taller-meliponicultura-basica',
    url_vitrina_origen: 'https://granja.iwage.co/granja/servicios/taller-meliponicultura-basica',
    certificable: true,
    horas_certificadas: 14,
    reglas_certificado_json: {
      minProgresoPct: 0,
      requiereAsistencia: true,
      requierePracticaAprobada: false,
    },
  });

  const mod1 = await upsertModulo(prog.documentId, 1, 'Día 1 · Fundamento y lectura de caja', 'Biología de las abejas sin aguijón y reconocimiento en campo.');
  const mod2 = await upsertModulo(prog.documentId, 2, 'Día 2 · Flora, manejo y cosecha', 'Cuidado del meliponario, registro y extracción básica.');

  await upsertLeccion(mod1.documentId, {
    titulo: 'Módulo 1 y 2: Biología y especies de meliponas',
    slug: 'meli-fundamento-biologia-especies',
    orden: 1,
    duracion_minutos: 45,
    nivel_acceso: 'L2_intro_gratis',
    es_preview_gratis: true,
    external_lesson_key: 'meli-mod-1-2',
    bloques: [
      {
        __component: 'leccion.referencia-externa',
        titulo: 'Módulo 1: ¿Qué son las abejas meliponas?',
        fuente: 'bitacora_iwage',
        url: 'https://meliponas.iwage.co/meliponas/bitacora/modulo-1-que-son-las-abejas-meliponas',
        resumen: 'Lectura previa recomendada antes de llegar a la granja.',
      },
      {
        __component: 'leccion.referencia-externa',
        titulo: 'Módulo 2: Especies de meliponas en Colombia (región central)',
        fuente: 'bitacora_iwage',
        url: 'https://meliponas.iwage.co/meliponas/bitacora/modulo-2-c2-b7-especies-de-meliponas-en-colombia-region-central',
        resumen: 'Cómo reconocer a la Angelita y sus vecinas del corredor Ambalá.',
      },
    ],
  });

  await upsertLeccion(mod1.documentId, {
    titulo: 'Práctica 1: Cómo leer una caja en el meliponario',
    slug: 'meli-practica-leer-caja',
    orden: 2,
    duracion_minutos: 120,
    nivel_acceso: 'L5_cohorte',
    es_preview_gratis: false,
    bloques: [
      {
        __component: 'leccion.texto-enriquecido',
        titulo: 'Guía de observación en campo',
        contenido: 'En el meliponario revisamos discos de cría, potes de miel y polen, temperatura interna de la caja y señales tempranas de plagas o estrés.',
      },
      {
        __component: 'leccion.checklist',
        titulo: 'Checklist de alistamiento para el Día 1',
        items_json: [
          'Ropa cómoda de manga larga y colores neutros (sin perfumes fuertes).',
          'Calzado cerrado para recorrido por senderos de la granja.',
          'Presentar tu código QR de Mi Aprendizaje al llegar.',
        ],
      },
    ],
  });

  await upsertLeccion(mod2.documentId, {
    titulo: 'Flora melífera y manejo responsable',
    slug: 'meli-flora-manejo-responsable',
    orden: 1,
    duracion_minutos: 90,
    nivel_acceso: 'L5_cohorte',
    es_preview_gratis: false,
    bloques: [
      {
        __component: 'leccion.texto-enriquecido',
        titulo: 'Corredor floral de Ambalá',
        contenido: 'Identificamos las especies vegetales que sostienen el néctar y polen durante el año, cuándo dividir una colmena y cuándo no intervenir.',
      },
    ],
  });

  await upsertLeccion(mod2.documentId, {
    titulo: 'Cosecha básica y plan de tu primera caja',
    slug: 'meli-cosecha-plan-primera-caja',
    orden: 2,
    duracion_minutos: 90,
    nivel_acceso: 'L5_cohorte',
    es_preview_gratis: false,
    bloques: [
      {
        __component: 'leccion.texto-enriquecido',
        titulo: 'Extracción higiénica y trazabilidad',
        contenido: 'Práctica de extracción básica de miel de Angelita, cuidados de almacenamiento y lista de verificación para instalar tu primera caja en casa.',
      },
    ],
  });

  await upsertDraftPublished('ediciones-cohortes', 'codigo', 'MELI-2026-11', {
    codigo: 'MELI-2026-11',
    titulo: 'Edición Noviembre 2026 · Granja Iwagé',
    programa: prog.documentId,
    fecha_inicio: '2026-11-21T13:00:00.000Z',
    fecha_fin: '2026-11-22T20:00:00.000Z',
    horario_texto: '8:00 a. m. – 3:00 p. m.',
    ubicacion_o_url: 'Granja Iwagé · Ambalá, Ibagué',
    cupo_maximo: 15,
    instructor_nombre: 'Camilo Saldarriaga · Equipo Granja Iwagé',
    reservas_recurso_slug: 'taller-meliponicultura-basica-meli-2026-11',
    estado: 'abierta',
  });

  console.log('  ✓ Programa + 2 módulos + 4 lecciones + edición MELI-2026-11');
}

async function seedPilotoEspaciosPlus() {
  console.log('\n🪑 Piloto 2: Espacios Plus — Guías, Planos y Actividades');
  const marcaDocId = await getMarcaDocId('espacios_plus');
  const [recursos, actividades] = await Promise.all([
    sourceGet(ESPACIOS_URL, '/recursos?pagination[pageSize]=50'),
    sourceGet(ESPACIOS_URL, '/actividades?pagination[pageSize]=50'),
  ]);

  let count = 0;
  for (const rec of recursos) {
    if (!rec.slug || !rec.titulo) continue;
    const precio = rec.es_gratuito ? null : parsePriceCop(rec.precio);
    const prog = await upsertDraftPublished('programas', 'slug', `ep-${rec.slug}`, {
      titulo: rec.titulo,
      slug: `ep-${rec.slug}`,
      descripcion_corta: rec.descripcion_corta || `${rec.tipo || 'Recurso'} práctico del taller Espacios Plus (${rec.linea || 'mobiliario'}).`,
      marca: marcaDocId,
      modalidad: 'guia_kit',
      nivel: 'todos',
      nivel_acceso: precio ? 'L3_microleccion' : 'L2_intro_gratis',
      requiere_pago: Boolean(precio),
      precio_cop: precio,
      moneda: rec.moneda || 'COP',
      fuente_externa_tipo: 'strapi_espacios_recurso',
      fuente_externa_id: rec.documentId || rec.slug,
      url_vitrina_origen: 'https://espaciosplus.com/catalogo-descargable',
      certificable: false,
    });
    const mod = await upsertModulo(prog.documentId, 1, 'Material del recurso', 'Acceso y guía de uso del recurso técnico.');
    await upsertLeccion(mod.documentId, {
      titulo: `Acceso a ${rec.titulo}`,
      slug: `ep-${rec.slug}-acceso`,
      orden: 1,
      duracion_minutos: 15,
      nivel_acceso: precio ? 'L3_microleccion' : 'L2_intro_gratis',
      es_preview_gratis: !precio,
      bloques: [
        {
          __component: 'leccion.referencia-externa',
          titulo: rec.titulo,
          fuente: 'bitacora_espacios',
          url: 'https://espaciosplus.com/catalogo-descargable',
          resumen: 'Recurso técnico sincronizado desde el catálogo de Espacios Plus.',
        },
      ],
    });
    count++;
  }

  for (const act of actividades) {
    if (!act.slug || !act.titulo) continue;
    const precio = parsePriceCop(act.precio);
    const modalidad = act.tipo === 'curso' ? 'curso_asincrono' : 'taller_presencial';
    await upsertDraftPublished('programas', 'slug', `ep-act-${act.slug}`, {
      titulo: act.titulo,
      slug: `ep-act-${act.slug}`,
      descripcion_corta: act.descripcion_corta || act.titulo,
      marca: marcaDocId,
      modalidad,
      nivel: 'todos',
      nivel_acceso: precio ? 'L5_cohorte' : 'L2_intro_gratis',
      requiere_pago: Boolean(precio),
      precio_cop: precio,
      moneda: act.moneda || 'COP',
      fuente_externa_tipo: 'strapi_espacios_actividad',
      fuente_externa_id: act.documentId || act.slug,
      url_vitrina_origen: 'https://espaciosplus.com/mobiliario/cursos-talleres/',
      certificable: true,
    });
    count++;
  }
  console.log(`  ✓ ${count} programas sincronizados desde Espacios Plus`);
}

async function seedPilotoMarcaPersonal() {
  console.log('\n📘 Piloto 3: Marca Personal — Guías, Blueprints y Kits');
  const marcaDocId = await getMarcaDocId('marca_personal');
  const productos = await sourceGet(MP_URL, '/producto-digitales?pagination[pageSize]=50');

  let count = 0;
  for (const prod of productos) {
    if (!prod.slug || !prod.name) continue;
    const precio = parsePriceCop(prod.price);
    const slug = `mp-${prod.slug}`;
    const prog = await upsertDraftPublished('programas', 'slug', slug, {
      titulo: prod.name,
      slug,
      descripcion_corta: prod.description || `Recurso técnico (${prod.tipo || 'guía'}) del portal de Camilo Saldarriaga.`,
      marca: marcaDocId,
      modalidad: 'guia_kit',
      nivel: 'intermedio',
      nivel_acceso: precio ? 'L3_microleccion' : 'L2_intro_gratis',
      requiere_pago: Boolean(precio),
      precio_cop: precio,
      moneda: 'COP',
      fuente_externa_tipo: 'strapi_mp_producto',
      fuente_externa_id: prod.documentId || prod.slug,
      url_vitrina_origen: `https://camilosaldarriaga.com/es/recursos/${prod.slug}`,
      certificable: false,
    });
    const mod = await upsertModulo(prog.documentId, 1, 'Contenido del kit / guía', 'Documentación, contexto y enlaces de implementación.');
    await upsertLeccion(mod.documentId, {
      titulo: `Guía principal: ${prod.name}`,
      slug: `${slug}-guia`,
      orden: 1,
      duracion_minutos: 20,
      nivel_acceso: precio ? 'L3_microleccion' : 'L2_intro_gratis',
      es_preview_gratis: !precio,
      bloques: [
        {
          __component: 'leccion.referencia-externa',
          titulo: prod.name,
          fuente: 'jardin_digital',
          url: `https://camilosaldarriaga.com/es/recursos/${prod.slug}`,
          resumen: prod.description || 'Ficha técnica y repositorio en el portal de Marca Personal.',
        },
      ],
    });
    count++;
  }
  console.log(`  ✓ ${count} programas sincronizados desde Marca Personal`);
}

async function main() {
  await seedPilotoGranja();
  await seedPilotoEspaciosPlus();
  await seedPilotoMarcaPersonal();
  console.log('\n✅ Semilla de pilotos Fase 1 completada.');
}

main().catch((err) => {
  console.error('❌ Error sembrando pilotos Fase 1:', err);
  process.exit(1);
});
