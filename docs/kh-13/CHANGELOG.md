# KH-13 — Registro de centralización documental

**Fecha:** 2026-12-06 · **Edición:** organización documental 01 · **Versiones de origen:** 0.1.0

Por instrucción del titular, los siete entregables quedan centralizados en `docs/kh-13/`, incluyendo ADR-011. `README.md` es el plan maestro y punto de entrada. La versión técnica original se conserva en cada documento; las copias incorporan una nota de centralización para distinguir esta edición de presentación de una revisión de fondo. Se conservan los originales fuera de este paquete.

## Equivalencias

| Referencia histórica | Destino actual | Alcance |
|---|---|---|
| ADR-010 editorial (referencia anticipada en WP/BM/MMC/MCN) | ADR-011 | Solo referencias editoriales |
| KH-12 editorial / KH-12.0–12.12 editorial | KH-13 / KH-13.0–13.12 | Solo referencias editoriales |
| ADR-011 en `docs/kh-00/adr/` | [ADR-011 en `docs/kh-13/`](ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md) | Ubicación canónica solicitada |
| ADR-010/KH-12 de rutas | Sin cambio | Preservar IDs y documentos |
| ADR-009/KH-11 de acompañamiento | Sin cambio | Preservar IDs y documentos |
| AY, CF, POL, INS, GLO, REQ, MCN, NC, T, DN, DA, GN, HE y D-ADR011 | Sin cambio | Preservar trazabilidad |

Los hallazgos de la auditoría KH-13.0 mantienen referencias históricas y SHA de evidencia; no son instrucciones para renombrar el programa de rutas. Las menciones históricas a aprobación pendiente se interpretan según su fecha de corte: la organización KH-13 ha sido solicitada, pero las decisiones técnicas, jurídicas, gates y despliegues siguen pendientes de su aprobación y evidencia correspondiente.

## Archivos de origen y destino

| Origen | Destino |
|---|---|
| `White-Paper-Identidad-Iwage-Conocimiento-v0.1.0.md` | [01-white-paper-identidad-iwage-conocimiento.md](01-white-paper-identidad-iwage-conocimiento.md) |
| `Benchmark-centros-ayuda-confianza-identidad-Iwage-v0.1.0.md` | [02-benchmark-ayuda-confianza-comunicacion-institucional.md](02-benchmark-ayuda-confianza-comunicacion-institucional.md) |
| `Matriz-Maestra-Contenidos-Iwage-Conocimiento-v0.1.0.md` | [03-matriz-maestra-contenidos.md](03-matriz-maestra-contenidos.md) |
| `Matriz-Cumplimiento-Normativo-Iwage-Conocimiento-v0.1.0.md` | [04-matriz-cumplimiento-normativo.md](04-matriz-cumplimiento-normativo.md) |
| `ADR-011-arquitectura-editorial-confianza-iwage-v0.1.0.md` | [ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md](ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md) |
| `KH-13.0-Informe-reconciliacion-editorial-ADR-011-v0.1.0.md` | [05-informe-reconciliacion-kh-13-0.md](05-informe-reconciliacion-kh-13-0.md) |
| `KH-13-Plan-maestro-epicas-backlog-editorial-v0.1.0.md` | [README.md](README.md) |

## Documentos futuros (no incluidos ni generados)

`06-reconciliacion-entorno-efectivo.md`, `07-diseno-fisico-contratos-y-acl.md`, `08-plan-produccion-editorial-y-registro-de-versiones.md`, `09-procedimientos-atencion-y-cumplimiento.md`, `10-plan-pruebas-migracion-rollout.md`, `GATE-ENTRADA-KH13.md`, `GATE-KH-13-EVIDENCIAS.md`.

## Integridad SHA-256

| Destino | SHA-256 de origen | SHA-256 de copia |
|---|---|---|
| `01-white-paper-identidad-iwage-conocimiento.md` | `dd5a4d7aa6bd871fffb64421412365758778be101f3eaa28a6a5f2b3d7855a3d` | `93bb0331fa42c344543d7a6467e88adfcf98f91094e0faf74584a01beeb0fceb` |
| `02-benchmark-ayuda-confianza-comunicacion-institucional.md` | `a992320a3aaad7429f99d2467f4ebb137e0067d96c19a940caa29da7664b37af` | `0cf50b4dc1c0019a1a92a282f0f3b77b0695fd3320f0c2d9d18182e8a6680ecf` |
| `03-matriz-maestra-contenidos.md` | `a4f201213360aeb09f011a859b76c21d494281a2ca06d88b9771db1ad57f5227` | `0bc5ac3f8d6c7f5223b2eb5a5117f8869495c3e03d8cb7904bc529e8a3a6bd3c` |
| `04-matriz-cumplimiento-normativo.md` | `585acea3ce989b5957c538b83313feaa01755f6e8c19398aef8a87bfba5867de` | `264fdf3f0b40a3add83763034cf6d9eeb9b8df56535a2024cc518ed68c677e88` |
| `ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md` | `ac8f006c3c9ad2c3b0a434f7e5f5335a0db47e53f52556b073b7d841b852e81d` | `ab37d324936b8856674982965389eb7ad5aefa7fc2572d14c5eb9d6f5e7858e3` |
| `05-informe-reconciliacion-kh-13-0.md` | `a0a304e2eff66aed03f87bd270029add323644dc87fd85df7bfe3b329d815c9b` | `81b3fb57248d6457ceb97d2411ef9aaf0763dce680334e83f6b10009abbd336c` |
| `README.md` | `80a89341be68a5532a967489733d2e157b588efd98637ae09b0c6cefae277738` | `afe483e4476111a4775b3b0800ee7582c873e7e3462ec9b694181317934b281e` |

No se ha modificado GitHub, el servidor, la legislación de referencia ni los datos. No se han ejecutado pruebas de software ni cerrado gates. Antes de incorporar al repositorio, comprobar que no existan versiones posteriores y actualizar los índices externos que referencien ADR-011 sin duplicar su fuente canónica.

## Actualización aditiva KH-13.0-E — 2026-12-06

Las afirmaciones anteriores corresponden al corte de centralización. Se añadieron los entregables [06](06-reconciliacion-entorno-efectivo.md), [07](07-matriz-reutilizacion-y-brechas.md), [08](08-reconciliacion-controles-normativos.md), [09](09-diseno-tecnico-minimo.md), [10](10-linea-base-regresion.md), [gate de entrada](GATE-ENTRADA-KH13.md) y [evidencias](GATE-KH-13-EVIDENCIAS.md), junto con salidas sanitizadas. Sus nombres reemplazan para esta orden la lista de documentos futuros del corte anterior. Se agregaron referencias a los índices generales; ADR-011 permanece aquí como fuente canónica. El informe 05 permanece intacto.

El SHA de `README.md` tras la adición es `50babbcda6756633ed0d669bc095a7059331ad39a5d950addde8d8584d7bacd7`; el hash de copia anterior se conserva arriba como registro histórico. Se ejecutaron pruebas aisladas con las limitaciones de [10](10-linea-base-regresion.md); no se implementó ni desplegó KH-13. La carpeta sigue sin seguimiento de Git. La aprobación de KH-13.1 y los gates de lanzamiento siguen pendientes.

## Endurecimiento KH-13.1-R1 — 2026-12-08

Tras la auditoría independiente ([21](21-auditoria-independiente-kh13-1.md)) se implementaron las correcciones del ciclo R1 (hallazgos VE-01..VE-10). Rama `kh13-1-r1-endurecimiento`, worktree `.kh13r1-wt`.

### Hallazgos cerrados (10 de 10)

| Hallazgo | Tarea | Corrección |
|----------|-------|------------|
| VE-01 identificadores | T01 | Forma externa (2 dígitos) y forma canónica (3 dígitos) como la misma identidad |
| VE-02 inmutabilidad | T02 | Trigger PostgreSQL `trg_revision_inmutable_guard` |
| VE-03 digest integral | T03 | Digest v2 cubre revisión entera, no solo cuerpo |
| VE-04 concurrencia | T04 | Acción transaccional `aplicar-transicion` con verificación de lock_version |
| VE-05 sanitización | T06 | Parser+allowlist reemplaza regex blacklist |
| VE-06 auditoría | T05 | Auditoría escrita en la misma transacción que la mutación |
| VE-07 vigencia | T07 | Índice único + lectores consistentes (pre-existente) |
| VE-08 importador | T08 | Paginación completa, bloqueo si inventario falla |
| VE-09 URLs | T09 | URLs canónicas según ADR-011 §169-172 |
| VE-10 attest | T10 | Metadata estructurada en APPROVE ligada al digest |

### Hallazgos bloqueados (0 de 10)

Todos los hallazgos VE-01..VE-10 fueron cerrados exitosamente.

### Documentación generada

- [22-correcciones-kh13-1-r1.md](22-correcciones-kh13-1-r1.md): Lista de correcciones implementadas
- [23-acta-revalidacion-kh13-1-r1.md](23-acta-revalidacion-kh13-1-r1.md): Acta de revalidación
- [24-estado-capa2-endurecimiento.md](24-estado-capa2-endurecimiento.md): Estado detallado de la Capa 2

### Verificación

148 pruebas pasando, build exitoso. Suite KH-13 completa. Todos los hallazgos VE-01..VE-10 cerrados. La aprobación de Dirección sigue pendiente.

## KH-13.2 — Centro de Ayuda y búsqueda — 2026-12-08

Implementación del Centro de Ayuda público sobre el núcleo editorial hardened de KH-13.1-R1.

### Tareas completadas

| ID | Trabajo | Implementación |
|----|---------|----------------|
| KH-13.2.01 | Mapa de tareas | Agrupación por categoría en `/ayuda` con campo `categoria` en `articulo-editorial` |
| KH-13.2.02 | Páginas y artículos | Detalle `/ayuda/[slug]` con pasos, precondiciones, versiones, relacionados y escalamiento (desde `contexto_json` y `fuentes_json`) |
| KH-13.2.03 | Búsqueda L0 | Búsqueda por título, resumen y categoría con `$containsi`; filtro por familia `ayuda` |
| KH-13.2.04 | Enlaces y resolución | Resolución de `fuentes_json` a URLs canónicas por familia; sección "Ver también" en detalle |

### Cambios

- `strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json`: campo `categoria`
- `src/pages/ayuda/index.astro`: índice con búsqueda, agrupación por categoría, Container y primitivas tipográficas
- `src/pages/ayuda/[slug].astro`: detalle con metadatos de revisión, pasos, precondiciones, relacionados y escalamiento
- `src/pages/api/public/articulos/[familia]/[slug].ts`: proyección pública ampliada con `audiencia`, `categoria`, `publicada_at`, `contexto_json`
- `tests/kh13-centro-ayuda.test.mjs`: 7 pruebas nuevas de resolución de enlaces, validación de slug y estructura de metadatos
- `tests/kh13-endpoints-http.test.mjs`: actualización de aserción de proyección pública (campos nuevos)

### Verificación

155 pruebas KH-13 pasando, build exitoso.

## KH-13.3 — Ayuda contextual y reconciliación de procedimientos — 2026-12-08

Conecta el sistema de ayuda operativo (SECTION_HELP/FIELD_HELP) con el Centro de Ayuda público (/ayuda) mediante un resolver de contexto con fallback local.

### Tareas completadas

| ID | Trabajo | Implementación |
|----|---------|----------------|
| KH-13.3.01 | Inventario de claves | Mapa completo de 10 secciones + 95 campos → artículos AY; cobertura verificable |
| KH-13.3.02 | Actualizar textos | Textos operativos verificados contra UI; cada sección/campo vinculado a su AY aprobado |
| KH-13.3.03 | Resolver ayuda | `kh13-ayuda-resolver.mjs`: resuelve por sectionKey, fieldKey, ruta o reservasKey; fallback local de extractos |
| KH-13.3.04 | Integración bilateral | 8 contextos de Reservas mapeados a AY + política CF; HelpSectionCard enlaza al artículo completo |

### Cambios

- `src/lib/kh13-ayuda-contextos.mjs`: inventario de contextos (secciones, campos, rutas, Reservas)
- `src/lib/kh13-ayuda-resolver.mjs`: resolver con fallback local y API de cobertura
- `src/components/HelpSectionCard.astro`: enlaza al artículo AY completo desde cada sección operativa
- `tests/kh13-ayuda-contextual.test.mjs`: 17 pruebas nuevas de inventario, resolución y prioridad

### Verificación

174 pruebas KH-13 pasando, 30 endpoints HTTP pasando, build exitoso.

## Integración en `main` — 2026-12-08

La rama `kh13-1-r1-endurecimiento` (KH-13.1-R1 a KH-13.9) se integró en `main` con `a25a5d9`. Dos
conflictos resueltos sin perder capacidades de ninguno de los dos lados: el pie de página adopta la
fila institucional de KH-13 (Confianza, Nosotros, Contacto) sobre los enlaces ya presentes, y
`src/pages/ayuda/index.astro` conserva la puerta editorial, el retorno a tarea HU-07-01 y la
agrupación por familia de KH-14.2 junto con la búsqueda por `q` y el subagrupamiento por categoría
de KH-13.2. `kh13-help-core.mjs` toma la URL canónica de `kh13-editorial-taxonomia`, de modo que el
índice de ayuda ya no enlaza a la ruta duplicada `/articulos/...`.

Dos correcciones de integridad surgieron del merge: la consulta del índice ahora pagina hasta agotar
`pageCount` (la versión de 100 elementos truncaba 154 artículos publicados, mismo defecto que VE-08)
y los symlinks `node_modules` y `strapi/node_modules` que la rama arrastraba del worktree — y que en
`main` apuntaban fuera del repositorio — quedaron fuera del árbol y del contexto de Docker.

**Evidencia:** build Astro correcto; suite completa 674 pruebas con 669 pasan, 0 fallan y 5
canceladas por perfil de Chromium ocupado (sin cambio frente a la línea base). Render SSR de `/ayuda`
contra el Strapi real: 154 tarjetas con enlaces canónicos, `?q=cuenta` devuelve 7 resultados y
`volver` se propaga a las tarjetas. El corpus de 169 revisiones sigue publicado y vigente tras la
integración.

## Superficie pública con el flag encendido — 2026-12-08

`KH13_EDITORIAL_PUBLIC_ENABLED=true` quedó activo en `/home/ubuntu/negocio/.env` y en el contenedor
`formacion_app`. Abrir la puerta expuso nueve defectos que con el flag apagado eran invisibles: ocho se
corrigieron en este incremento y el noveno queda registrado porque su cierre es una decisión editorial,
no una línea de código:

1. **Cuatro páginas leían el flag con `import.meta.env`** (`ayuda/[slug]`, `nosotros`,
   `ayuda/glosario/index`, `sitemap.xml.ts`). Con `output: 'server'` y sin esquema de variables en
   `astro.config.mjs`, ese valor es `undefined` en SSR, así que las páginas servían "contenido en
   preparación" aunque el flag estuviera encendido. Ahora usan `process.env`, como el resto del
   portal, y `tests/kh13-build-guards.test.mjs` falla si vuelve a aparecer la forma incorrecta.
2. **`/confianza` no encontraba la versión publicada.** `confianza/[slug].astro` solo resolvía por
   `slugPropuesto` del catálogo estático (p. ej. `aliados-y-terceros`), y las 12 políticas publicadas
   tienen otro slug (`terminos`, `accesibilidad`, …). El detalle ahora prefiere la revisión publicada
   y vigente del núcleo —con verificación de sello y `estado_documento`— y conserva el catálogo como
   respaldo; el índice enlaza el slug publicado y etiqueta `Publicada rev. N`.
3. **El índice de confianza filtraba con los campos equivocados.** `proyeccionPermitida()` exige
   `estado` y `es_vigente` en el objeto revisión; la consulta pedía solo `numero`, `titulo`, `resumen`,
   `digest` y `publicada_at`, de modo que las 12 puertas se cerraban y todo aparecía "sin publicar".
   Se añadieron los dos campos a `fields`.
4. **`/nosotros/<slug>` contradecía su propia URL canónica.** La taxonomía asigna
   `institucional → /nosotros`, pero la página solo leía el catálogo estático mientras 15 artículos
   institucionales están publicados y vigentes. El detalle sirve ahora la revisión publicada (mismo
   patrón de puerta, sello y saneado) y el índice muestra `Publicada rev. N` o `En preparación` según
   corresponda.

5. **Las cuatro páginas de detalle respondían 200 o 302 con contenido inexistente.** En
   `ayuda/[slug]` el error `no_encontrado` se pintaba en pantalla pero no fijaba el código HTTP, así
   que el sitemap publicaba URLs suaves de 404 y la página contradecía a
   `/api/public/articulos/...`, que ya devuelve 404; en `nosotros/[slug]`,
   `ayuda/glosario/[slug]` y `confianza/[slug]` la rama de "no encontrado" era un `Astro.redirect`
   al índice, que un rastreador registra como página existente. Ahora las cuatro fijan 404 cuando
   no hay revisión vigente ni respaldo estático, `integridad_no_verificable` también es 404 en la
   ruta retirada, y `no_disponible` (flag apagado) conserva 200 con su nota, que es el
   comportamiento documentado del interruptor. Un guard estático falla si alguna de las cuatro
   vuelve a redirigir al índice o deja de fijar 404.

Además, `ayuda/[slug].astro` mostraba `set:html={revision.cuerpo}` sin saneado —agujero VE-05 en la
ruta de lectura, dado que los ciclos de vida no sanean al escribir—; pasa por `renderRichHtmlForAula`
como el detalle genérico, y un guard estático exige ahora que toda línea `set:html=` de las páginas
editoriales cite un saneador.

6. **Cuatro canónicas de glosario redirigían al índice.** `ayuda/glosario/[slug].astro` solo leía
   `GLO_ENTRIES`, y 4 de los 35 términos publicados tienen en el núcleo un slug que no existe en el
   catálogo (`derecho-de-acompanamiento`, `recurso-de-conocimiento`, `reversion-del-pago`,
   `ruta-de-conocimiento-aplicado`): su URL canónica respondía 302 en producción. MEDIDO antes del fix
   y 200 después. El detalle prefiere hoy la revisión vigente con sello verificado y el índice enlaza
   al slug del núcleo; el término de trabajo queda como respaldo para lo aún no publicado. Es el mismo
   defecto de forma que el n.º 2 y el n.º 4: tres familias servían el catálogo estático como si fuera
   la fuente, cuando la fuente es el núcleo.
7. **El sitemap no listaba ninguna política publicada y duplicaba términos.** `sitemap.xml.ts` traía su
   propio mapa familia→ruta y una llave comparaba la familia contra el literal de la ruta, donde el
   enum dice `politica` y la URL es `/confianza`: 0 de las 12 políticas publicadas aparecían en
   `/sitemap.xml`. La causa de fondo es la duplicación del mapa, no el literal, así que el endpoint
   ahora llama a `canonicalUrl`. Dos defectos más del mismo archivo cerrados de paso: pedía
   `pageSize: 500` en una sola llamada cuando Strapi lo recorta a 200 sin avisar (patrón VE-08 —hoy son
   169 publicadas, así que no mordía todavía—) y emitía catálogo estático y núcleo sin deduplicar, con
   lo que `/ayuda/glosario` figuraba 70 veces para 35 términos. `novedad` queda excluida a propósito: su
   canónica declarada `/nosotros/novedades/<slug>` no tiene página (decisión provisional, KH-13.6) y 0
   artículos; enlazarla sería publicar un 404.

8. **Dieciséis URLs del catálogo duplicaban la canónica de lo que el núcleo ya publica.** MEDIDO con el
   flag encendido sobre la imagen desplegada (`94e742f`): 12 URLs de `/confianza/<slugPropuesto>` y 4 de
   `/ayuda/glosario/<slug>` respondían 200 y se auto-declaraban `rel="canonical"` frente a la revisión
   publicada de la misma pieza, que vive en otro slug. Dos de ellas anunciaban además «Término en
   validación» un término ya publicado. La regla ya existía en el sitemap (`clavesPublicadas`, filtro
   por clave); lo que faltaba era que las páginas la aplicaran: el respaldo estaba indexado por slug y
   la autoridad del núcleo es la clave. `src/lib/kh13-legado.ts` consulta ahora la revisión vigente por
   `clave` y la ruta legada cede con 301 hacia `canonicalUrl`; si la clave no está publicada, el
   catálogo conserva su borrador, y si Strapi cae la página sigue sirviendo en vez de convertir el
   legado en 5xx. La decisión es pura y probada en `tests/kh13-legado-canonical.test.mjs`, incluido el
   caso que evita el bucle de 301 cuando ambos slugs ya coinciden.

   Corrección de alcance sobre el conteo, para que la evidencia no se lea peor de lo que es: el primer
   barrido midió códigos de estado sobre los 61 slugs del catálogo y reportó «61 duplicados». Estaba mal.
   El álgebra de conjuntos contra la base muestra 13 de 14 slugs institucionales y 31 de 35 de glosario
   **iguales** en catálogo y núcleo, así que esas 44 rutas sirven la revisión publicada y nunca fueron
   duplicadas. El duplicado real era el slug que difiere: 12 + 4 = 16. DESPUÉS del fix, medido en
   producción (`163592a`): las 16 responden 301 y el destino responde 200; ninguna canónica del núcleo se
   redirige a sí misma ni encadena.

9. **Cinco claves de política tienen identidad conflictiva entre el mapa de trabajo y la matriz.** Al
   aplicar el 301 por clave apareció un defecto de datos anterior a este incremento: en
   `kh13-politicas-framework.ts` (KH-13.4) las entradas CF-01, CF-03, CF-04, CF-07 y CF-12 llevan
   `titulo` y `contenido` que no son los que declaran `03-matriz-maestra-contenidos.md` y el núcleo
   publicado. Matriz y las 12 revisiones publicadas coinciden entre sí (CF-01 «Términos generales y
   condiciones de uso», CF-12 «Accesibilidad, inclusión y participación»); el mapa de trabajo dice
   «Transparencia y cambios» y «Aliados y terceros». Consecuencia medida: `/confianza/aliados-y-terceros`
   ahora redirige a `/confianza/accesibilidad` —identidad correcta por clave, pero el lector llega a otro
   asunto del que anunciaba la URL—. Esto no se arregla con código en este incremento: exige decisión
   editorial sobre si esas cinco entradas se jubilan o se renumeran. Mientras se decide, el catálogo
   sigue siendo no-autorativo, como ya lo declaraba E-13E-35 («estructura de trabajo, no contenido
   aprobado»).

**Evidencia de render SSR contra el Strapi real (flag encendido):** `/confianza` lista 12 tarjetas
con `Publicada rev. 1` y enlaces al slug publicado (`terminos`, `accesibilidad`, …);
`/confianza/terminos` muestra el sello `kh13.digest.v1`; `/nosotros` marca 13 publicadas y una sola
`En preparación` (INS-13, sin revisión vigente); `/nosotros/origen` y `/nosotros/filosofia` sirven el
cuerpo publicado con huella de versión, y `/nosotros/manifiesto` —sin publicación— conserva el respaldo
estático; `/ayuda/actualizar-perfil` muestra `Revisión #N` y su huella; `/ayuda/glosario` lista los 35
términos enlazando al slug del núcleo. `/sitemap.xml` exporta 179 URLs, 179 distintas, y un barrido
sobre las 179 devuelve 200 en todas —antes: 215 con duplicados y cero entradas de `/confianza/<slug>`—.
Composición exacta de esas 179, verificada contra la base: 169 revisiones publicadas y vigentes (169 =
107 ayuda + 35 glosario + 15 institucional + 12 política, una vigente por artículo) + 9 páginas estáticas
+ `/nosotros/manifiesto`, que aporta el catálogo porque INS-13 no existe como artículo en el núcleo
(publicadas: INS-01…INS-12, INS-14, INS-15, INS-16). Cero rutas del núcleo quedaron fuera.
Tras el fix del legado (`163592a`): las 16 URLs duplicadas responden 301 y el destino 200; las 44 rutas
con slug compartido siguen sirviendo la revisión publicada sin redirigir, y `/nosotros/manifiesto` sigue
200 por su propia cuenta. Suite sobre el árbol final: 700 pruebas, 693 pasan, 0 fallan, 7 canceladas —
todas de Playwright, por `browserType.launch: Failed to create a ProcessSingleton` (perfil de Chromium
ocupado por otra sesión en esta máquina compartida); subconjunto KH-13 327/327; `astro build` exit 0.
Con el flag apagado el sitemap vuelve a 58 URLs —todas estáticas o del catálogo previo a KH-13, ni una
canónica del núcleo— y, verificado sobre la imagen desplegada en una réplica con el entorno del servicio
(E-13E-41), ninguno de los tres marcadores que solo se emiten con revisión publicada (`kh13.digest`,
«Sello de integridad», «Huella de la versión») aparece en las 179 rutas: el cuerpo publicado no se filtra.
El modo apagado es internamente coherente: sus legadas sirven el catálogo sin 301, las canónicas del
núcleo responden 404 y el sitemap apagado no las anuncia; además su `/confianza` enlaza los 12 slugs de
`slugPropuesto` y los 12 responden 200, así que no publica enlaces rotos.
Suite completa sobre el árbol final (`f772baa`): 689 pruebas, 682 pasan, 0 fallan, 7 canceladas —todas
de Playwright, por el perfil de Chromium ocupado en esta máquina compartida; la línea base tenía 5 de la
misma clase y ningún cancelado nuevo es de este incremento.

**Límite honesto:** las secciones estructuradas de KH-13.2.02 (pasos, precondiciones, escalamiento) no se
renderizan porque el corpus no las autoría, no por falta de infraestructura. MEDIDO: `contexto_json` está
declarado en el esquema de `articulo-editorial` (`type: json`), existe como columna `jsonb` en
`articulos_editoriales` y el lector ya lo parsea con prueba propia (`kh13-centro-ayuda.test.mjs`,
KH-13.2.02); pero 0 de los 169 artículos de `docs/kh-13/importacion/articulos.json` traen la clave
`contexto` y las 169 filas tienen la columna en NULL. El importador reenvía el objeto del corpus sin
recortarlo, así que en cuanto el contenido se autoría llega al lector sin tocar código. El cuerpo
narrativo sí se publica completo.

## Defecto 9 cerrado y recorrido completo con el flag encendido — 2026-12-08

**Defecto 9 cerrado en código (`a81771b`), no con una decisión diferida.** Las doce entradas de
`kh13-politicas-framework.ts` toman ahora título, `slugPropuesto`, conceptos POL, controles MCN y
revisor de las tres fuentes autorativas que se leían en desacuerdo: `03-matriz-maestra-contenidos.md`
§4.1, `04-matriz-cumplimiento-normativo.md` §5 y los doce ficheros del corpus
`docs/kh-13/contenidos/confianza/CF-NN-*.md`. Las cinco entradas cuyo asunto era otro (CF-01, CF-03,
CF-04, CF-07, CF-12) dejan de prometer lo que no son; las siete restantes se alinean por el mismo
criterio, porque la corrección parcial habría dejado el catálogo otra vez sin una sola invariant. Los
doce slugs del mapa de trabajo anterior no se borran: pasan a `SLUGS_JUBILADOS` y
`confianza/[slug].astro` los clausura con 301 hacia la entrada que hoy lleva su asunto, así que una URL
que ya se enlazó no cae en 404. La prueba `tests/kh13-politicas-matriz-identidad.test.mjs` (10 casos)
es la guarda: parsea matriz, normativa y corpus y falla si el catálogo vuelve a divergir, si dos
identificadores colisionan en la URL canónica, o si un slug jubilado apunta a una entrada muerta.
Efecto lateral corregido de paso: `kh13-ayuda-resolver.mjs` derivaba el enlace de política de cinco
`politicaSlug` mantenidos a mano en `kh13-ayuda-contextos.mjs`; ahora se lee del catálogo, que es quien
conoce la identidad CF, y esas cinco líneas quedan eliminadas.

**Defecto nuevo, encontrado por el recorrido y no por una prueba (`c6428da`).** Cuatro páginas lectoras
(`articulos/[familia]/[slug]`, `ayuda/[slug]`, `ayuda/glosario/[slug]`, `nosotros/[slug]`) imprimían la
huella con `String(digest).slice(0, 12)`. Sobre `kh13.digest.v1:<sha256>` eso corta justo en
`kh13.digest.` y borra el `v1`: el lector veía una etiqueta que no distingue el sello verificable del
legado v0, que es la diferencia que VE-03 obliga a mostrar. Se centraliza en `etiquetaSello()` —recorta
solo el hash y etiqueta los digest sin prefijo con su esquema— con caso propio en
`tests/kh13-editorial-core.test.mjs`. El resto de las superficies ya mostraba el sello completo, así
que el defecto era de presentación y no de verificación: ninguna página servía contenido con un sello
roto.

**Recorrido completo con `KH13_EDITORIAL_PUBLIC_ENABLED=true` fuera del entorno de usuarios
(107/107).** Entorno: red `kh13_lab` con `kh13_lab_db` (Postgres 16, datos restaurados desde un volcado
de la base de Formación, leído una vez y nunca escrito), `kh13_lab_strapi` (el checkout construido y
`strapi start`, 127.0.0.1:1343), `kh13_lab_redis` (sesiones de operador, 127.0.0.1:5437) y el `dist/`
del host sirviendo en 127.0.0.1:4331. Producción intacta: cero escrituras sobre `sostenibilidad_db`,
`formacion_web` y `formacion_strapi`, verificado por contenedor y por puerto de destino de cada llamada.
El ciclo de vida se manejó por la superficie de producto —sesión real de operador y endpoints Studio—,
no por las rutas crudas de Strapi, porque estas últimas no validan la máquina de estados: autoría,
capability, motivo obligatorio, anti-autoaprobación, `lock_version` y sello se ejercitan donde los ve
una editora real. El recorrido cubre las diez fases: sesión y permisos (401 credencial, 401 sin sesión,
403 por capability); identidad del artículo (201, 409 `conflicto_identidad_canonica`); lector cerrado
antes de publicar; ciclo completo `borrador → en_revision → aprobada → publicada` con 409 de
concurrencia, 422 por motivo vacío **sin mutar estado**, `revision_inmutable` sobre fila sellada y
`promover-vigente` por la ruta real de publicación; lectura (página, API pública, sitemap, una sola
vigente por artículo); manipulación directa por SQL (los tres rechazos del trigger); segunda revisión
numerada por máximo y rotación de la vigente; `ARCHIVE` con 404 posterior y archivada terminal;
bitácora (`registros-editoriales` con actor, acción y estados del asiento para las cinco acciones);
autoaprobación de un superautor (403) y, en la fase de integridad, un sello ilegible inyectado por SQL
que hace fallar las tres puertas: la página no sirve contenido (404), la API responde 503
`integridad_no_verificable` y transicionar devuelve 409 `sello_no_verificable`. Artefacto reproducible:
[evidencias/kh13-viaje-laboratorio.mjs](evidencias/kh13-viaje-laboratorio.mjs) con su salida en
[kh13-viaje-laboratorio-20261208.log.txt](evidencias/kh13-viaje-laboratorio-20261208.log.txt).

**Barrido de superficies lectoras sobre el mismo artefacto (38/38).**
[evidencias/kh13-superficies-laboratorio.mjs](evidencias/kh13-superficies-laboratorio.mjs): tres
artículos publicados al azar por familia sirven 200 con su título y el sello con esquema visible en
`/confianza`, `/ayuda`, `/ayuda/glosario` y `/nosotros`; los doce slugs jubilados responden 301 y el
destino 200; `/sitemap.xml` y los cinco índices en 200; la API pública devuelve la vigente con su sello
y 404 limpio para slug inexistente. Medición honesta de un supuesto que el código no puede cumplir:
la familia `novedad` tiene **cero** artículos publicados en el corpus (0 en la base de producción y 0
en la réplica), porque el prefijo NV está en el esquema pero la matriz KH-13 no le asigna contenido en
esta fase; lo verificable ahí es que la ruta responde 404 coherente, y el ciclo de vida de una novedad
real sí se ejercitó en el recorrido (NV-98 publicada, leída con sello, archivada y luego 404).

**Regresión sobre el árbol de estos dos commits:** suite completa `node --test tests/*.test.mjs` =
**719 pruebas, 719 pasan, 0 fallan, 0 canceladas**; subconjunto KH-13 = **338/338**; `npm run build`
exit 0. Las siete cancelaciones que arrastraban las filas anteriores (y la línea base desde E-13E-15)
tienen ahora causa y remedio medidos: el runner hereda un `TMPDIR` bajo el directorio runtime de la
sesión del agente y Chromium no puede crear su `SingletonLock` (`Permission denied (13)`), lo que
cancelaba cinco suites de navegador. Con `TMPDIR` escribible (`/tmp/pw-profile`) esas mismas suites
pasan — se verificó primero con un wrapper aislado y luego con la corrida completa —, así que el número
deja de ser un diferido ambiental y pasa a ser verde.

**Deploy y verificación en producción (`e540317`, mismo día).** Reconstrucción de `negocio-formacion_app`
con `--build-arg GIT_SHA=e540317` y recreado de `formacion_web` en 15,7 s (`healthy`, `restarts=0`,
reversión etiquetada `rollback-163592a`). La comparación antes/después se corrió sobre el artefacto, no
sobre el árbol: con `163592a` desplegado, 31 de 35 comprobaciones eran verdes y las 4 fallas eran
exactamente las cuatro páginas que recortaban el sello; con `e540317` son 35/35 —`kh13.digest.v1:`
visible en `/ayuda/<slug>`, `/ayuda/glosario/<slug>`, `/nosotros/<slug>` y `/articulos/<familia>/<slug>`,
doce canónicas de confianza con sello, doce jubilados con 301 y destino 200, `/sitemap.xml` con 179 locs
cuyo barrido pausado devuelve 200 en las 179 sin un solo redirect ni 4xx, y cero errores en el log—. Los
doce 301 del catálogo renumerado no cambiaron el comportamiento observado porque la rama de legado de
E-13E-42 ya los servía; lo que cambia es quién los declara, que ahora es el mapa de identidad y no una
tabla de traducción. Detalle en E-13E-45.

## KH-13.10 cerrada con attest por pieza — 2026-12-08

**Qué se construyó.** Un attest estructurado por pieza, no un conteo. `scripts/kh13-attest-piezas.mjs`
reconstruye para cada una de las 169 piezas del corpus dieciséis condiciones (identidad, clave y familia,
slug, ruta canónica, título, contenido, sello, vigencia, fila de inventario en la matriz, fuentes,
responsable, criterio de aceptación, ruta declarada, lote, coherencia de estado y trazabilidad de ejecución),
guarda el resultado en `docs/kh-13/attest/attest-piezas.json` y `tests/kh13-attest-piezas.test.mjs` (8/8)
convence al repositorio de que el artefacto es lo que producen sus entradas: si alguien mueve el corpus, los
fixtures o el volcado del núcleo sin regenerar, la suite falla. El estado del núcleo entra como dato de
solo-lectura (`attest/nucleo.json`, volcado de la base `formacion`), nunca como inferencia.

**Qué mostró.** Trece reglas limpias en 169 de 169, incluido el hecho duro: el sello `kh13.digest.v1` de cada
pieza se recalcula desde el repositorio y coincide con el almacenado, así que el contenido servido en
producción es carácter por carácter el contenido del repo. El inventario de la matriz está completo: 169 de
169 piezas producidas tienen fila con fuente. Restan tres huecos nombrados: 15 piezas con fuentes solo en la
matriz, 35 entradas de glosario sin responsable ni criterio porque la tabla §6 de la matriz no tiene esas
columnas, y `INS-13` declarada sin pieza producida.

**Defecto 10, descubierto por el attest y cerrado en el mismo incremento.** INS-01 vivía en
`/nosotros/nosotros` con la página legada aún en `/nosotros`, e INS-16 en `/nosotros/contacto` frente a
`/contacto`: cuatro URLs en 200, cada una declarándose canónica y las cuatro en el sitemap. Se aplicó la
regla que ya regía para el resto del corpus —`resolverLegadoEditorial` con `301` en
`src/pages/nosotros.astro` y `src/pages/contacto.astro`, y `LEGADO_POR_RUTA` en `src/pages/sitemap.xml.ts`
para no enlistar una ruta cuya clave ya publica el núcleo— y la matriz pasó a declarar las canónicas
reales. Con eso el attest queda en 119 PASS íntegro, 50 PARCIAL y 0 FALLA, y `estado_coherente` sube a
169 PASS tras congelar el inventario por orden de Dirección.

**Defecto 11, hallado en el barrido tras desplegar.** `src/components/PortalLayout.astro` tomaba el origen
de la canonical y del `og:url` de `Astro.url.origin`. El proxy exterior no preserva el Host, así que el HTML
publicado declaraba `http://localhost:4328/...` como canónica en las 177 URLs, en contradicción con el
`sitemap.xml`. Se ancló a `process.env.APP_URL`, el mismo origen que ya usaban el sitemap y las rutas de API,
y quedó cubierto por dos guardas: una de fuente en `tests/kh13-seo-navegacion.test.mjs` y una de
comportamiento en `tests/kh13-endpoints-http.test.mjs`, que pide `/ayuda` con un Host ajeno y exige el
origen declarado. Tras el despliegue, el barrido en serie de las 177 URLs del sitemap da 177 `200`, canonical
autoreferida en todas, 169 con sello visible, `/nosotros` y `/contacto` en `301` a su canónica del núcleo y
los doce slugs jubilados de `/confianza` en `301`. Evidencia en E-13E-50 y E-13E-51.

**Corrección al registro de la sesión.** Dos afirmaciones circulaban sin sustento en este árbol y se retiran:
`scripts/kh13r1-lote-produccion.mjs` con lotes de publicación no existe en el repositorio ni en el historial
de la rama, y la distribución «124 publicadas y 45 en borrador» no es la de la base, que reporta 169
publicadas y vigentes. El lote A–H sí es verificable: vive en el frontmatter de las piezas y lo comprueba la
regla `lote_trazado`. Detalle en E-13E-47 a E-13E-49 y en [25-acta](25-acta-cierre-kh13-10.md).

**Veredicto de la fase.** KH-13.10 **CERRADA con tres huecos nombrados**: .01 cerrado (inventario congelado
y coherente con el núcleo), .02 .03 .04 y .05 PARCIAL por los motivos medidos en
[25-acta](25-acta-cierre-kh13-10.md). La validación que sustenta publicar es la cadena interna de revisión
(auditoría independiente KH-13.1, revalidación R1 con los diez hallazgos cerrados, attest por pieza); el
dictamen de abogado externo no se contrató y Dirección no lo condiciona al cierre de la fase, y la bitácora
de publicación lo registra así: `revision_editorial: cadena_kh13_completa`, `attest_juridico: no_consultado`.
Cobro en línea encendido en Reservas (`WOMPI_ONLINE_ENABLED=true`) con claves de prueba, sandbox de WOMPI.
Los dos incrementos que faltan por construir son KH-13.11, gate integral y liberación progresiva (donde
entran el chequeo periódico de enlaces y la caducidad por pieza), y KH-13.12, asistente de ayuda
fundamentado.

## Defectos 12 y 13 — enlaces muertos en el corpus e imagen social inexistente — 2026-12-08

**Defecto 12, 26 enlaces a una ruta que no existe.** El primer barrido de enlaces internos midió que 10
piezas enlazaban el glosario como `](/glosario/<slug>)`, forma que el taxónomo no sirve: la canónica es
`/ayuda/glosario/<slug>`. Doce destinos respondían 404 dentro de contenido publicado y vigente. Se
reescribieron los 26 enlaces, se regeneraron los fixtures y se publicaron revisiones nuevas: el cuerpo entra
en el sello y la revisión vigente es inmutable, así que las 10 piezas quedaron en revisión 3 y `AY-45` en
revisión 2; las anteriores siguen archivadas. El núcleo queda con 169 vigentes (158 en rev 1, 1 en rev 2,
10 en rev 3).

Dos hallazgos del camino, ninguno de contenido:

- `scripts/kh13-editorial-md-a-fixtures.mjs` derivaba `fuentes_json` con una expresión de un solo segmento
  de ruta. Al cambiar la forma del enlace, 16 relaciones del glosario desaparecían sin ningún error: la
  trazabilidad se perdía en silencio. Corregida, y la regresión queda fijada en
  [`tests/kh13-enlaces-internos.test.mjs`](../tests/kh13-enlaces-internos.test.mjs), que verifica cada
  enlace editorial del corpus contra `canonicalUrl`, prohíbe la forma jubilada y no deja bajar el recuento
  de relaciones.
- `AY-45` tenía un `resumen` en el corpus que nunca se publicó: `sello_reproducible` fallaba en cuanto los
  fixtures se regeneran desde el markdown. Antes pasaba porque el attest comparaba contra un fixture viejo.
  El attest por pieza destapó la deriva; se publicó su revisión 2 y volvió a 0 FALLA (119 PASS íntegro,
  50 PARCIAL).

**Defecto 13, `og:image` con 404.** `PortalLayout` declara `/images/og-default.webp` y el archivo no existía
en `public/images/`: ninguna página compartida llevaba imagen. Se generó el activo (1200×630 WEBP) desde los
tokens de marca y el favicon con [`scripts/kh13-og-imagen.mjs`](../scripts/kh13-og-imagen.mjs), y se copió al
`dist/client` del contenedor en marcha; la guarda de fuente exige que el archivo exista y que el layout lo
declare.

**Herramienta nueva y su motivo.** [`scripts/kh13-barrido-enlaces.sh`](../scripts/kh13-barrido-enlaces.sh)
recorre los 177 `<loc>` del sitemap, extrae los href realmente servidos (relativos y absolutos) y pide cada
destino interno una vez, en serie por el `limit_req` de nginx. Muerto es 4xx o 5xx; un `301` es ruta jubilada
y un `302` es salida declarada, y ambos se listan con su destino. El barrido de cierre está en
[`evidencias/kh13-barrido-enlaces-20261208.log.txt`](evidencias/kh13-barrido-enlaces-20261208.log.txt). El
chequeo periódico de enlaces que corresponde a KH-13.11 ya tiene instrumento; falta programarlo.

**Higiene de credenciales.** La publicación usó un token de Strapi de una hora de vida con los siete ámbitos
exactos del flujo, creado por API de administración y revocado al terminar. Se revocó además
`kh13-editorial-publicacion`, permanente y sin uso desde las 12:23Z, cuyo secreto no está en ningún archivo
del proyecto. En la base quedan solo `formacion-prod-bff-granular` y `Read Only`. La fotografía del núcleo
que alimenta el attest se refresca con
[`scripts/kh13-attest-fotografia-nucleo.mjs`](../scripts/kh13-attest-fotografia-nucleo.mjs) (solo lectura,
filtrando la revisión vigente) y el log de evidencias se regenera con `--informe`, en vez de armarse a mano.

