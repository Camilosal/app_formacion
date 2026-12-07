import { validarClaveEditorial } from './kh13-editorial-taxonomia.mjs';

// Importador idempotente (KH-13.1.05): lo existente se OMITE (preserva ediciones
// manuales y estados del workflow); lo nuevo solo se SIEMBRA con su identidad
// editorial (`estado_documento: 'activo'`, único valor válido del enumerado; R20).
// No crea ni promueve revisiones: nada publicado por construcción (spec §9).
export function planImport({ items, existentes }) {
  const porClave = new Map((existentes || []).map((e) => [String(e.clave || '').toUpperCase(), e]));
  const crear = [];
  const omitir = [];
  const conflictos = [];
  for (const it of items || []) {
    const v = validarClaveEditorial(it.clave, it.familia);
    if (!v.ok) { conflictos.push({ clave: String(it.clave || ''), motivo: v.error }); continue; }
    if (porClave.has(v.clave)) { omitir.push({ ...it, clave: v.clave }); continue; }
    crear.push({
      clave: v.clave, familia: v.familia, idioma: it.idioma || 'es',
      titulo: String(it.titulo || '').trim(), slug: it.slug || undefined,
      estado_documento: 'activo',
    });
    porClave.set(v.clave, { clave: v.clave }); // evita duplicados dentro del mismo lote
  }
  return { crear, omitir, conflictos };
}
