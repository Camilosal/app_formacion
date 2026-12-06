# KH-12 — Plan Maestro, Fases, Bloques, Épicas, Validaciones y Procesos

## 0. Control documental

| Campo | Valor |
|---|---|
| Identificador | `KH-12` |
| Versión | `0.1.0` |
| Fecha | `2026-12-06` |
| Estado | Propuesto para aprobación (sin ejecución de código ni migraciones) |
| ADR rector | [ADR-010 v0.4.0](../kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md) |
| Línea base previa | `app_formacion` (`6b19c94`), `app_reservas` (`3f3feda`), contrato `kh11.route-extension.v1` |
| Caso ancla piloto | **"Implementar mi meliponario"** |

---

## 1. Estructura de Fases de `KH-12`

`KH-12` materializa la **Fase estratégica 2** de Iwagé Conocimiento en **tres subfases incrementales y bloqueantes entre sí**, con puertas formales de entrada y salida:

```mermaid
flowchart LR
    GateIn2A["Gate Entrada KH-12A<br/>(Aprobación ADR-010 + Matriz + Decisiones higiene)"] --> F2A1["KH-12.1<br/>Clasificación y Saneamiento Bilateral"]
    F2A1 --> F2A2["KH-12.2<br/>Esquemas Strapi Ruta/Etapa/Nodo"]
    F2A2 --> F2A3["KH-12.3<br/>Motor Puro, Progreso y APIs"]
    F2A3 --> F2A4["KH-12.4<br/>UI Pública, Mi Aprendizaje y Logros"]
    F2A3 --> F2A5["KH-12.5<br/>Studio Constructor y Piloto Meliponario"]
    F2A4 --> GateOut2A["Gate KH-12A<br/>(MVP Modular + Piloto Validado)"]
    F2A5 --> GateOut2A

    GateOut2A --> GateIn2B["Gate Entrada KH-12B<br/>(Reglas comerciales de paquete e incremental)"]
    GateIn2B --> F2B["KH-12.6 (Fase 2B)<br/>Paquete Comercial y Checkout Incremental"]
    F2B --> GateOut2B["Gate KH-12B"]

    GateOut2B --> GateIn2C["Gate Entrada KH-12C<br/>(Acuerdo API/Webhook con tiendas)"]
    GateIn2C --> F2C["KH-12.7 (Fase 2C)<br/>Integración Activa Tiendas y Reservas"]
    F2C --> GateOut2C["Gate KH-12C"]
```

| Subfase | Objetivo central | Épicas incluidas | Criterio de cierre |
|---|---|---|---|
| **Fase 2A — Saneamiento, clasificación y MVP Ruta Agregadora modular** | Separar rutas de recursos individuales, sanear e implantar `clasificacion_ecosistema` en `app_reservas`, desplegar `ruta-conocimiento`/`etapa-ruta`/`nodo-ruta`, habilitar Studio + `/rutas/[slug]` + `/mi-aprendizaje` + proyectos/Clínica agregados y publicar el piloto *"Implementar mi meliponario"*. | `KH-12.1`, `KH-12.2`, `KH-12.3`, `KH-12.4`, `KH-12.5` | **Gate KH-12A:** `100 %` de recursos de Reservas clasificados (`0` nulos), `0` registros `programa_ruta`/`kit_tecnico` remanentes, batería de pruebas + E2E Playwright en verde y piloto publicado. |
| **Fase 2B — Paquete comercial y checkout incremental** | Permitir adquirir en una sola operación los nodos digitales y acompañamientos de una ruta desde `oferta-comercial` + `app_reservas` aplicando `evaluatePriorRightsRecognition` para descontar o excluir lo que el usuario ya posee. | `KH-12.6` | **Gate KH-12B:** snapshot congelado validado, generación múltiple atómica de `concesion-acceso` + `derecho-acompanamiento` sin doble cobro, pruebas Wompi Sandbox + conciliación financiera en verde. |
| **Fase 2C — Integración activa con tiendas y reservas externas** | Mostrar disponibilidad/precio referencial cacheado en nodos `2a`/`2b` y actualizar automáticamente el estado del nodo cuando el usuario compre un bien físico o reserve una experiencia/estadía con trazabilidad de ruta. | `KH-12.7` | **Gate KH-12C:** webhooks firmados idempotentes probados, degradación segura ante caída de tienda externa y cero acoplamiento de inventario/envíos en `app_formacion`. |

---

## 2. Bloques, Épicas e Historias Atómicas

### 2.1. Épica `KH-12.1` — Clasificación continua y saneamiento bilateral (`Fase 2A`, Bloque 1 y 2)

**Sistemas:** `app_reservas` y `app_formacion`.  
**Dependencias:** `GATE-ENTRADA-KH12` + respaldo fresco `pg_dump -Fc` de ambas bases.

| ID | Historia / Entregable | Criterio de aceptación |
|---|---|---|
| **KH-12.1.1** | Atributo `clasificacion_ecosistema` en `recurso-reservable` + módulo puro `kh12-ecosistema-classifier.mjs` + `lifecycles.ts` en Strapi de `app_reservas`. | Ningún `CREATE` o `UPDATE` en `recurso-reservable` pasa sin `clasificacion_ecosistema` válida (`asociado_formacion`, `bien_fisico_tienda`, `servicio_fisico_tienda`, `servicio_tecnico_pendiente_formacion`) y coherente con su vínculo a Formación. |
| **KH-12.1.2** | Captura obligatoria y sugerida en todos los puntos de entrada: `reservas-sync.ts` (`app_formacion`), `admin/recursos/sync.ts`, `portal-recursos.ts`, `admin/recursos/index.ts`, `[id].ts` y formularios UI de `app_reservas`. | Sincronizaciones desde Formación fijan `asociado_formacion`; altas desde admin/aliados exigen selección explícita; consultas filtradas exponen solo `2a` y `2b` activos/publicados para Rutas. |
| **KH-12.1.3** | Script `scripts/kh12-sanear-y-clasificar-reservas.mjs` (`--dry-run` / `--apply`): higiene (`D-KH12-09`) + backfill de los `223` registros existentes (`KH-12.01`). | Pausados `22` prueba/smoke + `1` demo + `16` descargables duplicados de `frm-*` + `14` duplicados `espacios-<slug>` (verificado `0` reservas reales afectadas), normalizados `7` legados y **`COUNT(*) WHERE clasificacion_ecosistema IS NULL == 0`**. |
| **KH-12.1.4** | Script `scripts/kh12-reclasificar-enums-formacion.mjs` + limpieza y retiro de `programa_ruta` y `kit_tecnico` en `app_formacion`. | Los `6` `document_id` (`12` filas) migrados a `curso`/`formato`/`guia` conservando `slug`, `documentId`, `programa_aprendizaje`, matrículas y concesiones; verificación `COUNT(*) = 0` previa a retirar ambos valores de `schema.json` y UI. |

---

### 2.2. Épica `KH-12.2` — Modelo normalizado de Rutas en Strapi (`Fase 2A`, Bloque 3)

**Sistema:** `app_formacion`.  
**Dependencias:** `KH-12.1.4` (o en paralelo antes de exponer rutas públicas).

| ID | Historia / Entregable | Criterio de aceptación |
|---|---|---|
| **KH-12.2.1** | Crear content-type `ruta-conocimiento` (`draftAndPublish: true`) con identidad de objetivo, taxonomía, `estado_editorial`, `madurez_tecnica`, `marca` y relación `1:N` a `etapa-ruta`. | Migración aditiva limpia en PostgreSQL sin alterar tablas existentes. |
| **KH-12.2.2** | Crear content-types `etapa-ruta` (`1:N` -> `nodo-ruta`) y `nodo-ruta` con los `6` `tipo_nodo` (`recurso_interno`, `acompanamiento`, `bien_fisico_tienda`, `servicio_fisico_tienda`, `hito_aplicacion`, `cierre_logro`) y referencias a `recurso-conocimiento` o `app_reservas`. | Soporte CRUD completo en Strapi + actualización de tipos generados (`contentTypes.d.ts`). |
| **KH-12.2.3** | Extender `proyecto-usuario` y `contribucion-comunidad` con relación opcional `manyToOne` hacia `ruta-conocimiento`. | Proyectos e inquietudes comunitarias pueden ligarse a la ruta manteniendo compatibilidad `100 %` con registros previos sin ruta. |

---

### 2.3. Épica `KH-12.3` — Motor puro, progreso derivado y capa BFF/APIs (`Fase 2A`, Bloque 4)

**Sistema:** `app_formacion`.  
**Dependencias:** `KH-12.2`.

| ID | Historia / Entregable | Criterio de aceptación |
|---|---|---|
| **KH-12.3.1** | Implementar `src/lib/kh12-routes-core.mjs` (`.d.mts`): validación estructural, regla de no anidamiento en v1, bloqueo de ítems `2c`, cálculo de readiness, proyección a `relacion-recurso`. | Suite unitaria verde cubriendo todos los invariantes (`D-KH12-01`..`D-KH12-08`). |
| **KH-12.3.2** | Implementar hidratación de estado personal y progreso derivado en `kh12-routes-core.mjs` integrando `evaluatePriorRightsRecognition` + `PED-01` + `siguientesAcciones` (máx. `3`). | Pagar o consumir sesiones nunca marca hitos ni desbloquea `cierre_logro`; lo ya adquirido por el usuario aparece reconocido. |
| **KH-12.3.3** | Loader SSR (`src/lib/kh12-routes-loader.ts`) + cliente cacheado seguro hacia `app_reservas` para hidratar nodos `2a`/`2b` + agregador de Proyectos y Clínica de Campo. | Si `app_reservas` falla o expira tiempo, la ficha degrada de forma segura sin romper el SSR (`200 OK` con aviso controlado). |
| **KH-12.3.4** | Endpoints protegidos de estudiante (`GET/POST /api/mi-aprendizaje/rutas`: `iniciar_ruta`, `actualizar_nodo_externo`, `publicar_logro_ruta`) y de Studio (`/api/operacion/rutas`, `/api/operacion/rutas/[slug]`, `/api/operacion/rutas/ecosistema-reservas`). | Validación estricta de sesión (`formacion_session` / `formacion_op_session`), titularidad `subject_key`, idempotencia al iniciar ruta y `422` ante fallos de readiness. |

---

### 2.4. Épica `KH-12.4` — Experiencia pública, `/mi-aprendizaje` y logros (`Fase 2A`, Bloque 5)

**Sistema:** `app_formacion`.  
**Dependencias:** `KH-12.3`.

| ID | Historia / Entregable | Criterio de aceptación |
|---|---|---|
| **KH-12.4.1** | Catálogo `/rutas` y ficha `/rutas/[slug]` con cabecera de objetivo, resumen cuantitativo de composición, barra lateral *"Ya disponible vs Pendiente"* y 3 pestañas (*Mapa de la ruta*, *Proyectos y logros*, *Clínica y dudas*). | Responsive móvil, tabs reales accesibles, enlaces salientes a tienda `2a`/`2b` con trazabilidad `utm_source=formacion&ruta_slug=...`. |
| **KH-12.4.2** | Integración en `/explorar`: bloque o filtro dedicado **"Rutas por objetivo"** separado de `tipo_recurso` atómicos. | Permite descubrir rutas sin mezclarlas con guías o cursos individuales. |
| **KH-12.4.3** | Tarjeta **"Mis rutas de implementación"** en `/mi-aprendizaje`, control de nodos externos `2a`/`2b` y flujo guiado consentido para publicar logro en `cierre_logro`. | Persistencia comprobada en Playwright tras recarga y cambio de sesión; publicación comunitaria siempre opt-in y revocable. |

---

### 2.5. Épica `KH-12.5` — Studio Constructor y Piloto "Implementar mi meliponario" (`Fase 2A`, Bloque 5 y 6)

**Sistema:** `app_formacion`.  
**Dependencias:** `KH-12.1`, `KH-12.3`.

| ID | Historia / Entregable | Criterio de aceptación |
|---|---|---|
| **KH-12.5.1** | Páginas `/operacion/rutas` y `/operacion/rutas/[slug]` en Studio: constructor visual por etapas/nodos, buscador de recursos internos (Grupo 1), buscador de tienda/servicios `app_reservas` (Grupos `2a`/`2b`, excluyendo `2c`), plantillas de hitos y semáforo de readiness. | Editor operativo sin edición JSON cruda; sincroniza vínculos auxiliares en `relacion-recurso` al guardar/publicar. |
| **KH-12.5.2** | Alta editorial y publicación de la ruta piloto **"Implementar mi meliponario"** en 5 etapas conectando curso, guía, taller, insumos `iwage_meliponas`, hitos de campo y cierre de logro. | Validada en recorrido E2E completo con dos identidades y sin regresiones en recursos individuales. |

---

### 2.6. Épica `KH-12.6` — Paquete comercial y checkout incremental (`Fase 2B`)

**Sistemas:** `app_formacion` y `app_reservas`.  
**Dependencias:** `Gate KH-12A` aprobado + `Gate Entrada KH-12B`.

| ID | Historia / Entregable | Criterio de aceptación |
|---|---|---|
| **KH-12.6.1** | Oferta compuesta sobre `ruta-conocimiento` (`oferta-comercial` + snapshot congelado multi-componente) que agrupa nodos `recurso_interno` y `acompanamiento` (excluyendo `2a`/`2b`). | Validación de importes y vigencia en servidor sin acoplar estructura pedagógica. |
| **KH-12.6.2** | Checkout incremental usando `evaluatePriorRightsRecognition`: detecta licencias y derechos previos del usuario y calcula/excluye lo ya adquirido en `app_formacion` y `app_reservas`. | Cero doble cobro sobre cursos, guías o sesiones ya vigentes en la cuenta del comprador. |
| **KH-12.6.3** | Emisión atómica idempotente de múltiples `concesion-acceso` y `derecho-acompanamiento` tras confirmación de pago en Wompi y reconciliación en `app_reservas`. | Recuperación idempotente ante reintentos de webhook y liquidación correcta por componente/aliado. |

---

### 2.7. Épica `KH-12.7` — Integración activa con tiendas y reservas del ecosistema (`Fase 2C`)

**Sistemas:** `app_reservas`, tiendas del ecosistema y `app_formacion`.  
**Dependencias:** `Gate KH-12B` aprobado + `Gate Entrada KH-12C`.

| ID | Historia / Entregable | Criterio de aceptación |
|---|---|---|
| **KH-12.7.1** | Consulta cacheada de precio referencial y disponibilidad operativa para nodos `bien_fisico_tienda` (`2a`) y `servicio_fisico_tienda` (`2b`) con fallback resiliente. | Latencia controlada y cero fallos de render si una tienda no responde. |
| **KH-12.7.2** | Webhook HMAC idempotente desde `app_reservas` hacia `app_formacion` cuando se completa una orden/reserva iniciada con `ruta_slug`, marcando automáticamente el nodo `2a`/`2b` como `adquirido` / `reservado` / `realizado`. | Correlación por `subject_key` y `nodoCodigo` sin mutar progreso de hitos pedagógicos (`PED-01`). |

---

## 3. Matriz de Validaciones y Compuertas (`Gates`)

| Compuerta / Validación | Cuándo se ejecuta | Qué verifica obligatoriamente |
|---|---|---|
| **`GATE-ENTRADA-KH12` (Fase 2A)** | Antes de tocar código o BD | Aprobación formal de `ADR-010 v0.4.0`, validación editorial de `KH-12.01`, decisiones puntuales de higiene (`hosp-estandar...`, consolidación descargables, pausa prueba/duplicados) y plan de respaldo fresco. |
| **Validación continua en `app_reservas` (`V-RES-ECO`)** | En cada alta, edición o sync de `recurso-reservable` | Presencia de `clasificacion_ecosistema`, coherencia con `metadata.formacion_recurso_id` / `url_publica` y rechazo de mezcla `2c` como tienda (`HTTP 422`). |
| **Validación editorial de Ruta (`V-RUT-READINESS`)** | Al guardar y antes de publicar en Studio | `>=1` etapa con `>=1` nodo, `0` rutas anidadas, `0` nodos `2c`, todos los nodos `obligatorio` apuntando a recursos publicados/activos, y `hito_template` / `cierre_logro` completos. |
| **Compuerta pedagógica (`PED-01` + Privacidad)** | En cálculo de progreso y cierre de logro | Consistencia entre consumo de sesiones/compra de insumos y evidencias reales (`hitoCompletadoPorConsumo === false`); consentimiento explícito del titular para publicar logros. |
| **`Gate KH-12A` (Salida Fase 2A)** | Al completar `KH-12.1`..`KH-12.5` | `0` nulos en `clasificacion_ecosistema`, `0` filas `programa_ruta`/`kit_tecnico`, unitarias + API reales + regresión `KH-01..KH-11` + Playwright E2E en verde y piloto *Meliponario* verificado. |
| **`Gate KH-12B` y `Gate KH-12C`** | Cierre de Fases `2B` y `2C` | Pruebas transaccionales con Wompi Sandbox, cero doble cobro incremental, conciliación de liquidaciones (`2B`) e idempotencia de webhooks de tiendas (`2C`). |

---

## 4. Procesos Operativos de `KH-12`

### `P-KH12-01` — Alta, clasificación y ciclo de vida de recursos en `app_reservas`

1. **Origen `app_formacion` (`reservas-sync.ts`):** al publicar/sincronizar una oferta o edición, Formación envía automáticamente `clasificacion_ecosistema: 'asociado_formacion'`. Reservas lo registra como **Grupo 1** y bloquea su cambio manual a `2a`/`2b`/`2c`.
2. **Origen Tienda / Admin / Aliado en `app_reservas`:** el formulario y la API exigen elegir entre `bien_fisico_tienda` (`2a`), `servicio_fisico_tienda` (`2b`) o `servicio_tecnico_pendiente_formacion` (`2c`), sugiriendo el valor por defecto según `origen` y `tipo`.
3. **Filtro hacia Rutas:** solo los registros con `activo = true`, `estado_publicacion = 'publicado'` y `clasificacion_ecosistema IN ('bien_fisico_tienda', 'servicio_fisico_tienda')` son seleccionables como nodos externos en `app_formacion`.

### `P-KH12-02` — Proceso editorial para crear, validar y publicar una Ruta

1. **Definición de objetivo:** en `/operacion/rutas`, el editor define `titulo`, `objetivo_central`, `resultado_esperado`, taxonomía y `marca`.
2. **Diseño por etapas (`etapa-ruta`):** organiza la secuencia de implementación (diagnóstico -> preparación/insumos -> práctica -> aplicación -> cierre) y el criterio de cierre de cada etapa.
3. **Articulación por referencia (`nodo-ruta`):** enlaza recursos ya publicados de Formación (`recurso_interno`, `acompanamiento`), ítems aprobados de tienda/ecosistema (`2a`, `2b`), plantillas de hito (`hito_aplicacion`) y cierre (`cierre_logro`), redactando en cada uno `rol_en_ruta`.
4. **Validación y publicación:** ejecuta el semáforo de readiness; al publicar, Strapi guarda el estado `publicado` y actualiza las aristas auxiliares en `relacion-recurso`.

### `P-KH12-03` — Formalización de un servicio `Grupo 2c` para habilitarlo en Rutas

1. Se identifica un servicio en `app_reservas` clasificado como `servicio_tecnico_pendiente_formacion` (ej. asesoría o taller sin ficha en Formación).
2. Se crea su ficha canónica `recurso-conocimiento` (`tipo_recurso = 'acompanamiento'` o `'taller'`) en Studio siguiendo `ADR-009` (`acompanamiento_json`, especialista habilitado, política de cancelación y oferta).
3. Al sincronizar desde `app_formacion` hacia `app_reservas`, el recurso converge o actualiza su `clasificacion_ecosistema` a `asociado_formacion`, quedando disponible para entrar a cualquier ruta como nodo gobernado (`acompanamiento` o `recurso_interno`).

### `P-KH12-04` — Proceso seguro de migración, despliegue y rollback sin pérdida

1. **Pre-vuelo y respaldo:** tomar `pg_dump -Fc` de `formacion` y `reservas`, registrar conteos base de tablas críticas e inspeccionar `reservas_recurso_lnk` antes de cualquier cambio.
2. **Dry-run obligatorio:** correr scripts de saneamiento/backfill en modo `--dry-run`, revisar el diff de registros impactados y solo entonces ejecutar `--apply`.
3. **Promoción por orden estricto:** primero `app_reservas` (campo aditivo + backfill + validaciones), luego reclasificación + retiro de enums en `app_formacion`, luego despliegue de `ruta-conocimiento` y UI.
4. **Rollback sin pérdida:** si falla algún chequeo posterior en `Fase 2A`, desactivar rutas públicas por configuración/flag sin borrar tablas ni revertir concesiones/matrículas existentes; ante incompatibilidad de datos, reparar hacia adelante o restaurar desde el dump pre-despliegue si no hubo transacciones nuevas.
