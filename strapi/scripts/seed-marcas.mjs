#!/usr/bin/env node
/**
 * Siembra idempotente de las 9 marcas del Hub en formacion_strapi.
 * Uso:
 *   STRAPI_URL=http://127.0.0.1:1341 STRAPI_TOKEN=... node scripts/seed-marcas.mjs
 */

const STRAPI_URL = (process.env.STRAPI_URL || 'http://127.0.0.1:1341').replace(/\/+$/, '');
const STRAPI_TOKEN = (process.env.STRAPI_TOKEN || process.env.STRAPI_FORMACION_TOKEN || '').trim();

if (!STRAPI_TOKEN) {
  console.error('❌ Falta STRAPI_TOKEN o STRAPI_FORMACION_TOKEN');
  process.exit(1);
}

const MARCAS = [
  {
    nombre: 'Iwagé Granja',
    slug: 'iwage_granja',
    dominio_publico: 'https://granja.iwage.co',
    descripcion: 'Talleres presenciales, visitas técnicas y formación práctica en granja autosustentable.',
    tema_json: { primary: '#2d5a27', accent: '#d97706', surface: '#f6f8f4', badgeText: '#1e3f1a' },
    activa: true,
  },
  {
    nombre: 'Iwagé Meliponas',
    slug: 'iwage_meliponas',
    dominio_publico: 'https://meliponas.iwage.co',
    descripcion: 'Rutas formativas y módulos de meliponicultura, colmenas nativas y polinización.',
    tema_json: { primary: '#92400e', accent: '#f59e0b', surface: '#fffbeb', badgeText: '#78350f' },
    activa: true,
  },
  {
    nombre: 'Iwagé Naturaleza',
    slug: 'iwage_naturaleza',
    dominio_publico: 'https://naturaleza.iwage.co',
    descripcion: 'Experiencias interpretativas y programas inmersivos de territorio y biodiversidad.',
    tema_json: { primary: '#115e59', accent: '#10b981', surface: '#f0fdfa', badgeText: '#134e4a' },
    activa: true,
  },
  {
    nombre: 'Iwagé Café',
    slug: 'iwage_cafe',
    dominio_publico: 'https://cafe.iwage.co',
    descripcion: 'Cataciones, cultura cafetera de especialidad y talleres vivenciales.',
    tema_json: { primary: '#4a2c2a', accent: '#b45309', surface: '#fdf8f6', badgeText: '#3b211f' },
    activa: true,
  },
  {
    nombre: 'Iwagé Hospeda',
    slug: 'iwage_hospeda',
    dominio_publico: 'https://hospeda.iwage.co',
    descripcion: 'Onboarding, estándares de hospitalidad y operación para anfitriones rurales.',
    tema_json: { primary: '#1e3a5f', accent: '#0284c7', surface: '#f0f9ff', badgeText: '#172e4d' },
    activa: true,
  },
  {
    nombre: 'Iwagé Tierras',
    slug: 'iwage_tierras',
    dominio_publico: 'https://tierras.iwage.co',
    descripcion: 'Protocolo VAP, laboratorio territorial y educación para inversión rural responsable.',
    tema_json: { primary: '#3f6212', accent: '#65a30d', surface: '#f7fee7', badgeText: '#365314' },
    activa: true,
  },
  {
    nombre: 'Escuela BioCorral',
    slug: 'app_iwagranja',
    dominio_publico: 'https://biocorral.iwage.co',
    descripcion: '14 módulos curriculares de campo organizados en 5 tramos y 7 propósitos, conectados directamente a la operación en BioCorral.',
    tema_json: { primary: '#166534', accent: '#eab308', surface: '#f0fdf4', badgeText: '#14532d' },
    activa: true,
  },
  {
    nombre: 'Espacios Plus',
    slug: 'espacios_plus',
    dominio_publico: 'https://espaciosplus.com',
    descripcion: 'Talleres de carpintería modular, arquitectura consciente y guías/planos DIY.',
    tema_json: { primary: '#1f2937', accent: '#c2410c', surface: '#f9fafb', badgeText: '#111827' },
    activa: true,
  },
  {
    nombre: 'Portal Camilo Saldarriaga',
    slug: 'marca_personal',
    dominio_publico: 'https://camilosaldarriaga.com',
    descripcion: 'Blueprints técnicos, tecnología consciente, jardín digital y mentoría aplicada.',
    tema_json: { primary: '#0f172a', accent: '#4f46e5', surface: '#f8fafc', badgeText: '#0f172a' },
    activa: true,
  },
];

async function api(path, options = {}) {
  const res = await fetch(`${STRAPI_URL}/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${STRAPI_TOKEN}`,
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch {}
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${path}: ${text.slice(0, 300)}`);
  }
  return json;
}

async function main() {
  let created = 0;
  let updated = 0;
  for (const m of MARCAS) {
    const found = await api(`/marcas-origen?status=draft&filters[slug][$eq]=${encodeURIComponent(m.slug)}&pagination[pageSize]=1`);
    const existing = found?.data?.[0];
    if (existing?.documentId) {
      await api(`/marcas-origen/${existing.documentId}?status=published`, {
        method: 'PUT',
        body: JSON.stringify({ data: m }),
      });
      updated++;
      console.log(`✓ Actualizada y publicada: ${m.slug}`);
    } else {
      await api(`/marcas-origen?status=published`, {
        method: 'POST',
        body: JSON.stringify({ data: m }),
      });
      created++;
      console.log(`+ Creada y publicada: ${m.slug}`);
    }
  }
  console.log(`\n✅ Semilla completada: ${created} creadas, ${updated} actualizadas (total ${MARCAS.length}).`);
}

main().catch((err) => {
  console.error('❌ Error sembrando marcas:', err);
  process.exit(1);
});
