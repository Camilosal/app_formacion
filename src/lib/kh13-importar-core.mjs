import { validarClaveEditorial, canonizarClaveEditorial } from './kh13-editorial-taxonomia.mjs';

// Importador idempotente (KH-13.1.05): lo existente se OMITE (preserva ediciones
// manuales y estados del workflow); lo nuevo solo se SIEMBRA con su identidad
// editorial (`estado_documento: 'activo'`, único valor válido del enumerado; R20).
// No crea ni promueve revisiones: nada publicado por construcción (spec §9).
// VE-01 (KH-13.1-R1): la comparación de identidad usa la forma canónica
// (`PREFIJO-NNN`), no la externa: `AY-01` y `AY-001` son el MISMO documento. Dos
// variantes externas dentro del mismo lote son conflicto de inventario; frente a
// una fila existente la variante se omite (la forma almacenada no se renumera).
// R1/Minor-4: esa desviación de la Matriz ya no se omite en silencio — sale en el
// cubo `variantes` (misma identidad canónica, grafía distinta a la almacenada).
// La decisión de no crear no cambia; lo que cambia es que ahora es visible.
export function planImport({ items, existentes }) {
  const porCanonica = new Map();
  for (const e of existentes || []) {
    const raw = String(e.clave || '').trim().toUpperCase();
    const canon = canonizarClaveEditorial(raw) || raw; // filas antiguas sin columna mantenida
    if (!porCanonica.has(canon)) porCanonica.set(canon, { clave: raw, delLote: false });
  }
  const crear = [];
  const omitir = [];
  const variantes = [];
  const conflictos = [];
  for (const it of items || []) {
    const v = validarClaveEditorial(it.clave, it.familia);
    if (!v.ok) { conflictos.push({ clave: String(it.clave || ''), motivo: v.error }); continue; }
    const visto = porCanonica.get(v.clave_canonica);
    if (visto) {
      const mismaGrafia = String(visto.clave).toUpperCase() === v.clave;
      // Frente a una fila ya almacenada la variante NO se crea (la edición existente manda y
      // su forma externa no se renumera). R1/Minor-4 preciseza de este comentario: «se omite»
      // describía la DECISIÓN, no el informe — la decisión sigue siendo no crear, pero la
      // desviación ya no es silenciosa: sale listada en el cubo `variantes` de abajo.
      // Dentro del mismo lote, dos formas distintas para una identidad sí son conflicto
      // explícito del inventario (rama de abajo).
      if (!visto.delLote && !mismaGrafia) {
        variantes.push({
          clave: v.clave,
          almacenada: visto.clave,
          clave_canonica: v.clave_canonica,
          motivo: `"${v.clave}" canoniza a ${v.clave_canonica}, que ya pertenece a la fila "${visto.clave}"`,
        });
      } else if (visto.delLote && !mismaGrafia) {
        conflictos.push({
          clave: v.clave,
          motivo: `"${visto.clave}" y "${v.clave}" canonizan a la misma identidad canónica ${v.clave_canonica}; el inventario no puede contener ambas variantes`,
        });
      } else {
        omitir.push({ ...it, clave: visto.clave || v.clave });
      }
      continue;
    }
    crear.push({
      clave: v.clave, clave_canonica: v.clave_canonica, familia: v.familia, idioma: it.idioma || 'es',
      titulo: String(it.titulo || '').trim(), slug: it.slug || undefined,
      estado_documento: 'activo',
    });
    porCanonica.set(v.clave_canonica, { clave: v.clave, delLote: true }); // evita duplicados dentro del mismo lote
  }
  return { crear, omitir, variantes, conflictos };
}
