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
| KH-13.10.05 Publicación y mantenimiento | **PARCIAL** | 169 publicada+vigente con sello v1, sitemap y lector público por flag. Comprobación periódica de enlaces y política de caducidad por pieza: no existen, van a KH-13.11. |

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
  true`, digest v1.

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
glosario sin columna de responsable ni criterio en la matriz, y los controles de mantenimiento (enlaces y
caducidad) aplazados a KH-13.11. Ninguna pieza está en contradicción entre el repositorio y producción:
ese es precisamente el contenido del artefacto. Firmado por quien ejerce el rol de Dirección según
[15-acta](15-acta-designacion-titulares-kh13.md).
