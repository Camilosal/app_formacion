// KH-13 — Barrido de superficies lectoras sobre el artefacto construido, con flag encendido,
// en el laboratorio (Astro 127.0.0.1:4331 -> kh13_lab_strapi/kh13_lab_db). Solo lectura + SQL de sondeo.
import { execFileSync } from 'node:child_process';
import { SLUGS_JUBILADOS } from '/home/ubuntu/negocio/data/app_formacion/src/lib/kh13-politicas-framework.ts';

const APP = 'http://127.0.0.1:4331';
const pasos = [];
const chk = (nombre, ok, detalle = '') => {
  pasos.push({ nombre, ok });
  console.log(`${ok ? 'PASS' : 'FALLO'} · ${nombre}${detalle ? ` · ${detalle}` : ''}`);
};

const dbPass = execFileSync('docker', ['inspect', 'kh13_lab_db', '--format', '{{range .Config.Env}}{{println .}}{{end}}'])
  .toString().split('\n').find((l) => l.startsWith('POSTGRES_PASSWORD='))?.split('=')[1] || '';
const psql = (sql) => execFileSync('docker', ['exec', '-e', `PGPASSWORD=${dbPass}`, 'kh13_lab_db', 'psql', '-U', 'lab', '-d', 'formacion_lab', '-At', '-F\t', '-c', sql], { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();

async function leer(path) {
  const res = await fetch(APP + path, { redirect: 'manual' });
  return { status: res.status, location: res.headers.get('location') || '', texto: await res.text().catch(() => '') };
}

const RUTA = {
  politica: (s) => `/confianza/${s}`,
  ayuda: (s) => `/ayuda/${s}`,
  glosario: (s) => `/ayuda/glosario/${s}`,
  institucional: (s) => `/nosotros/${s}`,
  novedad: (s) => `/articulos/novedad/${s}`,
};

// 1 · Una muestra real por familia: la página existe, sirve cuerpo y muestra el sello con esquema.
//     `novedad` es familia admitida por el esquema pero sin contenido asignado en la matriz KH-13
//     (prefijo NV reservado). Ahí la invariant verificable es la coherencia de la ruta vacía, no
//     la existencia de filas; el ciclo de vida de una novedad real ya se ejercitó en el viaje.
for (const [familia, ruta] of Object.entries(RUTA)) {
  const filas = psql(`select a.slug, a.titulo, r.digest from revisiones_articulo r
    join articulos_editoriales a on a.document_id = r.articulo_document_id
    where a.familia = '${familia}' and r.estado = 'publicada' and r.es_vigente = true
    order by a.slug limit 3;`);
  const lista = filas ? filas.split('\n').map((l) => l.split('\t')) : [];
  if (!lista.length) {
    const r = await leer(ruta('sin-contenido-kh13'));
    chk(`S-${familia} · sin contenido vigente, la ruta responde 404 sin romper`, r.status === 404,
      `HTTP ${r.status} · 0 filas publicadas en corpus`);
    continue;
  }
  chk(`S-${familia} · existe contenido publicado vigente para la superficie`, lista.length > 0, `${lista.length} filas`);
  for (const [slug, titulo] of lista) {
    const r = await leer(ruta(slug));
    const cuerpo = r.texto.includes(titulo.trim().slice(0, 24));
    const sello = /kh13\.digest\.v1:[0-9a-f]{6,}/.test(r.texto);
    chk(`S-${familia} · ${ruta(slug)} responde 200 con título y sello legible`, r.status === 200 && cuerpo && sello,
      `HTTP ${r.status} título=${cuerpo ? 'sí' : 'no'} sello=${sello ? 'v1' : 'ausente'}`);
    if (r.status !== 200) console.log(`      detalle ${ruta(slug)}: ${r.texto.slice(0, 160).replace(/\s+/g, ' ')}`);
  }
}

// 2 ·Indices de las cuatro superficies y catálogo de confianza.
for (const p of ['/confianza', '/ayuda', '/nosotros', '/ayuda/glosario', '/', '/sitemap.xml']) {
  const r = await leer(p);
  chk(`S-frente · ${p} responde 200`, r.status === 200, `HTTP ${r.status}`);
}

// 3 · Slugs jubilados del defecto 9: 301 permanente hacia la ruta canónica y lectura útil en destino.
const jubilados = Object.entries(SLUGS_JUBILADOS);
chk('S-jubilados · hay slugs jubilados registrados en el framework', jubilados.length === 12, `${jubilados.length} entradas`);
for (const [slug, clave] of jubilados) {
  const r = await leer(`/confianza/${slug}`);
  const destino = r.status === 301 ? await leer(r.location) : null;
  chk(`S-jubilados · /confianza/${slug} (${clave}) redirige 301 y el destino responde`, r.status === 301 && destino && destino.status === 200,
    `HTTP ${r.status} -> ${r.location || 'sin Location'}${destino ? ` (${destino.status})` : ''}`);
}

// 4 · API pública: 200 con sello para vigente, 404 para inexistente.
const muestra = psql(`select a.slug, a.familia from revisiones_articulo r
  join articulos_editoriales a on a.document_id = r.articulo_document_id
  where r.estado = 'publicada' and r.es_vigente = true and a.familia = 'politica' limit 1;`).split('\t');
if (muestra[0]) {
  const api = await leer(`/api/public/articulos/${muestra[1]}/${muestra[0]}`);
  const json = JSON.parse(api.texto || '{}');
  chk('S-api · la API pública sirve la vigente con su sello', api.status === 200 && String(json?.data?.digest || json?.digest || '').startsWith('kh13.digest.v1:'),
    `HTTP ${api.status}`);
}
const fantasma = await leer('/api/public/articulos/politica/no-existe-kh13');
chk('S-api · una slug inexistente responde 404 limpio', fantasma.status === 404, `HTTP ${fantasma.status}`);

const fallos = pasos.filter((p) => !p.ok).length;
console.log(`\n[kh13-superficies] pasos=${pasos.length} ok=${pasos.length - fallos} fallos=${fallos}`);
process.exit(fallos ? 1 : 0);
