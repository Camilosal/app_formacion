# REGISTRO-FIRMAS-13 · KH-13 — Instrumento de firma de los actos pendientes

- **Fecha de apertura:** 2026-12-07 · **Base:** `c5926c9` (main)
- **Propósito:** dejar listos, en un solo lugar y con la misma forma del [15-acta](15-acta-designacion-titulares-kh13.md), **todos** los actos que requieren firma para llegar al GO de producción y para los gates de lanzamiento. Nada de lo de abajo está firmado salvo que la casilla tenga nombre y fecha.
- **Autoridad para firmar:** el titular de gate designado en el §2 del acta (DIR), o el rol que se indica cuando la competencia es otra. Los agentes y herramientas **no** firman ([README §3](README.md)).

## 1. Protocolo de firma

1. Firmar en la casilla, con nombre y fecha ISO. Si el acto cambia de alcance, se firma acta nueva; no se edita la firma anterior.
2. Cada firma exige su **evidencia previa**: si la columna de evidencia está vacía o dice *pendiente*, firmar sería declarar algo no observado.
3. Después de firmar, el ciclo abre una fila en [GATE-KH-13-EVIDENCIAS.md](GATE-KH-13-EVIDENCIAS.md) que cita el commit del acto y reproduce los límites. La firma sin fila de evidencia no aparece en el registro.
4. El registro de evidencias **no contiene secretos, datos personales ni transacciones** ([`:3`](GATE-KH-13-EVIDENCIAS.md)), así que el nombre de quien firma vive aquí y en el acta, nunca en la fila `E-13E-NN`.
5. **Diferir también se firma**: una fila en *diferido con motivo y responsable* es un acto válido; el silencio no lo es.

## 2. Condiciones de entrada del gate (KH-13.1)

| # | Acto | Evidencia requerida | Firmante | Estado |
|---|---|---|---|---|
| C-1 | Aceptar el **alcance inicial** de KH-13.1 y qué DA-02…08 le aplican | [17-acta §1–§6](17-acta-aceptacion-alcance-kh13-1.md) con qué incluye/excluye, dominios, contrato, riesgos y diferimientos | DIR (+TEC/JUR) | **Firmado 2026-12-07** |
| C-2 | Designar **titulares y suplentes** de todos los roles | [15-acta §2/§8](15-acta-designacion-titulares-kh13.md) | DIR | **Firmado 2026-12-07** |
| C-3 | Aprobar el **diseño técnico mínimo** (doc 09): autonomía de dominios, entradas, ACL, versiones, PQR, compatibilidad de autoridades | [17-acta §7](17-acta-aceptacion-alcance-kh13-1.md), sobre el blob `1782ac2…` del [09](09-diseno-tecnico-minimo.md) | DIR (+TEC) | **Firmado 2026-12-07**; contrapartida TEC vacía |
| C-4 | Aceptar el **laboratorio y la línea base** con su defecto diferido (navegador, bilaterales) | E-13E-13, E-13E-16, E-13E-19 | DIR/QA/TEC | Diferido aceptado |
| C-5 | Aceptar la **procedencia imagen↔commit** con el límite (i) | E-13E-18, E-13E-19 | DIR/TEC | Acreditada con límite |
| C-6 | Decidir el **riesgo de checkout Wompi Sandbox** | decisión A, `wompi.ts:71-77` y `:93-95` leídos en producción | DIR | **Firmado 2026-12-07** (E-13E-24) |
| C-7 | Decidir **respaldo, restauración y rollback** del núcleo aditivo | decisión A; runbook §5 | DIR/TEC | **Firmado 2026-12-07** (E-13E-24) |
| C-8 | Decidir **controles normativos por fase** y el diferimiento MCN/DN | decisión A; 64 controles sin dictamen ([08](08-reconciliacion-controles-normativos.md)) | DIR (+JUR/DAT/FIN/PED) | **Firmado 2026-12-07** (E-13E-24) |

### 2.1 Casillas de firma de las condiciones abiertas

| Acto | Nombre | Firma | Fecha |
|---|---|---|---|
| C-1 Alcance inicial de KH-13.1 | Camilo Saldarriaga | firmado en [17-acta §9](17-acta-aceptacion-alcance-kh13-1.md) | 2026-12-07 |
| C-3 Diseño técnico mínimo (doc 09) | Camilo Saldarriaga | firmado en [17-acta §9](17-acta-aceptacion-alcance-kh13-1.md), blob `1782ac2…` | 2026-12-07 |

## 3. Gates de lanzamiento

Firmar un gate autoriza **ese** acto y ninguno siguiente.

| Gate | Qué se autoriza al firmar | Evidencia mínima | Firmante | Estado |
|---|---|---|---|---|
| GN-0 | Que operador, vendedores, clasificación de oferta, tratamientos y responsables están identificados | DN-01/02/03/06 firmadas por responsable habilitado; inventarios | DIR (+JUR/DAT) | Sin firmar — **bloquea con competencia externa** |
| GN-1 | ADR-011 aplicable, diseño físico, permisos, políticas y plan de pruebas/rollback | actas, matrices, plan staging y rollback | DIR/TEC/JUR | **Firmada con límite 2026-12-07** ([18-acta](18-acta-go-produccion-kh13-1.md) casilla 1) |
| GN-2 | Controles técnicos y operativos aplicables verificados | resultados T/NC/TEC13, regresión KH-11/12, puerta en verde | DIR/QA/TEC | **Firmada con límite 2026-12-07** ([18-acta](18-acta-go-produccion-kh13-1.md) casilla 2); 64 controles MCN/DN sin dictamen |
| GN-3 | **Publicar el lector informativo** (abrir `KH13_EDITORIAL_PUBLIC_ENABLED`) | veracidad, privacidad, accesibilidad, contacto; prueba de flag | DIR/ED/JUR | **Firmada con límite 2026-12-07** ([20-acta](20-acta-gn3-kh13-4.md)); infraestructura aprobada, contenido de políticas pendiente de aprobación jurídica. DN-12 y DN-13 con cierre por acotación ([22-acta](22-acta-cierre-dn-03-06-a-14.md)) |
| GN-4 | **Comercializar**: oferta, aceptación, pasarela real, PQR, factura, devoluciones | DN-01/02/04/05/08 firmadas; `WOMPI_ONLINE_ENABLED` decidido con respaldo previo | DIR/COM/FIN/JUR | **Firmada con límite 2026-12-07** ([21-acta](21-acta-gn4-kh13-5.md)); infraestructura contractual aprobada, habilitación de cobro sigue pendiente de DN-08 y profesional externo |
| GN-5 | Nuevas rutas, actores, tratamientos o integraciones | clasificación y contratos por alcance | DIR/DAT/PED | No aplica aún |

## 4. Decisiones normativas (DN) — una casilla por decisión

El acta de designación deja constancia de que **la competencia de JUR/DAT/FIN es nominal** ([15-acta §5](15-acta-designacion-titulares-kh13.md)): las DN marcadas *externa* no se cierran con la firma de una sola persona; requieren revisión de profesional habilitado, que se firma en la segunda columna.

DN-01, DN-02, DN-04 y DN-05 se firmaron el 2026-12-07 en la forma que esa advertencia permite —**cierre por acotación**, no dictamen— en [19-acta §2](19-acta-cierre-da05-y-dn-01-02-04-05.md): la firma fija la regla de operación, el bloqueo técnico y el trabajo pendiente, y deja la columna *Requiere externo* en **sí**. Ninguna de esas cuatro DN se cierra con esta firma en el sentido de "ya hay dictamen".

DN-03, DN-06 a DN-14 se firmaron el 2026-12-08 en la misma forma —**cierre por acotación** donde hay competencia externa o parcial, **cierre directo** donde no la hay (DN-12, DN-14)— en [22-acta](22-acta-cierre-dn-03-06-a-14.md). Con esto, las 14 DN tienen cierre por acotación o directo; los dictámenes externos siguen pendientes donde la columna lo dice.

| DN | Materia | Gate | Roll firmante | Requiere externo | Nombre | Fecha |
|---|---|---|---|---|---|---|
| DN-01 | Identidad jurídica de operador y vendedores por SKU; contratos de intermediación | GN-0 | DIR/JUR | **sí** | Camilo Saldarriaga — cierre por acotación, [19-acta §2](19-acta-cierre-da05-y-dn-01-02-04-05.md) | 2026-12-07 |
| DN-02 | Régimen tributario, factura, IVA, retenciones, ICA, flujo de fondos | GN-0/4 | FIN/JUR | **sí** | Camilo Saldarriaga — cierre por acotación, [19-acta §2](19-acta-cierre-da05-y-dn-01-02-04-05.md) | 2026-12-07 |
| DN-03 | Clasificación educativa de cursos y rutas, intensidad, constancias | GN-0/5 | PED/JUR | parcial | Camilo Saldarriaga — cierre por acotación, [22-acta §3](22-acta-cierre-dn-03-06-a-14.md) | 2026-12-08 |
| DN-04 | Retracto por modalidad/paquete y consentimiento de inicio | GN-1/4 | JUR/COM | **sí** | Camilo Saldarriaga — cierre por acotación, [19-acta §2](19-acta-cierre-da05-y-dn-01-02-04-05.md) | 2026-12-07 |
| DN-05 | Reversión y devolución total/parcial, calendario, conciliación | GN-2/4 | FIN/JUR | **sí** | Camilo Saldarriaga — cierre por acotación, [19-acta §2](19-acta-cierre-da05-y-dn-01-02-04-05.md) | 2026-12-07 |
| DN-06 | Inventario de datos, responsables/encargados, países, RNBD | GN-0/2 | DAT/JUR/FIN | **sí** | Camilo Saldarriaga — cierre por acotación, [22-acta §4](22-acta-cierre-dn-03-06-a-14.md) | 2026-12-08 |
| DN-07 | Edad mínima, menores y datos sensibles | GN-2 | DAT/JUR/PED | **sí** | Camilo Saldarriaga — cierre por acotación, [22-acta §5](22-acta-cierre-dn-03-06-a-14.md) | 2026-12-08 |
| DN-08 | Retención por clase documental, legal hold | GN-2 | DAT/FIN/JUR | **sí** | Camilo Saldarriaga — cierre por acotación, [22-acta §6](22-acta-cierre-dn-03-06-a-14.md) | 2026-12-08 |
| DN-09 | Roles de especialista y profesiones, seguridad en campo | oferta afectada | PED/JUR/COM | **sí** | Camilo Saldarriaga — cierre por acotación, [22-acta §7](22-acta-cierre-dn-03-06-a-14.md) | 2026-12-08 |
| DN-10 | Derechos de autor y licencias de productores | publicación afectada | ED/JUR | **sí** | Camilo Saldarriaga — cierre por acotación, [22-acta §8](22-acta-cierre-dn-03-06-a-14.md) | 2026-12-08 |
| DN-11 | Alcance de IA, proveedores, cookies, notificaciones comerciales | función afectada | DAT/TEC/JUR | parcial | Camilo Saldarriaga — cierre por acotación, [22-acta §9](22-acta-cierre-dn-03-06-a-14.md) | 2026-12-08 |
| DN-12 | Canales de PQR, SLA, responsables, contingencia | GN-3/4 | SOP/DIR | no | Camilo Saldarriaga — cierre directo, [22-acta §1](22-acta-cierre-dn-03-06-a-14.md) | 2026-12-08 |
| DN-13 | Accesibilidad aplicable y objetivo WCAG | GN-3/4 | ED/TEC/JUR | parcial | Camilo Saldarriaga — cierre por acotación, [22-acta §10](22-acta-cierre-dn-03-06-a-14.md) | 2026-12-08 |
| DN-14 | Integración Conecta y rutas | GN-5 | DIR/DAT/PED | no | Camilo Saldarriaga — cierre directo, [22-acta §2](22-acta-cierre-dn-03-06-a-14.md) | 2026-12-08 |

## 5. Actos operacionales de producción

Cada uno es irreversible en sus efectos y **no** se desprende de ninguna firma anterior.

| Acto | Precondición | Nombre | Firma | Fecha |
|---|---|---|---|---|
| Desplegar KH-13.1 en producción (sync aditivo) | pre-vuelo medido (E-13E-26); `pg_dump -Fc` previo **verificado**; rollback del §C-7 vigente | Camilo Saldarriaga | autorizado **con precondición de respaldo**, [18-acta](18-acta-go-produccion-kh13-1.md) casilla 3 | 2026-12-07 |
| Aceptar el resultado del sync (4 tablas + 3 índices en `pg_indexes`) | re-medición post-arranque por lectura de la base, no por log — **hecha**: 154→158 tablas, 0 perdidas, 654→674 índices, huella `f734ec42…`, 0 filas | Camilo Saldarriaga | aceptado con la medición del §5.1 en la mano | 2026-12-07 |
| Abrir el lector público (GN-3) | gate GN-3 firmado | ________ | ________ | ________ |
| Reconstruir y desplegar `formacion_app` con `KH13_EDITORIAL_PUBLIC_ENABLED=false` (desplegar el lector, no publicarlo) | imagen con la ruta registrada, flag declarado en `docker-compose.yml:1919`, tag de reversión `rollback-24123d2c93f3` | Camilo Saldarriaga | **ejecutado y medido** — E-13E-33 (§5.2) | 2026-12-07 |
| Fijar `WOMPI_ONLINE_ENABLED=false` en Reservas (apagar, no encender) | orden expresa de Dirección, ensayo sandbox previo (E-13E-29) y línea 399 del `.env` registrada como única reversión | Camilo Saldarriaga | **ejecutado y medido** — E-13E-30 | 2026-12-07 |
| Habilitar cobro real (`true` con credencial `prod`) = GN-4 | gate GN-4 firmado + respaldo previo + endpoint de notificaciones del ambiente productivo registrado | ________ | ________ | ________ |
| Ejecutar rollback | motivo registrado; ninguna colección ajena tocada | ________ | ________ | ________ |

### 5.1 Constancia de ejecución del despliegue (2026-12-07, UTC)

| Paso | Valor medido |
|---|---|
| Respaldo | `…/backups/kh13-deploy-20261207T205130Z` (0700), `formacion.dump` 999.214 B, SHA-256 `288d2576…`, `pg_restore --list` exit 0, 154 tablas y 413+241=654 objetos de índice |
| Imagen | `negocio-formacion_strapi` creada 21:04:38Z, `BUILD_EXIT=0`; `diff` de `strapi/ src/ tests/ scripts/` contra `origin/main` **vacío** → código idéntico a `c5926c9` |
| Recreado | 21:09:07Z → arrancado 21:09:30Z → `Strapi started successfully` 21:09:51Z (ventana ≈44 s sin API) |
| Sync | huella `5c1d8f45…` → `f734ec42…` (21:09:41Z); 154→158 tablas, **0 perdidas**; 654→674 índices, **0 perdidos**; 0 candidatas a soltar en la huella (155 elementos + 3 internas = 158) |
| Invariante | `uq_revisiones_articulo_unica_vigente … WHERE es_vigente = true AND articulo_document_id IS NOT NULL` presente |
| Contenido | 0 filas en las 4 tablas nuevas: no se sembró ni publicó nada |
| Exposición | flag declarado en 0 contenedores; `dist/` del web sin rutas públicas (0); `api/articulos-editoriales` y `api/revisiones-articulo` → **403** sin credencial; portada KH-11/12 → 200 |

### 5.2 Constancia de la reconstrucción de `formacion_app` (2026-12-07, UTC)

| Paso | Valor medido |
|---|---|
| Origen del build | worktree detachado en `c5926c9` (`origin/main`) → `docker build --build-arg GIT_SHA=c5926c9`. **No** se construyó desde `HEAD` (`e509024`): trae dos commits de `src/` de KH-14.2 sin pushear (`5c080e3`, `fcf2b55`), y el segundo depende de `scripts/kh1406-unicidad-proyecto-ruta.sql`, que no se ha aplicado a la base de producción. Es código de otro ciclo y no se despliega con esta firma |
| Reversión | tag `negocio-formacion_app:rollback-24123d2c93f3` apuntando a la imagen previa (creada 2026-12-06 22:00) |
| Declaración del flag | `docker-compose.yml:1919` en el bloque `formacion_app`: `KH13_EDITORIAL_PUBLIC_ENABLED=${KH13_EDITORIAL_PUBLIC_ENABLED:-false}` — única ocurrencia en el archivo, `docker compose config` válido, **sin commitear** (el repo `/home/ubuntu/negocio` es el de la pila completa y está sucio por otros ciclos); reversión = borrar esa línea |
| Recreado | `up -d --no-deps formacion_app` en **15 s**, imagen nueva `sha256:269c3262…`, `restarts=0`, `healthy` |
| Contenido | ruta `api/public/articulos/[familia]/[slug]` registrada en el manifiesto y clave del flag presente en 3 chunks. Corrección a E-13E-28: `dist/server/pages/api/public` **no existe en ninguna build** de este Astro (las rutas viven en `dist/server/chunks`), así que aquel "0 rutas" no discriminaba nada; el discriminador real es el grep de la clave y el manifiesto |
| Comportamiento | flag efectivo `false`; `/api/health` → `{"ok":true,…,"gitSha":"c5926c9"}`; lector → **404** con cuerpo JSON `{"ok":false,"error":"no_encontrado"}` y `Cache-Control: no-store` (JSON + no-store prueba que la ruta existe y niega **por flag**, no por ausencia); `/` 200, `/explorar` 200, `/mis-cursos` 302, `/operacion` 302, `/api/operacion/diagnostico` 401; Studio `GET /api/operacion/editorial/articulos` 401 y `POST …/revisiones/1/transicion` 401; **0 errores** en el log del contenedor |
| Límite | sin tráfico real durante el recreado; no se recorrió el flujo KH-11/12 en navegador; `APP_GIT_SHA` era `unknown` antes de este despliegue, así que la procedencia de las imágenes previas no es demostrable con este mecanismo |

## 6. Aceptaciones técnicas diferidas

| Riesgo | Estado hoy | Caduca en | Nombre | Fecha |
|---|---|---|---|---|
| RH-13-11 (`err?.message` en ramas 500) | aceptado diferido | KH-13.7.02 | Camilo Saldarriaga (bloque, §6.1) | 2026-12-07 |
| RH-13-12 (relación `revision_vigente` sin mantenimiento) | aceptado diferido | KH-13.8 o lector que la pueble | Camilo Saldarriaga (bloque, §6.1) | 2026-12-07 |
| RH-13-13 (puerta fail-fast: un rojo reporta una causa) | aceptado diferido | próximo endurecimiento de la puerta | Camilo Saldarriaga (bloque, §6.1) | 2026-12-07 |
| RH-13-14 (rama 409 no ejecutada en trayectoria real) | aceptado diferido | suite de concurrencia | Camilo Saldarriaga (bloque, §6.1) | 2026-12-07 |
| 5 pruebas de navegador canceladas (`ProcessSingleton`) | defecto ambiental aceptado | KH-13.7.02 / KH-13.8.02 | Camilo Saldarriaga (bloque, §6.1) | 2026-12-07 |
| Escenarios Strapi/PostgreSQL bilaterales | bloqueados/omitidos | GN-2 → queda en KH-13.7.02/13.8 por la casilla 1 del 18-acta | Camilo Saldarriaga (bloque, §6.1) | 2026-12-07 |

### 6.1 Firma en bloque de los diferidos

Las seis filas se firman juntas y una sola vez: son el mismo acto de voluntad (Dirección acepta el riesgo con motivo, dueño y caducidad), ya consignado en [15-acta §6](15-acta-designacion-titulares-kh13.md) y reafirmado en la casilla 1 de la [18-acta](18-acta-go-produccion-kh13-1.md). Firmarlas fila por fila sería burocracia sin información nueva. Lo que **no** cubre esta firma: cerrarlas. Cada fila conserva su caducidad en la columna correspondiente, y dos de ellas (navegador y bilaterales) vuelven a ser bloqueantes en KH-13.7.02 y KH-13.8.

## 7. Orden crítico — estado al 2026-12-08

1. C-1 y C-3 → **hecho** ([17-acta](17-acta-aceptacion-alcance-kh13-1.md)).
2. GN-1 → **hecho con límite** ([18-acta](18-acta-go-produccion-kh13-1.md) casilla 1).
3. Pre-vuelo medido → **hecho** (E-13E-26). Despliegue aditivo con flag off → **autorizado con precondición de respaldo** (§5, casilla 3 del 18-acta); pendiente de ejecutar, no de firmar.
4. GN-2 → **hecho con límite** (casilla 2); el dictamen de los 64 controles queda en GN-3/GN-4.
5. GN-3 → **hecho con límite** ([22-acta](20-acta-gn3-kh13-4.md)); infraestructura de políticas aprobada, contenido pendiente de aprobación jurídica. DN-12 y DN-13 con cierre por acotación ([22-acta](22-acta-cierre-dn-03-06-a-14.md)).
6. GN-4 → **hecho con límite** ([21-acta](21-acta-gn4-kh13-5.md)); infraestructura contractual aprobada, cobro sigue pendiente. DN-08 con cierre por acotación ([22-acta](22-acta-cierre-dn-03-06-a-14.md)). Tres pendientes técnicos de DN-05.
7. GN-0 → **pendiente**, DN-03 y DN-06 con cierre por acotación ([22-acta](22-acta-cierre-dn-03-06-a-14.md)); dictamen externo sigue siendo necesario.
8. Las 14 DN tienen cierre por acotación o directo. Los dictámenes externos siguen pendientes donde la columna *Requiere externo* lo dice.
