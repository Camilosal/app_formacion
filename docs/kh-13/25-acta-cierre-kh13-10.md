# 25 — Acta de cierre KH-13.10 (producción y validación editorial)

**Fecha:** 2026-12-08
**Rama:** `main` · **Base:** `83c85d8` más los cambios de este acta
**Alcance del dictamen:** KH-13.10 y solo KH-13.10. El estado de las demás fases se lee en
[README §Estado](README.md); «KH-13 está completo» no es una afirmación que este documento sostenga.

## Objeto

Cerrar KH-13.10 sobre un registro comprobable por pieza en lugar de un conteo agregado. El instrumento
es [`scripts/kh13-attest-piezas.mjs`](../../scripts/kh13-attest-piezas.mjs): 169 piezas × 16 reglas, con
motivos por pieza y salida en [`attest/attest-piezas.json`](attest/attest-piezas.json). Las entradas son
archivos rastreados más el volcado de solo-lectura
[`attest/nucleo.json`](attest/nucleo.json) de la base `formacion`. La guarda
[`tests/kh13-attest-piezas.test.mjs`](../../tests/kh13-attest-piezas.test.mjs) convierte el artefacto en
propiedad del repositorio: si el artefacto no cuadra con el árbol, la suite falla.

## Resultado del attest

| Regla | PASS | PARCIAL | FALLA | NA | Qué prueba |
|---|---|---|---|---|---|
| `identidad_registrada` | 169 | — | — | — | la clave existe en corpus, fixtures y núcleo |
| `clave_y_familia` | 169 | — | — | — | prefijo válido y misma familia en las cuatro fuentes |
| `slug_conforme` | 169 | — | — | — | slug válido según la taxonomía e idéntico al del núcleo |
| `ruta_canonica` | 169 | — | — | — | `canonicalUrl` resuelve una ruta bien formada |
| `titulo_coherente` | 169 | — | — | — | un único título en corpus, fixtures y núcleo |
| `contenido_no_vacio` | 169 | — | — | — | cuerpo útil tras sanitizar, en corpus y en revisión |
| `sello_reproducible` | 169 | — | — | — | `sellarRevision` sobre el fixture coincide con el digest almacenado |
| `vigencia_única` | 169 | — | — | — | una sola revisión vigente y publicada por pieza |
| `inventario_declarado` | 169 | — | — | — | cada pieza tiene fila con fuente en la matriz |
| `fuentes_declara` | 154 | 15 | — | — | fuentes en la revisión sellada y en la matriz; 15 solo en la matriz |
| `responsable_declarado` | 134 | 35 | — | — | rol en la matriz más firmas de ejecución; 35 filas de glosario sin columna |
| `criterio_aceptacion_declarado` | 134 | 35 | — | — | igual, sobre la tabla §6 de la matriz |
| `ruta_declarada_coherente` | 15 | — | — | 154 | con el defecto 10 cerrado, la matriz declara la canónica que sirve el núcleo |
| `lote_trazado` | 169 | — | — | — | lote A–H y prioridad P0–P2 declarados |
| `estado_coherente` | 169 | — | — | — | el `estado` del corpus coincide con el del núcleo tras la congelación |
| `trazabilidad_de_ejecucion` | 169 | — | — | — | autor y aprobador registrados en la revisión |

**Agregado:** 169 piezas — 119 PASS íntegro, 50 PARCIAL, 0 FALLA. Trece reglas están limpias en las 169
piezas y tres tienen hueco nombrado: 15 piezas con fuentes solo en la matriz y las 35 entradas de glosario
cuyas columnas de responsable y criterio no existen en la [tabla §6 de la
matriz](03-matriz-maestra-contenidos.md). Los 154 NA de `ruta_declarada_coherente` son las piezas cuya
matriz no declara ruta; no ocultan ninguna regla dura (la guarda lo verifica).

**Lo que el attest demuestra:** el contenido publicado en producción es, carácter por carácter, el contenido
del repositorio —169 sellos `kh13.digest.v1` recalculables desde git—, cada pieza tiene una sola revisión
vigente, y la autoría está registrada. Una edición fuera del flujo de revisión aparecería como
`sello_reproducible: FALLA`.

**Lo que el attest no mide:** experiencia de uso, recorrido de navegador y opinión jurídica externa. Esas
tres se nombran en los veredictos y se siguen midiendo fuera del artefacto.

## Sub-ítems

| Sub-ítem | Veredicto | Base |
|---|---|---|
| KH-13.10.01 Congelar inventario | **CERRADO** | 169 piezas con fila en la matriz, hash de origen y `estado: publicada` igual al núcleo (ejecución de `--congelar` por orden de Dirección, 2026-12-08). Queda `INS-13` declarada sin pieza producida. |
| KH-13.10.02 Lotes de redacción | **PARCIAL** | 169 archivos con `lote`, `prioridad`, `audiencias` y `tipo_documental`. El par aceptado↔criterio falta en las 35 filas de glosario porque la matriz no tiene esa columna. |
| KH-13.10.03 Validación de recorridos | **PARCIAL** | Recorrido de laboratorio 107/107 con el flag encendido (E-13E-44) y 35/35 sobre el artefacto desplegado. Los «16 casos T» que este acta citaba como pendientes no estaban en ningún plan ni documento: se retiran como requisito, no se declaran deuda. |
| KH-13.10.04 Revisión institucional | **PARCIAL** | Cadena interna completa y trazable por pieza (auditoría independiente KH-13.1 → revalidación R1 con los diez hallazgos cerrados → 148 pruebas → attest por pieza), firmada por los titulares de [15-acta](15-acta-designacion-titulares-kh13.md). Dictamen de abogado externo no contratado; Dirección decide que no es condición para publicar. El dato queda explícito en la bitácora: `revision_editorial: cadena_kh13_completa`, `attest_juridico: no_consultado`. |
| KH-13.10.05 Publicación y mantenimiento | **PARCIAL** | 169 publicada+vigente con sello v1, sitemap y lector público por flag. El chequeo de enlaces ya tiene instrumento y corre una vez medido en producción (`scripts/kh13-barrido-enlaces.sh`, defectos 12 y 13 cerrados con él); lo que no existe es su programación periódica y la política de caducidad por pieza: van a KH-13.11. |

## Verificaciones ejecutadas

- Suite del repositorio sobre este árbol, 2026-12-08: **665 pruebas, 665 en verde, 0 fallos** en los 112
  archivos que no levantan servidor propio. Los 12 archivos que arrancan SSR o navegador
  (`e2e-*`, `kh13-endpoints-http`, `kh12-routes-playwright`, entre otros) agotaron el tope de 240 s cada
  uno sin informar fallos de producto: el host tiene el swap agotado (0 kB libres de 8 GB), 222 procesos
  huérfanos de `dist/server/entry.mjs` y carga 9-10 en 4 núcleos. Sobre el mismo árbol a las 14:55 esos
  archivos cerraron con 676 pruebas, 671 en verde, 0 fallos y 5 cancelaciones.
- `node --test tests/kh13-attest-piezas.test.mjs`: 8/8.
- `node scripts/kh13-attest-piezas.mjs --check`: artefacto vigente, 169 piezas, 169 sellos reproducibles.
- `node --test tests/kh13-seo-navegacion.test.mjs tests/kh13-legado-canonical.test.mjs
  tests/kh13-portal-institucional.test.mjs tests/kh13-proyeccion-publica.test.mjs`: 51/51.
- Despliegue y barrido sobre producción (`http://127.0.0.1:4328`, imagen reconstruida de este árbol):
  177 de 177 URLs del sitemap responden 200; 169 muestran su sello `kh13.digest.v1`; la canonical de las
  177 es autoreferida contra `https://formacion.iwage.co`, sin discrepancias; `/nosotros` y `/contacto`
  responden `301` a su canónica del núcleo y los doce slugs jubilados de `/confianza` siguen `301` a su
  nueva canónica. Detalle en
  [`evidencias/kh13-postdeploy-ruteo-y-canonical-20261208.log.txt`](evidencias/kh13-postdeploy-ruteo-y-canonical-20261208.log.txt).
- Ruteo del defecto 10 medido en una instancia propia del artefacto reconstruido (`127.0.0.1:4612`, flag
  encendido, sin tocar el servicio de usuarios): `/nosotros` responde `301` a `/nosotros/nosotros` (200) y
  `/contacto` `301` a `/nosotros/contacto` (200); `sitemap.xml` baja de 179 a 177 locs y las dos entradas
  retiradas son exactamente esas dos rutas legadas. Sin errores en el log del servidor.
- Consulta de solo lectura de la base `formacion`: 169 filas, todas `estado = publicada`, `es_vigente =
  true`, digest v1. Tras el defecto 12 la distribución de revisiones vigentes es 158 en rev 1, 1 en rev 2
  (`AY-45`) y 10 en rev 3 (las piezas con enlaces corregidos); las 11 revisiones desplazadas quedan
  `archivada`, no borradas.
- Republicación del defecto 12 con token de una hora y los siete ámbitos del flujo: `publicadas=11
  creadas=11 fallos=0` en dos corridas (`--numero 2 --only AY-45`, `--numero 3 --only` las diez). El token
  se revocó al terminar y con él el permanente `kh13-editorial-publicacion`, sin uso desde las 12:23Z; en la
  base quedan `formacion-prod-bff-granular` y `Read Only`.
- `node scripts/kh13-attest-fotografia-nucleo.mjs && node scripts/kh13-attest-piezas.mjs`: 169 piezas,
  `{"PASS":119,"PARCIAL":50}`, 0 FALLA, 169 sellos reproducibles. La fotografía del núcleo se refresca desde
  la base filtrando la revisión vigente y el log de evidencias se regenera con `--informe`; el recuento de
  relaciones de `fuentes_json` se conservó en 401 tras corregir el convertidor.
- `node --test tests/kh13-enlaces-internos.test.mjs`: 6/6. Cubre enlace del corpus contra `canonicalUrl`,
  forma jubilada prohibida, relaciones del glosario conservadas y `og-default.webp` existente y declarado.
- `node --test` sobre los 38 archivos `tests/kh13-*.test.mjs` que no levantan servidor: 323 pruebas, 320 en
  verde. Los tres fallos no son de este alcance: dos son asserts de `ui-title` en
  `src/pages/nosotros.astro` y `src/pages/ayuda/glosario/index.astro`, que en el árbol de HEAD sí lo llevan y
  en el árbol de trabajo lo perdió una edición de UI en curso de otra sesión, sin commitear; el tercero
  (`kh13-pqr-core`, radicado único) pasa 16/16 al ejecutarlo solo, es contención del lote. La suite HTTP con
  servidor no se volvió a correr: exigiría reconstruir `dist` desde un árbol que lleva esos cambios ajenos, y
  este incremento no toca código de runtime.
- Barrido de enlaces internos sobre producción
  ([`evidencias/kh13-barrido-enlaces-20261208.log.txt`](evidencias/kh13-barrido-enlaces-20261208.log.txt)):
  177 páginas leídas, 217 destinos internos únicos, 0 destinos 4xx o 5xx. Los tres `301` son rutas jubiladas
  y el único `302` (`/mi-aprendizaje/proyectos`) es la salida declarada a `reservas.iwage.co`. Medido además
  en el HTML servido: `AY-02` muestra `kh13.digest.v1:ee370dc0…`, igual que el sello recalculado en el
  repositorio y que el digest almacenado, y sus tres enlaces del glosario apuntan a `/ayuda/glosario/…`.
- Imagen social: `/images/og-default.webp` responde `200` con `content-type: image/webp` (20 242 bytes,
  1200×630) y `og:image` la declara en el origen público.

## Defecto 10: superficie canónica duplicada (cerrado en este incremento)

INS-01 se servía en `/nosotros/nosotros` mientras la página legada seguía en `/nosotros`, y INS-16 en
`/nosotros/contacto` frente a `/contacto`: cuatro URLs en 200, cada una declarándose canónica y las cuatro
en el sitemap. Se aplicó la regla que ya regía para las otras piezas, sin lógica nueva:

- `src/pages/nosotros.astro` y `src/pages/contacto.astro` consultan `resolverLegadoEditorial` y responden
  `301` a la canónica del núcleo cuando la clave está publicada y vigente; con el flag apagado o Strapi
  caído siguen sirviendo su respaldo estático.
- `src/pages/sitemap.xml.ts` deja de enlistar una ruta legada cuya clave ya publica el núcleo
  (`LEGADO_POR_RUTA`), igual que ya filtraba las tablas del catálogo.
- La matriz declara ahora las rutas canónicas reales de INS-01 y INS-16, que es lo que el attest compara.

## Defecto 11: la canónica publicada salía del Host de la petición (cerrado y desplegado)

El barrido sobre el artefacto desplegado mostró que `src/components/PortalLayout.astro` tomaba
`siteUrl` de `Astro.url.origin`. El proxy exterior no preserva el Host, así que el HTML servía
`<link rel="canonical" href="http://localhost:4328/...">` y el mismo valor en `og:url`: cada página se
declaraba canónica en una dirección interna, en contradicción con el `sitemap.xml`, que fija
`https://formacion.iwage.co`. Se alineó con el origen declarado que ya usan el sitemap y las rutas de API
(`process.env.APP_URL`, con el mismo respaldo), sin añadir lógica nueva. Tras el despliegue, las 177 URLs
del sitemap tienen canonical autoreferida en el dominio público.

## Defecto 12: 26 enlaces del corpus a una ruta que no existe (cerrado con republicación)

El barrido de enlaces internos ([`scripts/kh13-barrido-enlaces.sh`](../../scripts/kh13-barrido-enlaces.sh))
mostró que 10 piezas enlazaban el glosario con la forma `](/glosario/<slug>)`. Esa ruta no existe: la
canónica del taxónomo es `/ayuda/glosario/<slug>` ([`src/lib/kh13-editorial-taxonomia.mjs:81`](../../src/lib/kh13-editorial-taxonomia.mjs#L81)),
así que 12 destinos respondían 404 dentro de contenido ya publicado. Se reescribieron los 26 enlaces a la
forma canónica y se regeneraron los fixtures.

Como el cuerpo entra en el sello, la corrección no puede sobrescribir la revisión vigente: exige revisión
nueva. Las 10 piezas pasaron de revisión 2 a 3 y `AY-45` de 1 a 2; las revisiones anteriores quedan
archivadas e inmutables. El núcleo reporta 169 vigentes (158 en rev 1, 1 en rev 2, 10 en rev 3).

Dos hallazgos salieron del camino, y ambos son del instrumento, no del contenido:

- **El convertidor perdía trazabilidad sin avisar.** `scripts/kh13-editorial-md-a-fixtures.mjs` derivaba
  `fuentes_json` con una expresión que solo aceptaba un segmento de ruta; al cambiar la forma del enlace,
  16 relaciones del glosario desaparecían de las piezas afectadas. Se corrigió la expresión y la regresión
  queda fijada en [`tests/kh13-enlaces-internos.test.mjs`](../../tests/kh13-enlaces-internos.test.mjs): todo
  enlace editorial del corpus debe resolver a una ruta canónica publicada, la forma jubilada no puede
  volver, y el recuento de relaciones no puede bajar.
- **`AY-45` tenía contenido del corpus sin publicar.** Su `resumen` estaba en el markdown pero no en la
  revisión vigente, así que `sello_reproducible` fallaba. El attest por pieza lo destapó en cuanto los
  fixtures se regeneraron desde el corpus; antes coincidía porque se comparaba contra un fixture viejo.
  Se publicó su revisión 2 y el attest volvió a 0 FALLA.

## Defecto 13: la imagen social declarada respondía 404 (cerrado y desplegado)

`PortalLayout` declara `og:image` y `twitter:image` apuntando a `/images/og-default.webp`, que no existía
en `public/images/`: toda página compartida perdía imagen. Se generó el activo contra los tokens de marca
ya declarados (`primary #294C38`, `accent #BA7858`, `surface #F5F3EB`) y el escudo del favicon, con el
script reproducible [`scripts/kh13-og-imagen.mjs`](../../scripts/kh13-og-imagen.mjs)
(`node scripts/kh13-og-imagen.mjs`). El archivo entra en `public/images/og-default.webp` (1200×630, WEBP) y
se copió al `dist/client` del contenedor en marcha, que es donde lo sirve Astro sin reconstruir la imagen;
la guarda de `tests/kh13-enlaces-internos.test.mjs` exige que el activo exista y que el layout lo declare.

## Higiene de credenciales abierta por este incremento

La publicación editorial se hizo con un token de Strapi de vida corta, creado por API de administración con
los siete ámbitos exactos del flujo (`api::articulo-editorial` find/findOne y `api::revision-articulo`
create/find/findOne/aplicarTransicion/promoverVigenteArticulo), y revocado al terminar la corrida. Quedó
además revocado `kh13-editorial-publicacion`, token permanente de ámbito completo creado el 2026-12-08 para
la importación y sin uso desde las 12:23Z: su secreto no está en ningún archivo del proyecto ni en el
entorno de los contenedores, así que no había consumidor que romper. En la base solo quedan
`formacion-prod-bff-granular` (el BFF de la app) y `Read Only`.

## Correcciones al registro previo

Quedan retiradas de toda conclusión dos afirmaciones que circularon en la sesión sin sustento en este
árbol: que existía `scripts/kh13r1-lote-produccion.mjs` con lotes de publicación (no está en el
repositorio ni en el historial de esta rama) y que el núcleo tenía «124 publicadas y 45 en borrador» (la
base reporta 169 publicadas y vigentes). Los lotes sí son reales como dato de autoría: `lote: A–H` está en
el frontmatter de las 169 piezas y el attest lo verifica.

## Estado del programa

Cerrado este acta, **los dos incrementos que faltan por construir son KH-13.11 —gate integral y liberación
progresiva— y KH-13.12 —asistente de ayuda fundamentado—**. En KH-13.11 caen la comprobación periódica de
enlaces y la política de caducidad por pieza. KH-13.9 tiene núcleo funcionando
(`src/lib/kh13-pqr-core.mjs` y sus rutas) con aceptación `.01`–`.06` abierta.

Cobro en línea: `WOMPI_ONLINE_ENABLED=true` desde 2026-12-08 18:53Z en el servicio de Reservas. Las claves
configuradas son de prueba (`pub_test_…`), así que el flujo de pago corre en entorno sandbox de WOMPI;
para cobrar dinero real hacen falta las claves de producción de la cuenta, que es un dato del titular de
cuenta y no un trámite interno.

## Estado

**KH-13.10: CERRADA con tres huecos nombrados** — 15 piezas con fuentes solo en la matriz, 35 entradas de
glosario sin columna de responsable ni criterio en la matriz, y los controles de mantenimiento (programación
del chequeo de enlaces y caducidad por pieza) aplazados a KH-13.11. Los defectos 12 (26 enlaces del corpus a
una ruta inexistente) y 13 (`og:image` con 404) se cerraron en este acta con su verificación en producción; el
marcado `JSON-LD` de las piezas se difiere a KH-13.11 por decisión de Dirección, no como deuda oculta. Ninguna
pieza está en contradicción entre el repositorio y producción: ese es precisamente el contenido del artefacto,
y ahora también de los enlaces que sirven. Firmado por quien ejerce el rol de Dirección según
[15-acta](15-acta-designacion-titulares-kh13.md).
