# 21-informe — Auditoría independiente de KH-13.1 y su verificación en código

- **Fecha:** 2026-12-07 · **Ciclo:** KH-13.1-R1 ([plan](20-plan-kh13-1-r1.md))
- **Autoridad del dictamen:** el auditor **independiente**, comunicado por Dirección en el informe «hallazgos de la auditoría independiente» de 2026-12-07. Este documento **transcribe** esos hallazgos y añade la **verificación en código** hecha por el ciclo; no dictamina en nombre del auditor ni reabre su evaluación.
- **Base verificada:** Formación `c5926c9` (baseline declarado por la auditoría) y `main` `4fa4442` (donde se comprueba que ningún archivo del núcleo editorial cambió entre ambas: la diferencia `c5926c9..main` sobre `src/` y `strapi/` del ámbito es vacía).
- **Los números de línea de este documento son los de esa base anterior a R1.** Las correcciones del ciclo KH-13.1-R1 desplazan esas líneas; lo que cambia cada una y dónde queda se cuenta en el documento de correcciones, no aquí. Este informe se conserva como llegó el hallazgo, no se reescribe al compás del código.
- **Qué NO es este documento:** no es una evidencia del registro (eso es [GATE-KH-13-EVIDENCIAS.md](GATE-KH-13-EVIDENCIAS.md)), no autoriza despliegue, no cierra ningún gate, y no modifica VE-01…VE-10 ni las decisiones ya firmadas.

## 1. Resumen

Diez hallazgos: **cuatro P0** (VE-01, VE-02, VE-04, VE-05), un **P0 condicionado** (VE-03, antes de KH-13.4) y **cinco P1** (VE-06 a VE-10). Los diez quedaron **confirmados en código** por la inspección de este ciclo. El contraste adicional del §3 sumó cinco puntos que la auditoría no alcanzó a nombrar, cuatro de ellos en la misma familia de los P0.

| VE | Materia | Severidad según el auditor | Verificado | Tarea que lo cierra |
|---|---|---|---|---|
| VE-01 | Identificadores incompatibles con la AMC | P0 | **sí** | Task 1 |
| VE-02 | Inmutabilidad perdida al archivar | P0 | **sí** | Task 2 |
| VE-03 | El digest no protege toda la revisión | P0 antes de 13.4 | **sí** | Task 3 |
| VE-04 | Cóncurrencia optimista no atómica | P0 | **sí** | Task 4 |
| VE-05 | Sanitización por regex y `set:html` | P0 | **sí** | Task 6 |
| VE-06 | Auditoría incompleta y no transaccional | P1 | **sí** | Task 5 |
| VE-07 | Dos representaciones de la vigencia | P1 | **sí** | Task 7 |
| VE-08 | Importador no plenamente idempotente | P1 | **sí** | Task 8 |
| VE-09 | URLs canónicas sin reconciliar | P1 | **sí** | Task 9 |
| VE-10 | Falta el attest de revisión | P1 | **sí** | Task 10 |

## 2. Hallazgo por hallazgo

### VE-01 · P0 · Integridad editorial — identificadores
**El auditor:** la Matriz Maestra usa `AY-01`, `INS-01`, `CF-01`, `GLO-01`; el código exige tres dígitos, y hasta las pruebas consideran inválido `AY-42`. Eso contradice la instrucción de preservar los identificadores originales y puede impedir importar el inventario. Recomienda admitir dos y tres dígitos sin crear dos identidades, y **no renumerar** los documentos constitutivos.

**Verificación:** confirmada. `src/lib/kh13-editorial-taxonomia.mjs:15` — `const CLAVE_RE = /^([A-Z]{2,3})-(\d{3})$/`. Conteo real sobre `docs/kh-13/03-matriz-maestra-contenidos.md`: **170 identificadores distintos**, de los cuales 99 `AY-NN`, 35 `GLO-NN`, 16 `INS-NN`, 12 `CF-NN` y solo 8 `AY-NNN`. Es decir, el 95 % del inventario era rechazable por el validador. El hallazgo es material: sin este arreglo el importador no puede sembrar el corpus.

### VE-02 · P0 · Integridad histórica — revisiones archivadas
**El auditor:** la función de inmutabilidad contempla publicadas y aprobadas con digest, pero una revisión **anteriormente publicada deja de estar protegida al pasar a `archivada`**; el endpoint ordinario sigue rechazando, la brecha está en la protección de persistencia de Strapi. La inmutabilidad debe depender de haber sido sellada o publicada **alguna vez**, no del estado actual.

**Verificación:** confirmada en las dos copias del predicado — `strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts:26-32` y `src/lib/kh13-editorial-core.mjs:131-137`: `archivada` no aparece, por lo que devuelve `false`. Y la promoción a vigente **archiva automáticamente** la fila anterior (`controllers/revision-articulo.ts:37-42`), de modo que el caso no es exótico: es el flujo normal de toda política reemplazada. Agrava el cuadro que `lifecycles.ts:12-19` incluya `estado` entre las claves mutables de una fila inmutable: dos peticiones consecutivas (primero `estado=borrador`, luego el contenido) reescriben una fila publicada sin violar ninguna guarda. Dato útil para la corrección: `publicada_at` **sí** es un hecho durable (`transicion.ts:68` lo escribe; `:86` lo preserva en la reversión), así que el predicado puede apoyarse en él sin cambiar el esquema.

**Ejecutado en laboratorio (2026-12-08, Strapi 5 + PostgreSQL 16 efímeros, `scripts/kh13r1-lab-pg.mjs`).** Se sembró una fila `estado=publicada` con `digest` y `lock_version=3` y se probó por los tres caminos:

| Camino | Resultado medido |
| --- | --- |
| `PUT /api/revisiones-articulo/{documentId}` con `cuerpo` | **400** «Las revisiones publicadas/aprobadas con digest son inmutables.» |
| El mismo `PUT` cambiando solo `estado` a `borrador` | **400** el mismo rechazo; la fila no cambió |
| `UPDATE` y `DELETE` directos en PostgreSQL | **admitidos**: el cuerpo quedó alterado con `digest` y `lock_version` intactos; la segunda fila publicada se borró |

Dos consecuencias, y van en direcciones opuestas. **Se refuta XC-01** tal como estaba escrito: la elusión en dos peticiones **no reproduce** contra el servidor real, porque la guarda comprueba la fila actual y no la lista de claves de la petición; retirar `estado` del allowlist sigue siendo higiene que hay que hacer, pero no era una brecha explotable. **Se confirma VE-02 en su alcance exacto**: la inmutabilidad aguanta en el content API y en los lifecycles y **cede a nivel de persistencia**, así que la corrección no puede limitarse al código de la aplicación — necesita una guarda en la propia base de datos.

### VE-03 · P0 antes de KH-13.4 · Trazabilidad — digest integral
**El auditor:** el digest se calcula solo sobre el cuerpo y normaliza espacios y saltos; no incluye título, resumen, fuentes ni identidad de la revisión. Propone sellar un objeto canónico (`clave`, `numero`, `titulo`, `resumen`, `cuerpo`, `fuentes`, `version_canonicalizacion`, `digest`) y que la canonicalización no borre diferencias que modifican el significado de Markdown, tablas, bloques de código o texto normativo.

**Verificación:** confirmada y ampliada. `kh13-editorial-core.mjs:49-56` es literalmente `s.replace(/\s+/g, ' ').trim()` y `sha256` sobre esa cadena; la firma `computeDigest(cuerpo)` no recibe ningún otro campo, así que **título, número, resumen, fuentes, autor, idioma y el propio artículo quedan fuera del sello**. Dos revisiones de artículos distintos con el mismo cuerpo producen el mismo digest. Dos hechos que el auditor no nombró y que cuentan aquí: `fuentes_json` se persiste crudo (`…/articulos/[clave]/revisiones.ts:76`), fuera del hash y fuera del saneado; y **nadie recalcula el digest al leer** — todas las lecturas son paso directo, incluida la pública (`[slug].ts:36`), que además expone ese hash al lector anónimo. El formato no lleva etiqueta de versión, por lo que cambiar la canonicalización invalidaría en silencio todo hash almacenado.

### VE-04 · P0 · Integridad de edición · Concurrencia
**El auditor:** leer, comprobar `lock_version`, construir y actualizar por otra petición a Strapi permite que dos solicitudes superen la comprobación antes de escribir y que una sobrescriba a la otra. Escenario derivado de la estructura del código, no reproducido en ejecución independiente. Solución: actualización condicional sobre la versión esperada dentro de PostgreSQL, en operación atómica o transacción que bloquee y revalide, cubriendo edición, aprobación, publicación, archivo y compensación.

**Verificación:** confirmada. `kh13-editorial-core.mjs:73-80` compara en memoria; el escrito es un `PUT` incondicional (`src/lib/strapi.ts:118-136` no admite predicado). Secuencia real en `transicion.ts`: lectura `:33` → comparación `:43` → construcción con `lock_version + 1` calculado en memoria `:62` → `strapiUpdate` `:72`. La edición sigue la misma forma (`revisiones/[id].ts:19/24/26` y `kh13-editorial-core.mjs:174`). La columna `lock_version` no la inspecciona ni `lifecycles.ts` ni el esquema: es entera, con default 0 y sin restricción alguna. El único punto verdaderamente atómico del dominio es `controllers/revision-articulo.ts:26-44` (`knex.transaction` + `SELECT … FOR UPDATE`), y paradójicamente **no** sube `lock_version`, así que una promoción puede cometerse entre la lectura y la escritura de otra petición y el perdedor deja su valor obsoleto encima. El aviso del auditor de que no fue reproducido se recoge como deuda del ciclo: la prueba de dos solicitudes simultáneas contra PostgreSQL real es criterio de cierre de la Task 4.

### VE-05 · P0 · Seguridad — sanitización
**El auditor:** el núcleo usa regex para quitar scripts, atributos de evento y ciertas URLs, y `ArticleView.astro` renderiza con `set:html`; eso no es sanitización robusta. Recomienda un sanitizador mantenido, basado en parser HTML, con lista explícita de etiquetas, atributos y protocolos, aplicado también después de convertir Markdown y cubriendo la vista previa privada, no solo el lector.

**Verificación:** confirmada. `sanitizeCuerpo` (`kh13-editorial-core.mjs:35-47`) son cuatro sustituciones de lista negra sobre `script`/`style`, `on*` y `href|src` con `javascript:`/`data:`. Quedan fuera `iframe`, `object`, `embed`, `form`, `meta refresh`, `base`, `srcdoc`, animaciones SVG con `href`, y las recomposiciones de un solo paso no idempotente (`<scr<script>ipt>`). El render lo confirma: `src/components/editorial/ArticleView.astro:20` es `<div set:html={cuerpo}></div>` con un comentario que da por hecho que «ya viene saneado». Matiz honesto: ese componente **no está conectado todavía** (no hay `src/pages/operacion/editorial/**`), así que el vector está armado pero sin superficie expuesta; el riesgo vivo es la lectura pública, que devuelve `revision.cuerpo` tal cual (`[slug].ts:35`). Las pruebas no ocultan esto: `tests/kh13-endpoints-http.test.mjs:1196-1202` lo documenta y `:501-508` explica que el store simulado aplica el mismo `sanitizeCuerpo` para que la aserción pruebe una propiedad del sistema y no un fixture escrito a mano. Lo que ninguna prueba demuestra hoy es qué ocurre con contenido que entró por un camino sin saneado.

### VE-06 · P1 · Trazabilidad — auditoría
**El auditor:** crear artículo no registra `creacion_articulo`; crear revisión persiste antes de auditar; transicionar hace actualización y auditoría como operaciones separadas con compensación posterior. Las pruebas de compensación son valiosas pero no garantizan atomicidad ante interrupción del proceso o respuesta de red incierta. Prefiere transacción local, porque artículos, revisiones y registros están en el mismo dominio Strapi/PostgreSQL.

**Verificación:** confirmada, con dos omisiones más. `articulos.ts:37` crea el artículo y no escribe ningún registro; `transicion.ts` muta en `:72` y audita en `:117`, dos llamadas HTTP distintas, con reversión de dos escrituras en `:79-94` y un `catch(() => {})` en la compensación (`:105`) que descarta en silencio el fallo del retiro. Añadido por este ciclo: las **ediciones de borrador no se auditan** (`revisiones/[id].ts` no invoca el registro y el enum no tiene `edicion_revision`), y la bitácora no es append-only de hecho — `registro-editorial` **no tiene `lifecycles`** y su router core expone update y delete.

### VE-07 · P1 · Modelo de datos — autoridad de la vigencia
**El auditor:** existen dos representaciones (`articulo-editorial.revision_vigente` y `revision-articulo.es_vigente`); el controlador actualiza la segunda y no mantiene la primera. Recomienda eliminar la redundancia y conservar `es_vigente` como fuente canónica, previa revisión de dependencias y de impacto de migración, ahora, antes del uso masivo por los centros.

**Verificación:** confirmada y acotada. La relación está declarada en `articulo-editorial/content-types/articulo-editorial/schema.json:36-40` y **ningún código del árbol la lee ni la escribe** (solo aparece en el schema y en una aserción de que la tabla intermedia existe, `scripts/verify-kh13-staging.mjs:154`). Es por tanto una segunda fuente de verdad **latente**, exactamente el estado que ya consignó RH-13-12 ([17-acta §53](17-acta-aceptacion-alcance-kh13-1.md), diferido en [16-registro §6](16-registro-firmas-kh13.md)). La duplicación activa y peligrosa está dentro de `es_vigente`: la proyección pública filtra `estado` **y** `es_vigente` (`[slug].ts:24`) y cualquier divergencia produce un 404 mudo.

### VE-08 · P1 · Operación editorial — importador
**El auditor:** si falla la consulta de existentes, continúa con colección vacía; si el corpus supera el límite de paginación de Strapi, compara solo una parte. No es una importación plenamente idempotente. En una importación efectiva, no poder leer el inventario debe bloquear; en dry-run basta advertir. Y debe probarse con los 158 contenidos previstos, no solo fixtures sintéticos.

**Verificación:** confirmada. `scripts/kh13-importar-editorial.mjs:36-48`: `pageSize: 1000` con el `maxLimit` real de Strapi en 200 (`strapi/config/api.ts`), aviso cuando `total > existentes.length`, y `.catch(() => ({ data: [] }))` con aviso en lugar de bloqueo. Los dos avisos están en el código, así que el comportamiento es conocido y documentado; sigue siendo inadmisible en una escritura real.

### VE-09 · P1 · Arquitectura de información — URLs
**El auditor:** `canonicalUrl` produce `/articulos/{familia}/{slug}` mientras ADR-011 previó `/ayuda/…`, `/confianza/…`, `/nosotros/…`. No hace falta construir ahora las páginas, pero antes de KH-13.2 conviene decidir la dirección canónica definitiva y conservar `/api/public/articulos/…` como contrato interno de lectura. Además, el lector filtra revisión publicada y vigente pero no comprueba que el documento-identidad siga activo.

**Verificación:** confirmada. `kh13-editorial-taxonomia.mjs:66-69` emite `/articulos/…` y esa ruta **no existe** en `src/pages` (0 coincidencias); el valor sale en el JSON público como `canonical` (`[slug].ts:37`) y en el `href` de `ArticleCard.astro:6`. El mapa de centros sí está definido en ADR-011 §169-172 (ayuda→`/ayuda`, CF/POL→`/confianza`, INS→`/nosotros`), y `glosario`/`novedad` no tienen destino asignado en ningún documento: se resuelven como provisional en la regla I del plan.

### VE-10 · P1 · Gobernanza — attest de aprobación especializada
**El auditor:** el diseño revisado establece que el rol único revisor debe registrar si contó con consulta o apoyo jurídico al aprobar; en APPROVE se registra el motivo y se calcula el digest, pero no hay tratamiento explícito del attest. No hace falta un sistema de firmas profesionales; sí un mecanismo estructurado y trazable de revisión, fuentes y limitaciones. Será indispensable antes de aprobar políticas en KH-13.4.

**Verificación:** confirmada. En `transicion.ts` la rama `APPROVE` construye `patch` con `estado`, `digest` y `lock_version`, y el registro lleva `observaciones` (motivo) más `metadata_json`; no existe campo de attest. El enum `registro-editorial/schema.json:55-63` tampoco distingue el tipo de revisión.

## 3. Hallazgos añadidos por el contraste de este ciclo

Se numeran aparte para no atribuir al auditor lo que no escribió, y se tratan con la misma severidad que su familia.

| ID | Hallazgo | Evidencia | VA en |
|---|---|---|---|
| XC-01 | El allowlist de claves mutables incluye `estado`. **Rectificado por medición**: la elusión en dos peticiones no reproduce contra Strapi real (400 en ambos intentos, ver VE-02); queda como permiso innecesario que hay que retirar, no como brecha | `lifecycles.ts:12-19`; `revertir()` (`transicion.ts:79-94`) depende de ese permiso | Task 2 |
| XC-02 | `fuentes_json` entra crudo: ni saneado ni hasheado, siendo el campo del que depende la trazabilidad | `…/revisiones.ts:76` | Tasks 3 y 6 |
| XC-03 | La bitácora editorial es mutable por REST: sin `lifecycles` y con CRUD de core expuesto | `strapi/src/api/registro-editorial/**`; `schema.json:8` afirma «append-only» | Task 5 |
| XC-04 | La creación de artículo y la edición de borrador no dejan rastro | `articulos.ts:37`; `revisiones/[id].ts` | Task 5 |
| XC-05 | La URL canónica del contrato público apunta a una ruta inexistente | `kh13-editorial-taxonomia.mjs:66-69` frente a `src/pages` | Task 9 |

## 4. Las decisiones de los agentes, según el auditor

Conservadas sin cambio, con los ajustes de este ciclo donde corresponde: dos colecciones editoriales (adecuada); reutilizar `registro-editorial` (adecuada, garantías pendientes → Task 5); rol único de revisor (adecuado para la operación actual → Task 10); flag público apagado por defecto (correcto); migraciones aditivas (correcta estrategia); índices PostgreSQL (correctos y necesarios); diferir pruebas de navegador (aceptable en núcleo aislado, repetir antes de publicar); diferir el dictamen jurídico (correcto para desarrollo, no para lanzamiento); mantener Wompi Sandbox (aceptado, control explícito antes del lanzamiento); concentración de roles en Dirección (viable con las limitaciones documentadas); rollback por flag o commit (adecuado para desactivar el lector, **no** revierte datos ni esquema).

## 5. Dictamen transcrito

Maturidad: alineación con ADR-011 **alta**; modelo de persistencia **adecuado**; gobernanza documental **alta**; pruebas unitarias y HTTP **favorables**; validación PostgreSQL **favorable según actas**; compatibilidad con el inventario editorial **requiere ajuste**; inmutabilidad histórica **incompleta**; concurrencia de edición **requiere ajuste**; sanitización de contenido **requiere endurecimiento**; publicación pública **no autorizada**. Dictamen de desarrollo: **GO condicionado**.

> «No veo razones para reconstruir KH-13.1. El núcleo editorial está bien encaminado y puede servir como fundamento de los siguientes bloques. Sin embargo, no declararía todavía cerrado incondicionalmente KH-13.1. Los hallazgos VE-01, VE-02, VE-04 y VE-05 afectan capacidades fundamentales que heredarán todas las interfaces posteriores.»

## 6. Consecuencia operativa

Los cuatro P0 se cierran con evidencia verificable (no con argumento) antes de KH-13.2; los P1 se corrigen o se difieren justificados, siempre antes del bloque que dependa de ellos. La ejecución está en [22-correcciones](22-correcciones-kh13-1-r1.md) y su revalidación en [23-acta](23-acta-revalidacion-kh13-1.md). Nada de este ciclo toca producción ni abre el flag público.
