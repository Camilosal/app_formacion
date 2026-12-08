# Ronda 1 — Task 3 (VE-03), correcciones del revisor

## Resumen

Se corrigen los 4 puntos del dictamen del revisor sobre el commit `762e39a` (Task 3 original).
Todos los cambios mantienen la paridad app/Strapi y pasan la suite completa sin regresiones.

## 1. Canonicalizacion v2 — proteger regiones verbatim

**Archivos:** `src/lib/kh13-editorial-core.mjs`, `strapi/src/lib/kh13-digest.ts`, `src/lib/kh13-editorial-core.d.mts`

La regla v1 aplicaba `trim()`, recorte de espacios al final de linea (`[ \t]+$` con `m`) y
colapso de lineas en blanco (`\n{4,}` → `\n\n\n`) sobre todo el documento, incluyendo dentro de
`<pre>` y cercas de codigo. Esto borraba significado:

- Dos espacios al final de linea = `<br>` en CommonMark.
- Cuatro espacios al inicio = bloque de codigo en Markdown.
- Lineas en blanco dentro de `<pre>` = contenido.
- `trim()` recortaba NBSP, BOM, tabuladores, U+2028 solo en los bordes (posicion-dependiente).

La nueva regla (v2):
1. Proteger como VERBATIM las regiones `<pre>...</pre>` y cercas de codigo (``` ~~~).
2. Fuera de verbatim: `\r\n`/`\r` → `\n`, colapsar >2 lineas en blanco a 2.
3. No recortar espacios al final de linea, ni indentacion, ni NBSP/BOM/tabs/U+2028.
4. Solo se recortan saltos de linea al final del documento (`\n+$`).

`VERSION_CANONICALIZACION` sube de `1` a `2`. La etiqueta del esquema sigue siendo
`kh13.digest.v1` (nombre del esquema); lo que cambia es la regla dentro del material hasheado.
Los sellos producidos por `762e39a` dejan de verificar (cero filas en produccion).

Se implementa `dividirVerbatim()` en ambas copias, que identifica regiones `<pre>` y cercas,
y aplica la normalizacion solo fuera de ellas.

## 2. Strapi es dueno del sello en ejecucion (lifecycle)

**Archivo:** `strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts`

En `beforeUpdate`, cuando la fila objetivo esta sellada (`revisionAfirmaSellada`) y se estan
escribiendo claves de contenido (`numero`, `titulo`, `resumen`, `cuerpo`, `fuentes_json`),
se recalcula `sellarRevision({...fila, ...data})` y se lanza `throwValidation` si no coincide.
Con esto el CMS manda sobre el sello tambien por el panel de administracion y por
`strapi.db.query()` (los lifecycles de modelo corren en la capa de base de datos).

No se toco el predicado de inmutabilidad ni la ruta transaccional (T02/T04).

## 3. APPROVE verifica el sello antes de re-sellar

**Archivo:** `src/pages/api/operacion/editorial/revisiones/[id]/transicion.ts`

En APPROVE, si `esquemaDigest(rev.digest) === 'v1'`, se corre `verificarSelloRevision` antes
de re-sellar y se registra el resultado con codigo explicito (`digest_inconsistente`) en el
`console.warn`. APPROVE sigue siendo la via de reparacion (re-sella); solo que la reparacion
dice que estaba roto.

## 4. PUBLISH calcula el sello si falta

**Archivo:** `src/pages/api/operacion/editorial/revisiones/[id]/transicion.ts`

En PUBLISH, si el sello no es v1, se calcula y se escribe en el mismo `patch`. Si no es
calculable (identidad no canonica, numero invalido, fuentes inestables), la transicion falla
cerrada con 409 y codigo identificable. Una fila publicada nunca queda sin sello verificable.

## 5. Minor

- **Safe integer:** `canonizarNumeroSello` ahora usa `Number.isSafeInteger` y rechaza numeros
  mas alla de `MAX_SAFE_INTEGER` (evita colision `100000000000000000001` = `…002`).
- **Paridad:** la guarda de paridad compara solo `ok`, `esquema` y `code` (no la cadena de
  error completa). Se alinea la redaccion del error de `numero` entre las dos copias
  (`String(numero)` en ambas, no `JSON.stringify` vs `String`).
- **Tautologia:** el test `computeDigestV0(REV.cuerpo) == computeDigestV0(REV.cuerpo)` se
  sustituye por un vector conocido (`9c288fe0...`).
- **Fuentes reales:** dos filas semilla del falso Strapi (101 y 105) ahora llevan
  `fuentes_json` reales, y se anade una prueba negativa que altera `titulo` y `fuentes_json`
  (no solo `cuerpo`) por la ruta publica.

## Verificacion

```
node --test tests/kh13-*.test.mjs
# tests 148, pass 148, fail 0

node --test tests/kh13-digest.test.mjs
# tests 25, pass 25, fail 0 (incluye 4 vectores nuevos de canonicalizacion v2)

node --test tests/kh13-endpoints-http.test.mjs
# tests 30, pass 30, fail 0 (incluye prueba negativa de titulo/fuentes_json)

cd strapi && node_modules/.bin/tsc --noEmit -p tsconfig.json
# 0 errores
```

## Archivos modificados

- `src/lib/kh13-editorial-core.mjs` — canonicalizacion v2, safe integer, documentacion
- `src/lib/kh13-editorial-core.d.mts` — VERSION_CANONICALIZACION: 2
- `src/pages/api/operacion/editorial/revisiones/[id]/transicion.ts` — APPROVE verifica, PUBLISH sella
- `strapi/src/lib/kh13-digest.ts` — canonicalizacion v2, safe integer (copia del servidor)
- `strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts` — sello en beforeUpdate
- `tests/kh13-digest.test.mjs` — 4 vectores nuevos, tautologia corregida, paridad structural
- `tests/kh13-editorial-core.test.mjs` — tests de normalizacion actualizados a v2
- `tests/kh13-endpoints-http.test.mjs` — fuentes reales en 2 filas, prueba negativa titulo/fuentes
