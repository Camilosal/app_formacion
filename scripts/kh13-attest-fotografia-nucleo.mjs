import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SQL = `select a.clave, a.familia, a.slug, a.idioma, a.estado_documento, r.numero, r.estado,
         r.es_vigente::int, coalesce(r.digest,'~vacio'), coalesce(r.autor,'~null'),
         coalesce(r.aprobador,'~null')
  from revisiones_articulo r
  join articulos_editoriales a on a.document_id = r.articulo_document_id
  where r.es_vigente = true
  order by a.clave`;

const tsv = execFileSync('docker', ['exec', 'sostenibilidad_db', 'psql', '-U', 'admin', '-d', 'formacion', '-At', '-F\t', '-c', SQL], {
  encoding: 'utf8',
}).trim();

const columnas = ['clave', 'familia', 'slug', 'idioma', 'estado_documento', 'numero', 'estado', 'es_vigente', 'digest', 'autor', 'aprobador'];
const filas = tsv.split('\n').map((linea) => {
  const celdas = linea.split('\t');
  const fila = {};
  columnas.forEach((c, i) => {
    const v = celdas[i];
    if (c === 'numero') fila[c] = Number(v);
    else if (c === 'es_vigente') fila[c] = v === '1';
    else if (c === 'digest' && v === '~vacio') fila[c] = null;
    else if (v === '~null') fila[c] = null;
    else fila[c] = v;
  });
  return fila;
});

const claves = new Set(filas.map((f) => f.clave));
if (claves.size !== filas.length) {
  console.error(`fotografía con claves duplicadas: ${filas.length} filas / ${claves.size} claves — falta el filtro de vigencia`);
  process.exit(1);
}

const destino = 'docs/kh-13/attest/nucleo.json';
const previo = JSON.parse(fs.readFileSync(destino, 'utf8'));
// `fuente` se genera desde la consulta real: si el filtro cambia, la procedencia del artefacto cambia con él.
const fuente =
  "docker exec sostenibilidad_db psql -U admin -d formacion -At -F'\\t' -c " +
  JSON.stringify(SQL.replace(/\s+/g, ' ').trim());
fs.writeFileSync(destino, `${JSON.stringify({ entorno: previo.entorno, fuente, filas }, null, 2)}\n`);

const cambian = filas.filter((f) => {
  const p = previo.filas.find((x) => x.clave === f.clave);
  return !p || p.digest !== f.digest || p.numero !== f.numero || p.estado !== f.estado;
}).length;
console.log(`filas=${filas.length} distintas_de_la_fotografía_previa=${cambian}`);
