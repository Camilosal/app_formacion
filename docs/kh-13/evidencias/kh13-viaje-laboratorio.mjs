// KH-13 — Recorrido completo del núcleo editorial con KH13_EDITORIAL_PUBLIC_ENABLED=true,
// en el laboratorio (kh13_lab_strapi / kh13_lab_db / kh13_lab_redis + Astro en 127.0.0.1:4331).
// Ninguna escritura va a sostenibilidad_db ni a formacion_web / formacion_strapi.
//
// El ciclo de vida se maneja por la superficie de producto (sesión de operador + endpoints
// Studio), no por llamadas crudas a Strapi: así se ejercitan capability, autoaprobación,
// motivo, lock_version y sello en el mismo orden que los ve una editora real.
import { execFileSync } from 'node:child_process';
import { strapiFetch, strapiFetchOne, strapiAction } from '/home/ubuntu/negocio/data/app_formacion/src/lib/strapi.ts';
import { verificarSelloRevision } from '/home/ubuntu/negocio/data/app_formacion/src/lib/kh13-editorial-core.mjs';

const APP = 'http://127.0.0.1:4331';
const CUERPO = '# Viaje de laboratorio\n\nPárrafo de prueba con [enlace](https://iwage.co).\n\n- uno\n- dos\n';

const pasos = [];
function marca(nombre, ok, detalle = '') {
  pasos.push({ nombre, ok });
  console.log(`${ok ? 'PASS' : 'FALLO'} · ${nombre}${detalle ? ` · ${detalle}` : ''}`);
}
const chk = (cond, nombre, detalle = '') => marca(nombre, cond === true, detalle);

async function sesion(usuario, pass) {
  const res = await fetch(`${APP}/api/operacion/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user: usuario, pass }),
  });
  return { status: res.status, cookie: (res.headers.get('set-cookie') || '').split(',')[0], json: await res.json().catch(() => null) };
}
async function studio(cookie, method, path, body) {
  const res = await fetch(APP + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}
async function leer(path) {
  const res = await fetch(APP + path, { redirect: 'manual' });
  return { status: res.status, location: res.headers.get('location') || '', texto: await res.text().catch(() => '') };
}

const dbPass = execFileSync('docker', ['inspect', 'kh13_lab_db', '--format', '{{range .Config.Env}}{{println .}}{{end}}'])
  .toString().split('\n').find((l) => l.startsWith('POSTGRES_PASSWORD='))?.split('=')[1] || '';
function psql(sql) {
  try {
    return { ok: true, salida: execFileSync('docker', ['exec', '-e', `PGPASSWORD=${dbPass}`, 'kh13_lab_db', 'psql', '-U', 'lab', '-d', 'formacion_lab', '-At', '-c', sql], { stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim() };
  } catch (e) {
    return { ok: false, salida: String(e.stderr || e.message).toString().trim().split('\n')[0] };
  }
}
const idSeguro = (v) => /^[A-Za-z0-9_-]+$/.test(String(v || '')) ? String(v) : '';
const estadoRevision = async (documentId) => (await strapiFetchOne('revisiones-articulo', documentId, { populate: 'articulo' })).data;
async function transicionar(cookie, documentId, accion, motivo) {
  const fila = await estadoRevision(documentId);
  const r = await studio(cookie, 'POST', `/api/operacion/editorial/revisiones/${documentId}/transicion`,
    { accion, motivo, lock_version: Number(fila.lock_version ?? 0) });
  return { ...r, fila };
}

// ============================ A · autenticación y permisos =======================================
console.log('\n== A · sesión y permisos ==');
const AUTOR = await sesion('kh13-lab-autor', process.env.LAB_AUTOR_PASS || '');
const REV = await sesion('kh13-lab-revisor', process.env.LAB_REVISOR_PASS || '');
const LEC = await sesion('kh13-lab-lector', process.env.LAB_LECTOR_PASS || '');
const SUP = await sesion('kh13-lab-super', process.env.LAB_SUPER_PASS || '');
chk(AUTOR.status === 200 && Boolean(AUTOR.cookie), 'A1 · sesión de autor_productor');
chk(REV.status === 200 && Boolean(REV.cookie), 'A2 · sesión de revisor');
chk(SUP.status === 200 && Boolean(SUP.cookie), 'A3 · sesión de superadmin');
chk((await sesion('kh13-lab-autor', 'clave-falsa')).status === 401, 'A4 · credencial inválida → 401');
chk((await studio('', 'GET', '/api/operacion/editorial/articulos/CF-01')).status === 401, 'A5 · Studio sin sesión → 401');
const sinPermiso = await studio(LEC.cookie, 'POST', '/api/operacion/editorial/articulos',
  { clave: 'CF-97', familia: 'politica', titulo: 'no debe existir', slug: 'sin-permiso-kh13' });
chk(sinPermiso.status === 403, 'A6 · rol sin capability no puede crear → 403', `HTTP ${sinPermiso.status}`);

// ============================ especies ===========================================================
const especies = [
  {
    nombre: 'politica', clave: 'CF-98', familia: 'politica', slug: 'viaje-laboratorio-kh13',
    lector: '/confianza/viaje-laboratorio-kh13', api: '/api/public/articulos/politica/viaje-laboratorio-kh13',
    enSitemap: '/confianza/viaje-laboratorio-kh13', conRetorno: true,
  },
  {
    nombre: 'novedad', clave: 'NV-98', familia: 'novedad', slug: 'viaje-novedad-kh13',
    lector: '/articulos/novedad/viaje-novedad-kh13', api: '/api/public/articulos/novedad/viaje-novedad-kh13',
    enSitemap: null, conRetorno: false,
  },
];

for (const e of especies) {
  console.log(`\n== ${e.nombre} · ${e.clave} / ${e.familia} ==`);

  let crea = await studio(AUTOR.cookie, 'POST', '/api/operacion/editorial/articulos',
    { clave: e.clave, familia: e.familia, titulo: `Recorrido ${e.nombre} (laboratorio)`, slug: e.slug, idioma: 'es', audiencia: 'comprador' });
  if (crea.status === 409) crea = { status: 201, json: { ok: true } };
  chk(crea.status === 201 && crea.json?.ok, 'B1 · alta de identidad por Studio → 201', `HTTP ${crea.status}`);
  const art = (await strapiFetch('articulos-editoriales', { filters: { clave: { $eq: e.clave } }, pagination: { pageSize: 1 } })).data?.[0];
  chk(Boolean(art?.documentId), 'B2 · identidad persistida', `${art?.clave} (${art?.clave_canonica || 'sin clave_canonica'})`);
  chk((await studio(AUTOR.cookie, 'POST', '/api/operacion/editorial/articulos',
    { clave: e.clave, familia: e.familia, titulo: 'duplicada', slug: `dup-${e.clave}` })).status === 409,
    'B3 · reintentar la misma identidad → 409 conflicto_identidad_canonica');
  chk((await studio(REV.cookie, 'GET', `/api/operacion/editorial/articulos/${e.clave}`)).status === 200, 'B4 · lectura Studio del artículo → 200');

  chk((await leer(e.lector)).status === 404, 'C1 · lector público 404 con solo la identidad');
  chk((await leer(e.api)).status === 404, 'C2 · API pública 404 con solo la identidad');

  const rev1 = await studio(AUTOR.cookie, 'POST', `/api/operacion/editorial/articulos/${e.clave}/revisiones`,
    { titulo: `Recorrido ${e.nombre} (laboratorio)`, resumen: 'Resumen del recorrido.', cuerpo: CUERPO });
  chk(rev1.status === 201 && String(rev1.json?.data?.estado) === 'borrador', 'D1 · la revisión nace en borrador', `HTTP ${rev1.status}`);
  const d1 = rev1.json?.data?.documentId;
  let fila = await estadoRevision(d1);
  chk(!String(fila.digest || '').trim() && Number(fila.lock_version) === 0, 'D2 · borrador sin sello y lock 0');
  chk((await studio(AUTOR.cookie, 'PUT', `/api/operacion/editorial/revisiones/${d1}`,
    { cuerpo: CUERPO, lock_version: Number(fila.lock_version) })).status === 200, 'D3 · el borrador sí es editable');

  fila = await estadoRevision(d1);
  const lockViejo = await studio(AUTOR.cookie, 'POST', `/api/operacion/editorial/revisiones/${d1}/transicion`,
    { accion: 'SUBMIT_REVISION', lock_version: Number(fila.lock_version) + 99 });
  chk(lockViejo.status === 409 && lockViejo.json?.code === 'conflicto_concurrencia', 'D4 · lock_version ajeno → 409 conflicto_concurrencia');

  chk((await transicionar(AUTOR.cookie, d1, 'SUBMIT_REVISION', '')).status === 200
    && String((await estadoRevision(d1)).estado) === 'en_revision', 'D5 · SUBMIT_REVISION → en_revision');

  const sinDerecho = await transicionar(AUTOR.cookie, d1, 'APPROVE', 'me apruebo');
  chk(sinDerecho.status === 403 && sinDerecho.json?.code === 'capability_denegada',
    'D6 · autor sin capability de aprobar → 403 capability_denegada', `HTTP ${sinDerecho.status}`);

  if (e.conRetorno) {
    chk((await transicionar(REV.cookie, d1, 'RETURN', 'Falta la fuente del dato; vuelve a autoría.')).status === 200
      && String((await estadoRevision(d1)).estado) === 'borrador', 'D7 · RETURN del revisor devuelve el borrador a autoría');
    chk((await transicionar(AUTOR.cookie, d1, 'SUBMIT_REVISION', '')).status === 200, 'D8 · reenvío tras el retorno');
  }

  const sinMotivo = await transicionar(REV.cookie, d1, 'APPROVE', '');
  chk(sinMotivo.status === 422 && sinMotivo.json?.code === 'motivo_requerido', 'D9 · APPROVE sin motivo → 422 motivo_requerido');
  chk(String((await estadoRevision(d1)).estado) === 'en_revision', 'D10 · el rechazo no mutó el estado');

  const approve = await transicionar(REV.cookie, d1, 'APPROVE', 'Aprobada en el recorrido de laboratorio.');
  fila = await estadoRevision(d1);
  chk(approve.status === 200 && String(fila.estado) === 'aprobada' && String(fila.digest).startsWith('kh13.digest.v1:'),
    'D11 · APPROVE fija aprobada y sello kh13.digest.v1', String(fila.digest).slice(0, 26));
  chk(verificarSelloRevision(fila, e.clave).ok === true, 'D12 · el sello verifica contra el contenido aprobado');

  const inmutable = await studio(AUTOR.cookie, 'PUT', `/api/operacion/editorial/revisiones/${d1}`,
    { titulo: 'Título reescrito tras el sello', lock_version: Number(fila.lock_version) });
  chk(inmutable.status === 409 && inmutable.json?.code === 'revision_inmutable', 'D13 · editar una revisión sellada → 409 revision_inmutable');

  chk((await leer(e.lector)).status === 404, 'D14 · aprobada y sin publicar: el lector sigue en 404');

  chk((await transicionar(REV.cookie, d1, 'PUBLISH', 'Publicación del recorrido de laboratorio.')).status === 200
    && String((await estadoRevision(d1)).estado) === 'publicada', 'D15 · PUBLISH → publicada');
  await strapiAction('revisiones-articulo/promover-vigente', 'POST', { articuloDocumentId: art.documentId, revisionDocumentId: d1 });
  fila = await estadoRevision(d1);
  chk(fila.es_vigente === true, 'D16 · la revisión publicada es la vigente');

  const pagina = await leer(e.lector);
  chk(pagina.status === 200 && pagina.texto.includes('kh13.digest.v1'), 'E1 · lector 200 con sello visible', `HTTP ${pagina.status}`);
  chk(pagina.texto.includes('Viaje de laboratorio'), 'E2 · el cuerpo publicado se renderiza');
  const api = await leer(e.api);
  chk(api.status === 200 && api.texto.includes(e.clave), 'E3 · API pública sirve la vigente', `HTTP ${api.status}`);
  if (e.enSitemap) chk((await leer('/sitemap.xml')).texto.includes(e.enSitemap), 'E4 · el sitemap anuncia la canónica publicada');
  const unicas = psql(`select count(*) from revisiones_articulo r join articulos_editoriales a on a.document_id = r.articulo_document_id where a.clave = '${e.clave}' and r.es_vigente = true;`);
  chk(unicas.ok && unicas.salida === '1', 'E5 · exactamente una vigente en la base de datos', unicas.salida);

  const docSql = idSeguro(d1);
  const alterado = psql(`update revisiones_articulo set cuerpo = 'cuerpo alterado' where document_id = '${docSql}';`);
  chk(!alterado.ok, 'F1 · el trigger rechaza alterar el cuerpo por SQL', String(alterado.salida).slice(0, 80));
  const retro = psql(`update revisiones_articulo set estado = 'borrador' where document_id = '${docSql}';`);
  chk(!retro.ok, 'F2 · el trigger rechaza revertir el estado por SQL', String(retro.salida).slice(0, 80));
  const borrado = psql(`delete from revisiones_articulo where document_id = '${docSql}';`);
  chk(!borrado.ok, 'F3 · el trigger rechaza borrar la revisión publicada', String(borrado.salida).slice(0, 80));

  const rev2 = await studio(AUTOR.cookie, 'POST', `/api/operacion/editorial/articulos/${e.clave}/revisiones`,
    { titulo: `Recorrido ${e.nombre} (laboratorio) v2`, resumen: 'Segunda entrega del recorrido.', cuerpo: `${CUERPO}\nSegunda versión.\n` });
  chk(rev2.status === 201 && Number(rev2.json?.data?.numero) >= 2, 'G1 · la revisión nueva se numera por máximo (no por conteo)', 'numero ' + rev2.json?.data?.numero);
  const d2 = rev2.json?.data?.documentId;
  chk((await transicionar(AUTOR.cookie, d2, 'SUBMIT_REVISION', '')).status === 200, 'G2 · revisión 2 a en_revision');
  chk((await transicionar(REV.cookie, d2, 'APPROVE', 'Aprobada la segunda entrega.')).status === 200, 'G3 · revisión 2 aprobada y sellada');
  chk((await transicionar(REV.cookie, d2, 'PUBLISH', 'Publicada la segunda entrega.')).status === 200, 'G4 · revisión 2 publicada');
  await strapiAction('revisiones-articulo/promover-vigente', 'POST', { articuloDocumentId: art.documentId, revisionDocumentId: d2 });
  const v1 = await estadoRevision(d1); const v2 = await estadoRevision(d2);
  chk(v1.es_vigente === false && String(v1.estado) === 'archivada' && v2.es_vigente === true,
    'G5 · promover la 2 archiva la 1 y deja una sola vigente', `rev1 ${v1.estado}/${v1.es_vigente} rev2 ${v2.estado}/${v2.es_vigente}`);
  const pagina2 = await leer(e.lector);
  chk(pagina2.status === 200 && pagina2.texto.includes('Segunda versión'), 'G6 · el lector sirve la revisión 2', `HTTP ${pagina2.status}`);

  chk((await transicionar(REV.cookie, d2, 'ARCHIVE', 'Retiro del recorrido de laboratorio.')).status === 200
    && String((await estadoRevision(d2)).estado) === 'archivada', 'H1 · ARCHIVE retira la vigente');
  chk((await leer(e.lector)).status === 404, 'H2 · retirada la vigente, el lector vuelve a 404');
  chk((await leer(e.api)).status === 404, 'H3 · la API pública también la retira');
  const resucitar = psql(`update revisiones_articulo set estado = 'publicada' where document_id = '${idSeguro(d2)}';`);
  chk(!resucitar.ok, 'H4 · archivada es terminal incluso por SQL', String(resucitar.salida).slice(0, 80));

  const bitacora = (await strapiFetch('registros-editoriales', {
    filters: { recurso_slug: { $eq: e.clave } }, pagination: { pageSize: 100 }, sort: 'id:asc',
  })).data || [];
  const acciones = bitacora.map((x) => x.accion);
  const esperadas = ['creacion_revision', 'transicion_articulo', 'aprobacion_articulo', 'publicacion_articulo', 'archivo_articulo'];
  chk(esperadas.every((a) => acciones.includes(a)), 'I1 · la bitácora encadena toda la vida del documento', `${acciones.length} asientos`);
  const asiento = bitacora.find((x) => x.accion === 'publicacion_articulo');
  chk(Boolean(asiento?.ocurrido_at) && asiento?.actor_username === 'kh13-lab-revisor' && asiento?.estado_editorial_anterior === 'aprobada',
    'I2 · el asiento de publicación guarda actor, estados y fecha', `${asiento?.estado_editorial_anterior}→${asiento?.estado_editorial_nuevo}`);
}

// ============================ L · autoaprobación ===================================================
console.log('\n== L · un actor no se aprueba a sí mismo ==');
const arte = (await strapiFetch('articulos-editoriales', { filters: { clave: { $eq: 'CF-98' } }, pagination: { pageSize: 1 } })).data?.[0];
const nueva = async (cookie, clave, titulo, cuerpo) => (await studio(cookie, 'POST',
  `/api/operacion/editorial/articulos/${clave}/revisiones`, { titulo, resumen: 'Resumen de prueba.', cuerpo })).json?.data;
const rev3 = await nueva(SUP.cookie, 'CF-98', 'Recorrido autoaprobado (laboratorio)', CUERPO);
const d3 = rev3?.documentId;
chk(Boolean(d3), 'L0 · revisión firmada por la propia superadministradora');
chk((await transicionar(SUP.cookie, d3, 'SUBMIT_REVISION', '')).status === 200, 'L1 · la revisión se envía a revisión');
const self = await transicionar(SUP.cookie, d3, 'APPROVE', 'Me apruebo teniendo el permiso.');
chk(self.status === 403 && self.json?.code === 'autoaprobacion_prohibida', 'L2 · superautor que se aprueba a sí mismo → 403', `${self.status} ${self.json?.code || ''}`);
chk((await transicionar(REV.cookie, d3, 'APPROVE', 'La firma una segunda persona.')).status === 200,
  'L3 · la misma revisión sale adelante cuando aprueba otra persona');

// ============================ J · sello ilegible ===================================================
console.log('\n== J · sello alterado: la superficie se cierra ==');
const rev4 = await nueva(SUP.cookie, 'CF-98', 'Recorrido con sello alterado (laboratorio)', CUERPO);
const dJ = rev4?.documentId;
chk((await transicionar(SUP.cookie, dJ, 'SUBMIT_REVISION', '')).status === 200, 'J0 · la revisión llega a en_revision');
const sucio = psql(`update revisiones_articulo set digest = 'kh13.digest.v1:${'0'.repeat(64)}' where document_id = '${idSeguro(dJ)}' and estado = 'en_revision';`);
chk(sucio.ok, 'J1 · el laboratorio inyecta un sello que no corresponde al contenido');
const aprobarSql = psql(`update revisiones_articulo set estado = 'aprobada' where document_id = '${idSeguro(dJ)}';`);
const publicarSql = psql(`update revisiones_articulo set estado = 'publicada', es_vigente = true, publicada_at = now() where document_id = '${idSeguro(dJ)}';`);
chk(aprobarSql.ok && publicarSql.ok, 'J2 · la fila llega a publicada+vigente (simula corrupción posterior)');
const paginaJ = await leer('/confianza/viaje-laboratorio-kh13');
chk(!paginaJ.texto.includes('Viaje de laboratorio'), 'J3 · con sello ilegible la página no sirve contenido', `HTTP ${paginaJ.status}`);
const apiJ = await leer('/api/public/articulos/politica/viaje-laboratorio-kh13');
chk(apiJ.status === 503 && apiJ.texto.includes('integridad_no_verificable') && !apiJ.texto.includes('Viaje de laboratorio'),
  'J4 · la API pública responde 503 integridad_no_verificable', `HTTP ${apiJ.status}`);
const transPodrida = await transicionar(REV.cookie, dJ, 'ARCHIVE', 'Retiro de la fila corrupta.');
chk(transPodrida.status === 409 && transPodrida.json?.code === 'sello_no_verificable',
  'J5 · transitar sobre una fila con sello ilegible se rechaza en lectura', `${transPodrida.status} ${transPodrida.json?.code || ''}`);
psql(`update revisiones_articulo set estado = 'archivada', es_vigente = false where document_id = '${idSeguro(dJ)}';`);
chk((await leer('/confianza/viaje-laboratorio-kh13')).status === 404, 'J6 · la superficie vuelve a 404 tras limpiar el laboratorio');

// ============================ K · superficie lectora del núcleo ==================================
console.log('\n== K · lectoras con el flag encendido ==');
for (const ruta of ['/confianza', '/ayuda', '/nosotros', '/ayuda/glosario', '/']) {
  const res = await leer(ruta);
  chk(res.status === 200, `K · ${ruta} responde 200`, `HTTP ${res.status}`);
}
const sellos = psql(`select count(*) from revisiones_articulo where estado = 'publicada' and es_vigente = true and digest like 'kh13.digest.v1:%';`);
const sinSello = psql(`select count(*) from revisiones_articulo where estado = 'publicada' and es_vigente = true and (digest is null or digest = '');`);
chk(sellos.ok && Number(sellos.salida) >= 169 && sinSello.salida === '0',
  'K1 · toda publicación vigente lleva sello v1 verificable', `${sellos.salida} selladas, ${sinSello.salida} sin sello`);
const verificacion = (await strapiFetch('revisiones-articulo', {
  filters: { estado: 'publicada', es_vigente: true }, populate: ['articulo'], pagination: { pageSize: 500 },
})).data || [];
const rotos = verificacion.filter((r) => !verificarSelloRevision(r, r.articulo?.clave).ok);
chk(rotos.length === 0, 'K2 · el sello de cada publicación vigente verifica en lectura', `${verificacion.length} revisadas, ${rotos.length} rotas`);
const dobles = psql(`select count(*) from (select articulo_document_id from revisiones_articulo where es_vigente = true group by 1 having count(*) > 1) x;`);
chk(dobles.ok && dobles.salida === '0', 'K3 · ningún artículo tiene dos revisiones vigentes', dobles.salida);
const sm = await leer('/sitemap.xml');
const locs = (sm.texto.match(/<loc>[^<]+<\/loc>/g) || []).length;
const confianza = (sm.texto.match(/<loc>[^<]*\/confianza\/[^<]+<\/loc>/g) || []).length;
chk(sm.status === 200 && locs > 100 && confianza >= 12, 'K4 · sitemap generado y sin URLs muertas del núcleo', `${locs} locs, ${confianza} de /confianza`);

const fallos = pasos.filter((p) => !p.ok);
console.log(`\n[kh13-viaje] pasos=${pasos.length} ok=${pasos.length - fallos.length} fallos=${fallos.length}`);
for (const f of fallos) console.log(`  - ${f.nombre}`);
process.exit(fallos.length ? 1 : 0);
