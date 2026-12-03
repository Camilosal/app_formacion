export const CATEGORIAS_MARKETPLACE = [
  {
    slug: 'agroecologia-meliponicultura',
    nombre: 'Agroecología, Granja y Abejas Nativas',
    nombreCorto: 'Agroecología y Granja',
    descripcion: 'Meliponicultura, polinización nativa, manejo animal, nutrición, sanidad y bioseguridad rural.',
    icono: '🌿',
    accentHex: '#15803d',
    badgeBg: '#dcfce7',
    badgeText: '#14532d',
  },
  {
    slug: 'arquitectura-mobiliario-espacios',
    nombre: 'Arquitectura Ligera, Mobiliario y Hábitat',
    nombreCorto: 'Arquitectura y Mobiliario',
    descripcion: 'Planos, domos, mini casas, carpintería consciente, diseño de cocinas e interiorismo funcional.',
    icono: '📐',
    accentHex: '#c2410c',
    badgeBg: '#ffedd5',
    badgeText: '#7c2d12',
  },
  {
    slug: 'cafe-gastronomia-origen',
    nombre: 'Café de Especialidad y Saberes de Origen',
    nombreCorto: 'Café y Origen',
    descripcion: 'Métodos de extracción, catación sensorial, calibración de taza y trazabilidad en finca.',
    icono: '☕',
    accentHex: '#78350f',
    badgeBg: '#fef3c7',
    badgeText: '#451a03',
  },
  {
    slug: 'turismo-hospitalidad-naturaleza',
    nombre: 'Turismo Regenerativo, Naturaleza y Hospitalidad',
    nombreCorto: 'Turismo y Naturaleza',
    descripcion: 'Operación turística rural, hospitalidad regenerativa, renta corta y experiencias en bosque de niebla.',
    icono: '🏡',
    accentHex: '#0f766e',
    badgeBg: '#ccfbf1',
    badgeText: '#134e4a',
  },
  {
    slug: 'tierras-finanzas-gestion-rural',
    nombre: 'Tierras, Finanzas y Gestión de Proyectos',
    nombreCorto: 'Tierras y Finanzas',
    descripcion: 'Debida diligencia predial, valoración VAP, modelos financieros, presupuestos y comercialización.',
    icono: '📊',
    accentHex: '#1d4ed8',
    badgeBg: '#dbeafe',
    badgeText: '#1e3a8a',
  },
  {
    slug: 'tecnologia-ia-sistemas',
    nombre: 'Tecnología Consciente, IA y Sistemas Digitales',
    nombreCorto: 'Tecnología e IA',
    descripcion: 'Edge computing rural con ESP32, gemelos digitales, jardines digitales, grafos e IA soberana.',
    icono: '⚡',
    accentHex: '#4338ca',
    badgeBg: '#e0e7ff',
    badgeText: '#312e81',
  },
];

export const CATEGORIA_BY_SLUG = Object.fromEntries(CATEGORIAS_MARKETPLACE.map((c) => [c.slug, c]));

export function resolveProgramaCategoria(programa) {
  if (!programa || typeof programa !== 'object') {
    return CATEGORIAS_MARKETPLACE[0];
  }

  let reglas = {};
  if (typeof programa.reglas_certificado_json === 'string') {
    try {
      reglas = JSON.parse(programa.reglas_certificado_json);
    } catch {
      reglas = {};
    }
  } else if (programa.reglas_certificado_json && typeof programa.reglas_certificado_json === 'object') {
    reglas = programa.reglas_certificado_json;
  }

  const explicitSlug = String(programa.categoria_slug || reglas.categoriaSlug || '').trim();
  if (explicitSlug && CATEGORIA_BY_SLUG[explicitSlug]) {
    return CATEGORIA_BY_SLUG[explicitSlug];
  }

  const slug = String(programa.slug || '').toLowerCase();
  const titulo = String(programa.titulo || '').toLowerCase();
  const marcaSlug = String(programa.marca?.slug || '').toLowerCase();
  const haystack = `${slug} ${titulo}`;

  if (
    marcaSlug === 'espacios_plus' ||
    /(mobiliario|apartamento|cocina|sofa|sofá|cama|mueble|domo|tiny house|mini casa|carpinter|acabados|barnizado|organizador|amoblar|plano)/.test(
      haystack,
    )
  ) {
    if (/presupuesto/.test(haystack)) {
      return CATEGORIA_BY_SLUG['tierras-finanzas-gestion-rural'];
    }
    return CATEGORIA_BY_SLUG['arquitectura-mobiliario-espacios'];
  }

  if (
    /(tecnologia|tecnología|edge computing|esp32|jardin digital|jardín digital|grafo|router multi-llm|llm|domotica|domótica|software)/.test(
      haystack,
    )
  ) {
    return CATEGORIA_BY_SLUG['tecnologia-ia-sistemas'];
  }

  if (
    marcaSlug === 'iwage_tierras' ||
    /(predial|predio|compra rural|vap|financier|economica|económica|comercializacion|comercialización|presupuesto|renta corta)/.test(
      haystack,
    )
  ) {
    if (marcaSlug === 'iwage_hospeda' && /renta corta/.test(haystack)) {
      return CATEGORIA_BY_SLUG['turismo-hospitalidad-naturaleza'];
    }
    return CATEGORIA_BY_SLUG['tierras-finanzas-gestion-rural'];
  }

  if (marcaSlug === 'iwage_cafe' || /(cafe|café|catacion|catación|extraccion|extracción|taza)/.test(haystack)) {
    return CATEGORIA_BY_SLUG['cafe-gastronomia-origen'];
  }

  if (
    marcaSlug === 'iwage_hospeda' ||
    marcaSlug === 'iwage_naturaleza' ||
    /(turismo|hospeda|hospitalidad|bosque|anfitrion|anfitrión|interpretacion ambiental)/.test(haystack)
  ) {
    return CATEGORIA_BY_SLUG['turismo-hospitalidad-naturaleza'];
  }

  return CATEGORIA_BY_SLUG['agroecologia-meliponicultura'];
}

const COVER_BY_CATEGORIA = {
  'agroecologia-meliponicultura': '/images/cursos/hero-granja.webp',
  'arquitectura-mobiliario-espacios': '/images/cursos/col-espacios.webp',
  'turismo-hospitalidad-naturaleza': '/images/cursos/hero-naturaleza.webp',
  'cafe-gastronomia-origen': '/images/cursos/hero-cafe.webp',
  'tierras-finanzas-gestion-rural': '/images/cursos/hero-tierras.webp',
  'tecnologia-ia-sistemas': '/images/cursos/frente-investigacion.webp',
};

export function resolveProgramaCover(programa) {
  if (programa && typeof programa === 'object') {
    const media = Array.isArray(programa.portada) ? programa.portada[0] : programa.portada;
    const rawUrl = typeof media?.url === 'string' ? media.url.trim() : '';
    if (rawUrl) return rawUrl;
  }

  const slug = String(programa?.slug || '').toLowerCase();
  const titulo = String(programa?.titulo || '').toLowerCase();
  const marcaSlug = String(programa?.marca?.slug || '').toLowerCase();
  const haystack = `${slug} ${titulo}`;

  if (marcaSlug === 'iwage_meliponas' || /(melipona|abeja|poliniz|miel)/.test(haystack)) {
    return '/images/cursos/hero-meliponas.webp';
  }
  if (/(mobiliario|mueble|sofa|sofá|cama|organizador|carpinter|despiece|cocina)/.test(haystack)) {
    return '/images/cursos/card-mobiliario.webp';
  }
  if (
    marcaSlug === 'espacios_plus' ||
    /(domo|vivienda|apartamento|tiny house|mini casa|plano|construc|arquitect)/.test(haystack)
  ) {
    return '/images/cursos/card-vivienda.webp';
  }
  if (marcaSlug === 'iwage_cafe' || /(cafe|café|catacion|catación|extraccion|extracción|taza)/.test(haystack)) {
    return '/images/cursos/hero-cafe.webp';
  }
  if (
    marcaSlug === 'iwage_hospeda' ||
    /(hospeda|airbnb|alojamiento|anfitrion|anfitrión|glamping|cabana|cabaña|renta corta)/.test(haystack)
  ) {
    return '/images/cursos/hero-hospeda.webp';
  }
  if (
    marcaSlug === 'iwage_naturaleza' ||
    /(bosque|naturaleza|avistamiento|sender|interpretacion|interpretación|turismo|niebla)/.test(haystack)
  ) {
    return '/images/cursos/hero-naturaleza.webp';
  }
  if (
    marcaSlug === 'iwage_tierras' ||
    /(predial|predio|tierra|vap|financier|econom|presupuesto|compra rural)/.test(haystack)
  ) {
    return '/images/cursos/hero-tierras.webp';
  }
  if (/(tecnologia|tecnología|edge|esp32|grafo|jardin|jardín|llm|domotica|domótica|sensor)/.test(haystack)) {
    return '/images/cursos/frente-investigacion.webp';
  }

  const cat = resolveProgramaCategoria(programa);
  return COVER_BY_CATEGORIA[cat.slug] || '/images/cursos/hero-ecosistema.webp';
}
