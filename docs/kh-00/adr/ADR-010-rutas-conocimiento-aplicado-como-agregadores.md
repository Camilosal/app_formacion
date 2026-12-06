# ADR-010 — Rutas de Conocimiento Aplicado como agregadores orientados a objetivo

## 0. Identificación y control documental

| Metadato | Valor |
|---|---|
| Identificador | ADR-010 |
| Versión | 0.4.0 |
| Fecha | 2026-12-06 |
| Estado | Aprobado para implementación de Fase 2A (desarrollo y pruebas aisladas) |
| Sustituye | ADR-010 v0.3.0 |
| Evidencia de base | [KH-12.01 — Matriz de Reclasificación Inicial](../../kh-12/01-matriz-reclasificacion-inicial-kh12.md) |
| Proyecto | Iwagé Conocimiento / Hub de Formación |
| Bloque asociado | KH-12 |
| Fase estratégica | Fase 2 — Rutas de Conocimiento Aplicado y Misiones Vivas |
| Sistemas | `app_formacion`, `app_reservas` (repositorio `Portal-Reservas`) y tiendas del ecosistema |
| Base contractual previa | `ADR-001` a `ADR-009` (`v0.2.0`) y contrato `kh11.route-extension.v1` (`DP-013`) |
| Responsable de aprobación | Aprobado por responsable del proyecto (`2026-12-06`) — alcance Fase 2A |

**Naturaleza del documento.** Este ADR consolida las decisiones arquitectónicas acordadas para la planeación de Fase 2. No constituye todavía un contrato API implementado, una migración de esquema ejecutada ni autorización de desarrollo o despliegue. Se preservan íntegramente los invariantes de los ADR-001 a ADR-009 v0.2.0 y la autonomía operativa y comercial de todos los recursos individuales de Fase 1.

---

## 1. Contexto y problema

Actualmente el flujo del Hub de Formación está centrado en recursos atómicos (`curso`, `guia`, `protocolo`, `formato`, `plano`, `taller`, `evento`, `actividad`, `microleccion`, `acompanamiento`). Aunque el catálogo incluye hoy los valores `programa_ruta` y `kit_tecnico` dentro de `tipo_recurso`, en la práctica `programa_ruta` opera como un curso más respaldado por un único árbol `programa -> modulo -> leccion`, mientras que `kit_tecnico` funciona como un descargable más.

Sin embargo, las necesidades reales de quienes usan la plataforma rara vez se resuelven consumiendo un solo formato de conocimiento. El usuario persigue **un objetivo tangible de transformación o implementación**. Tomando como caso ancla **"Implementar mi meliponario"**, lograr ese resultado en campo exige articular de forma coherente y secuencial elementos heterogéneos:

1. **Formación estructurada** (ej. curso base de biología, manejo y diseño de meliponario).
2. **Experiencia práctica presencial o sincrónica** (ej. taller experiencial de manejo de colmenas o trasiego).
3. **Instrumentos operativos reutilizables** (ej. guías diagnósticas, planos constructivos de cajas racionales, formatos de registro y checklists).
4. **Acompañamiento humano especializado** (ej. revisión de ubicación/proyecto antes de instalar y sesión de seguimiento posterior).
5. **Adquisición de bienes y servicios físicos del ecosistema** (ej. cajas tecnificadas, insumos y equipos en la tienda de meliponario, o visitas/experiencias presenciales operadas en `app_reservas`).
6. **Aplicación documentada y publicación de logros** (ej. registro de hitos en `proyecto-usuario`, evidencias de campo verificadas, publicación consentida de resultados y consulta de Clínica de Campo).

Tratar la ruta como un recurso individual más dentro de `tipo_recurso` obliga a duplicar contenidos, desconecta las guías/talleres/acompañamientos existentes, deja fuera los bienes y servicios físicos de `app_reservas` y fragmenta el progreso del usuario entre múltiples pantallas y productos sin una narrativa de objetivo cumplido.

---

## 2. Estado actual (AS-IS) y brechas verificadas

La inspección del código vigente y de la base de datos de producción (`formacion`) confirma la siguiente línea base al `2026-12-06`:

1. **`programa_ruta` y `kit_tecnico` dentro de `tipo_recurso`:**
   - En [recurso-conocimiento/schema.json](file:///home/ubuntu/negocio/data/app_formacion/strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json), `programa_ruta` y `kit_tecnico` figuran como valores del enum `tipo_recurso` al mismo nivel que `curso`, `guia`, `formato` o `plano`.
   - En [studio-ux-core.mjs](file:///home/ubuntu/negocio/data/app_formacion/src/lib/studio-ux-core.mjs) y [resource-structure-core.mjs](file:///home/ubuntu/negocio/data/app_formacion/src/lib/resource-structure-core.mjs), `programa_ruta` comparte familia y validaciones estructurales con `curso` mediante `programa_aprendizaje`.
   - En la tabla `recursos_conocimiento` existen únicamente **3 registros publicados** (y **3 registros no publicados / borrador**) con `tipo_recurso = 'programa_ruta'`, y **3 registros publicados** (y **3 registros no publicados / borrador**) con `tipo_recurso = 'kit_tecnico'`:
     - `programa_ruta` publicados: `escuela-operacion-iwagranja`, `hosp-estandar-operacion-turistica-rural`, `nat-anfitrion-turismo-regenerativo`.
     - `kit_tecnico` publicados: `mp-boilerplate-jardin-digital-grafo`, `mp-kit-edge-computing-rural-esp32`, `mp-starter-kit-stack-soberano-router-llm`.
2. **Grafo semántico `relacion-recurso` infrautilizado y sin estructura de etapas:**
   - Existe la colección [relacion-recurso/schema.json](file:///home/ubuntu/negocio/data/app_formacion/strapi/src/api/relacion-recurso/content-types/relacion-recurso/schema.json) con tipos `part_of`, `requires`, `complements`, `derived_from`, `implements`, `supersedes`, `used_in`, `validated_by` y `related_to`, atributo entero `orden` y `notas`, además de soporte parcial en Studio ([relaciones.ts](file:///home/ubuntu/negocio/data/app_formacion/src/pages/api/operacion/recursos/relaciones.ts)).
   - En producción solo hay **2 relaciones registradas** (`1` `requires` y `1` `derived_from`, `0` `part_of`). El grafo actual no modela etapas, no ordena nodos de distinta naturaleza ni referencia recursos de `app_reservas` no vinculados a Formación.
3. **Recursos en `app_reservas` sin clasificación explícita y hallazgos de higiene:**
   - Según el inventario completo en [KH-12.01](../../kh-12/01-matriz-reclasificacion-inicial-kh12.md), la tabla `recursos_reservables` contiene **223 registros**: **170** activos limpios estimados (`31` Grupo 1, `95` Grupo 2a, `23` Grupo 2b y `21` Grupo 2c) y **53** registros con hallazgos directos de higiene que deben sanearse antes o durante el backfill:
     - **22** registros de prueba / *smoke test* (`zz-*`, `test-*`, `*smoke-test*`) y **1** registro demostrativo (`demo-finca-viva-ambala-coincidencias`).
     - **16** registros de descargables legados que duplican un `frm-*` ya sincronizado desde `app_formacion`, más **7** descargables legados adicionales (`6` en `espaciosplus.com/catalogo-descargable` y `mp-5-principios-tecnologia-consciente`) que coinciden con recursos publicados en Formación pero aún conservan URL/slug legado.
     - **14** posibles duplicados en mobiliario `espacios_plus` (`espacios-<slug>` junto a `<slug>` base).
   - Sin una **reclasificación inicial obligatoria**, un **saneamiento previo** de esos tres frentes y una validación permanente para todo recurso nuevo, el selector de nodos en Rutas quedaría expuesto a ruido de pruebas, duplicados y mezcla entre tiendas y servicios técnicos.
4. **Contrato de extensibilidad Fase 2 definido, sin ejecutor (`kh11.route-extension.v1`):**
   - [13-contrato-extensibilidad-kh11-11-20261206.md](file:///home/ubuntu/negocio/data/app_formacion/docs/kh-11/13-contrato-extensibilidad-kh11-11-20261206.md) y [kh11-extensibility-contract.mjs](file:///home/ubuntu/negocio/data/app_formacion/src/lib/kh11-extensibility-contract.mjs) implementan validación pura para `validateAppliedRouteCompositionContract`, `evaluatePriorRightsRecognition` (`concesion-acceso` con `estado === 'activo'` y `expira_at` vigente, más `derecho-acompanamiento`) y `linkAccompanimentToMissionMilestone` (`PED-01`).
   - Conforme a la decisión diferida `DP-013`, no existe todavía persistencia en Strapi, interfaz pública, vista en Studio ni orquestación ejecutable.
5. **Brechas funcionales respecto a la visión:**
   - Mezcla conceptual entre **elementos individuales** (`recurso-conocimiento`) y **rutas agregadoras orientadas a objetivo**.
   - Ausencia de tablas/colecciones normalizadas para etapas y nodos de ruta.
   - Ausencia de clasificación y enlace limpio con bienes físicos y servicios físicos de las tiendas en `app_reservas`.
   - Progreso fragmentado entre aula, descargas, `Mi Acompañamiento`, proyectos e hitos.
   - Falta de cierre integrado de publicación de logros y Clínica de Campo agregada a nivel de ruta.

---

## 3. Objetivos y principios de diseño

1. **Separación ontológica entre elemento y ruta agregadora:** los elementos atómicos del catálogo permanecen en `recurso-conocimiento`; una **Ruta** es una entidad agregadora de primer nivel que los articula por referencia hacia un objetivo concreto.
2. **Autonomía plena de Fase 1 (`preservaAutonomiaFase1: true`):** todo curso, guía, plano, taller o acompañamiento incluido en una ruta sigue existiendo, publicándose, actualizándose, vendiéndose y operándose de manera independiente.
3. **Composición estricta por referencia (cero clonación):** las rutas referencian entidades canónicas (`recurso-conocimiento` y recursos tipados de `app_reservas`); queda prohibido clonar contenido pedagógico, precios de catálogo o inventario dentro de los nodos de la ruta.
4. **Frontera limpia con tiendas y servicios de `app_reservas`:** los bienes físicos y servicios físicos provenientes de tiendas del ecosistema se integran por referencia y trazabilidad sin duplicar stock, carritos físicos, logística ni inventario en `app_formacion`; los servicios técnicos aún no conectados a Formación se formalizan en su vertical antes de entrar como nodos operativos.
5. **Progreso derivado de fuentes autorizadas:** el avance dentro de una ruta se calcula en lectura/proyección a partir de las evidencias y estados reales de cada fuente (`progreso-leccion`, `concesion-acceso`, `matricula`, `derecho-acompanamiento`, `hito-proyecto`, `entrega-practica`, confirmación de insumo o servicio), evitando contadores duplicados.
6. **Rigor pedagógico (`PED-01`):** pagar un paquete, comprar un insumo físico, asistir a un taller o consumir unidades de acompañamiento **nunca** da por logrado el objetivo ni emite insignias; el logro exige hitos y evidencias reales verificadas.
7. **Privacidad y consentimiento explícito:** los proyectos y evidencias nacen privados (`privacidad = privada_titular` por defecto en `entrega-practica` y `consentimiento_portafolio = false` en `proyecto-usuario`); la publicación de logros de ruta en comunidad o portafolio es siempre una acción voluntaria y revocable del titular.

---

## 4. Decisiones arquitectónicas propuestas

### `D-KH12-01` — Separación de Ruta como entidad agregadora y depuración de `programa_ruta` y `kit_tecnico`

1. **La Ruta pasa a ser entidad propia (`ruta-conocimiento`) con URL canónica `/rutas/[slug]`:** deja de modelarse como un valor más dentro de `recurso-conocimiento.tipo_recurso`, separando definitivamente los *elementos individuales de conocimiento* de las *colecciones organizadas por objetivo*.
2. **Reclasificación previa y eliminación definitiva de los valores `programa_ruta` y `kit_tecnico` del enum `tipo_recurso`:**
   - Ningún elemento individual volverá a crearse bajo los tipos `programa_ruta` o `kit_tecnico`.
   - Antes de retirar ambos literales del esquema y de los selectores del Studio/catálogo, se ejecutará una migración controlada e idempotente para reclasificar los registros existentes a su tipo atómico más cercano, preservando `documentId`, `slug`, URLs históricas `/recurso/[slug]`, ofertas, concesiones, matrículas y progreso de estudiantes:

| Tipo actual | Registros publicados verificados | Reclasificación candidata | Criterio |
|---|---|---|---|
| `programa_ruta` | `escuela-operacion-iwagranja` | `curso` | Posee `programa_aprendizaje` estructurado por módulos y lecciones; posteriormente podrá crearse además una `ruta-conocimiento` que la articule con talleres, guías y acompañamientos. |
| `programa_ruta` | `hosp-estandar-operacion-turistica-rural` | `protocolo` o `curso` *(según estructura efectiva de `programa_aprendizaje`)* | Su propio título responde a protocolo/estándar operativo; validar si conserva módulos de lecciones (`curso`) o contenido normativo (`protocolo`). |
| `programa_ruta` | `nat-anfitrion-turismo-regenerativo` | `curso` | Opera hoy como programa formativo por módulos y lecciones. |
| `kit_tecnico` | `mp-boilerplate-jardin-digital-grafo` | `plano` o `formato` *(recurso instrumental descargable)* | Plantilla/boilerplate descargable reutilizable como pieza técnica dentro de rutas o por separado. |
| `kit_tecnico` | `mp-kit-edge-computing-rural-esp32` | `guia` o `plano` | Especificación técnica y arquitectura descargable. |
| `kit_tecnico` | `mp-starter-kit-stack-soberano-router-llm` | `guia` o `plano` | Guía/plantilla técnica descargable de arquitectura. |

3. **Verificación previa al retiro del enum:** `programa_ruta` y `kit_tecnico` solo se eliminan de `schema.json` y del código de catálogo/Studio cuando una auditoría verifique `0` registros (ni publicados ni borradores) con esos valores en `recursos_conocimiento`.

### `D-KH12-02` — Persistencia normalizada desde el inicio (`ruta-conocimiento`, `etapa-ruta` y `nodo-ruta`)

Se descarta almacenar la estructura primaria en un campo JSON monolítico y se adoptan **colecciones/tablas separadas y normalizadas desde el inicio** en Strapi de `app_formacion`:

1. **`ruta-conocimiento`** (cabecera del agregador orientador por objetivo):
   - Identidad y descubrimiento: `titulo`, `slug`, `subtitulo`, `resumen`, `objetivo_central`, `resultado_esperado`, `portada`, `categoria_slug`, `nivel`, `marca`, `estado_editorial`, `madurez_tecnica`, `momentos_necesidad`, `contextos_uso`, `actores_objetivo`, `competencias_tags_json`, `gobernanza_json`.
   - Relación `1:N`: `etapas` (`api::etapa-ruta.etapa-ruta`).
   - Relación comercial opcional Fase 2B: vínculo futuro a paquete comercial sin acoplar el árbol pedagógico.
2. **`etapa-ruta`** (fase ordenada del recorrido hacia el objetivo):
   - Atributos: `codigo`, `ruta` (`manyToOne` -> `ruta-conocimiento`), `orden`, `titulo`, `objetivo_etapa`, `criterio_cierre`, `requiere_etapa_previa`, `duracion_estimada_texto`.
   - Relación `1:N`: `nodos` (`api::nodo-ruta.nodo-ruta`).
3. **`nodo-ruta`** (unidad articulada dentro de una etapa):
   - Atributos: `codigo`, `etapa` (`manyToOne` -> `etapa-ruta`), `orden`, `tipo_nodo` (ver `D-KH12-03`), `criticidad` (`obligatorio | recomendado | opcional`), `rol_en_ruta` (explicación breve de *para qué sirve en esta etapa*), `config_json` (solo parámetros específicos del nodo como `unidades_sugeridas`, `hito_template`, `url_referencia` o `insignia_codigo`).
   - Relación interna opcional: `recurso` (`manyToOne` -> `recurso-conocimiento`) cuando el nodo referencia un elemento de Formación (Grupo 1).
   - Referencia externa normalizada: `reserva_origen`, `reserva_recurso_slug`, `reserva_recurso_id`, `reserva_subgrupo` (`bien_fisico_2a | servicio_fisico_2b`), `tienda_codigo` cuando el nodo referencia un elemento de tienda/portal en `app_reservas`.

```mermaid
erDiagram
    RUTA_CONOCIMIENTO ||--|{ ETAPA_RUTA : "contiene (1:N)"
    ETAPA_RUTA ||--|{ NODO_RUTA : "agrupa (1:N)"
    NODO_RUTA }o--o| RECURSO_CONOCIMIENTO : "referencia interna (Grupo 1)"
    RUTA_CONOCIMIENTO ||--o{ PROYECTO_USUARIO : "inspira/estructura (opcional)"
    NODO_RUTA }o--o{ RELACION_RECURSO : "sincroniza grafo entre recursos"
```

**Sincronización complementaria con `relacion-recurso`:** al guardar/publicar una `ruta-conocimiento`, sus nodos `recurso_interno` y `acompanamiento` siguen proyectando vínculos `requires`/`complements` en `relacion-recurso` entre los recursos participantes para preservar el grafo semántico de recomendaciones en el resto del catálogo.

### `D-KH12-03` — Clasificación de recursos de `app_reservas` y tipos canónicos de `nodo-ruta`

#### A. Clasificación obligatoria de recursos en `app_reservas`

Para articular elementos fuera de `app_formacion` sin mezclar dominios ni duplicar servicios, todo recurso existente en `app_reservas` se clasifica en dos grandes grupos antes de referenciarlo desde una ruta:

| Grupo / Subgrupo | Definición y ejemplos reales | Tratamiento arquitectónico en Rutas |
|---|---|---|
| **Grupo 1 — Ya asociados a Formación** | Recursos en `app_reservas` sincronizados con un `recurso-conocimiento` existente en `app_formacion` (`origen = formacion` / `recurso_document_id` enlazado). | **No se duplican como nodos externos.** Entran a la ruta exclusivamente a través de su `recurso-conocimiento` canónico (`recurso_interno` o `acompanamiento`). |
| **Grupo 2a — No asociados: Bienes físicos (Tiendas)** | Bienes tangibles e insumos provenientes de tiendas del ecosistema: **miel, cajas tecnificadas, huevos, verduras, animales, herramientas, señuelos, equipamiento**. | Entran como nodo **`bien_fisico_tienda`**. Se referencian desde `app_reservas` (tienda correspondiente) por slug/ID estable y enlace saliente trazable; nunca replican stock ni carrito dentro de `app_formacion`. |
| **Grupo 2b — No asociados: Servicios físicos (Tiendas / Experiencias / Predios)** | Servicios o activos presenciales no académicos de tiendas/portales del ecosistema: **hospedaje, experiencias turísticas, visitas en sitio, venta o evaluación de fincas y predios**. | Entran como nodo **`servicio_fisico_tienda`**. Se referencian desde `app_reservas` con enlace a su ficha/agenda correspondiente y seguimiento de estado dentro de la ruta. |
| **Grupo 2c — No asociados: Otros servicios sin conexión previa a Formación** | Ejercicios de **acompañamiento y asistencia técnica** operados hoy directamente en Reservas sin ficha ni derecho en `app_formacion`. | **No se mezclan con los subgrupos `2a` ni `2b`.** Quedan marcados en inventario como *brecha de formalización hacia `ADR-009`*: deben conectarse al modelo de `recurso-conocimiento` (`tipo_recurso = 'acompanamiento'`) + `derecho-acompanamiento` para participar en rutas como nodo `acompanamiento` gobernado y con trazabilidad pedagógica. |

#### B. Los 6 tipos canónicos de `nodo-ruta`

| `tipo_nodo` | Qué articula | Fuente autorizada | Estado de avance en ruta |
|---|---|---|---|
| `recurso_interno` | Curso, microlección, guía, protocolo, formato, plano, taller, evento o actividad de `app_formacion` | `recurso-conocimiento` (Grupo 1) | Derivado de `concesion-acceso`, `matricula` y `progreso-leccion` |
| `acompanamiento` | Sesión individual, paquete de sesiones o revisión técnica formalizada bajo `ADR-009` | `recurso-conocimiento` (`acompanamiento`, Grupo 1) | Derivado de `derecho-acompanamiento` y citas en estado `prestada` / `expediente-acompanamiento` |
| `bien_fisico_tienda` | Insumos y bienes físicos (cajas, herramientas, miel, material biológico, equipamiento) | Tiendas en `app_reservas` (Grupo 2a) | En Fase 2A: enlace trazable + estado autodeclarado (`pendiente`, `en_gestion`, `adquirido`, `ya_lo_tenia`). En Fase 2C: confirmación opcional vía webhook |
| `servicio_fisico_tienda` | Hospedaje, experiencia turística o visita/gestión de predio/finca en Reservas | Tiendas / Reservas (Grupo 2b) | En Fase 2A: enlace trazable + estado autodeclarado (`pendiente`, `reservado`, `realizado`, `no_aplica`). En Fase 2C: sincronización opcional por webhook de Reservas |
| `hito_aplicacion` | Paso práctico concreto en campo/taller vinculado a `proyecto-usuario` e `hito-proyecto` | `hito-proyecto` + `entrega-practica` | Derivado del estado real del hito (`pendiente`, `en_progreso`, `completado`) |
| `cierre_logro` | Consolidación final del objetivo: publicación consentida del caso y elegibilidad de credencial | `proyecto-usuario` + `insignia-emitida` / `certificado` | Cumplido cuando los hitos obligatorios tienen evidencia verificada y el titular completa/decide publicación |

#### C. Persistencia en `recurso-reservable`, reclasificación inicial y gobierno de recursos nuevos

Para que la clasificación sea operable desde el primer día y sostenible en el tiempo, el sistema **`app_reservas`** incorpora la clasificación como atributo obligatorio del recurso reservable:

1. **Campo canónico aditivo en `app_reservas` (`recurso-reservable`):**
   - Atributo `clasificacion_ecosistema` (`enumeration`, obligatorio una vez ejecutado el backfill):
     - `asociado_formacion` (**Grupo 1**)
     - `bien_fisico_tienda` (**Grupo 2a**)
     - `servicio_fisico_tienda` (**Grupo 2b**)
     - `servicio_tecnico_pendiente_formacion` (**Grupo 2c**)
2. **Reclasificación inicial obligatoria de los 223 registros existentes:**
   - Antes de habilitar el selector de nodos externos en el Studio de Rutas, se ejecuta un **backfill idempotente** sobre todos los registros de `recursos_reservables` que aplique reglas determinísticas (`origen`, `tipo`, `metadata`, `url_publica`) y genere un listado corto de casos borde para confirmación editorial manual (especialmente registros híbridos como `marca_personal/producto` sin referencia explícita a Formación o `espacios_plus/modelo_vivienda`).
   - El criterio de salida de este paso es **100 % de cobertura** (`0` recursos con `clasificacion_ecosistema` nula o ambigua).
3. **Regla permanente para todo recurso nuevo o sincronizado en `app_reservas`:**
   - **Alta/sincronización proveniente de `app_formacion`:** asigna automáticamente `clasificacion_ecosistema = 'asociado_formacion'` (`Grupo 1`).
   - **Alta desde tiendas, portales o panel admin/aliados de `app_reservas`:** exige `clasificacion_ecosistema` explícita y validada en servidor (controlador/lifecycle de Strapi) y selector obligatorio en la interfaz de creación/edición (con sugerencia por defecto basada en `origen` y `tipo`).
   - **Invariante de consistencia:** si un recurso posee vínculo activo con `app_formacion`, el servidor impide clasificarlo como `2a`, `2b` o `2c`; cuando un recurso `2c` (`servicio_tecnico_pendiente_formacion`) se formaliza como `acompanamiento` bajo `ADR-009`, su clasificación pasa automáticamente a `asociado_formacion`.
   - **Filtro estricto en Studio de Rutas (`app_formacion`):** el buscador de nodos externos solo expone recursos publicados con `clasificacion_ecosistema IN ('bien_fisico_tienda', 'servicio_fisico_tienda')`.

### `D-KH12-04` — Adquisición modular vs paquete comercial y derechos previos

Se mantienen las dos modalidades comerciales desacopladas sobre la misma `ruta-conocimiento`:
1. **Recorrido modular (Fase 2A — primer entregable):** la ruta es un mapa orientador accesible; el usuario adquiere o activa cada nodo (`recurso_interno` o `acompanamiento`) individualmente cuando llega a esa etapa, y gestiona sus nodos `2a`/`2b` directamente en la tienda o portal de `app_reservas` correspondiente. Si ya posee una licencia o derecho vigente de Formación, la ruta lo detecta automáticamente mediante `evaluatePriorRightsRecognition` y lo presenta como **"Ya disponible en tu cuenta"**.
2. **Paquete comercial de ruta (Fase 2B — diferido tras validar Fase 2A):** una `ruta-conocimiento` podrá asociarse a una oferta empaquetada en `oferta-comercial` + `app_reservas` para adquirir de una vez el subconjunto de nodos digitales y acompañamientos de la ruta, aplicando exclusión de doble cobro / ajuste incremental sobre adquisiciones previas vigentes en `concesion-acceso` (`activo` + `expira_at`) y `derecho-acompanamiento`.
3. **Frontera contable de tiendas externas:** los nodos `bien_fisico_tienda` (`2a`) y `servicio_fisico_tienda` (`2b`) conservan su propio flujo comercial, inventario y liquidación dentro de las tiendas/servicios de `app_reservas`, recibiendo desde Formación únicamente enlaces trazables con contexto de ruta (`utm_source=formacion`, `ruta_slug`).

### `D-KH12-05` — Progreso unificado derivado y proyecto maestro de ruta

- Al iniciar una `ruta-conocimiento`, el usuario vincula su recorrido a un **`proyecto-usuario`** dedicado al objetivo (ej. *"Mi Meliponario — Finca El Roble"*), generando inicialmente los `hito-proyecto` plantilla definidos por los nodos `hito_aplicacion` de sus etapas.
- El progreso agregado de la ruta (`progresoRuta`) es **100 % derivado en lectura** combinando:
  - Recursos `asincrono`/`curso`: porcentaje en `progreso-leccion`.
  - Recursos `descargable`: `concesion-acceso` activa + marca de uso/descarga.
  - Recursos `taller`/`evento`: `matricula` o asistencia verificada.
  - Nodos `acompanamiento`: unidades consumidas (`prestada`) frente a sugeridas, manteniendo la regla `PED-01` de que consumir sesiones no completa hitos ni certifica logros.
  - Nodos `bien_fisico_tienda` (`2a`) y `servicio_fisico_tienda` (`2b`): estado guardado explícitamente por el titular dentro del seguimiento del `proyecto-usuario` (hasta la futura automatización opcional de Fase 2C).
  - Nodos `hito_aplicacion` y `cierre_logro`: `hito-proyecto` + `entrega-practica` aprobada cuando se requiera verificación técnica.

### `D-KH12-06` — Proyectos, Clínica de Campo y publicación de logros agregados

La ficha pública `/rutas/[slug]` responde en un solo lugar *qué ofrece la ruta, qué han logrado quienes la completaron y qué dudas han surgido en la práctica*:
1. **Vitrina agregada de proyectos y logros:** reúne los `proyecto-usuario` vinculados a la `ruta-conocimiento` con `consentimiento_portafolio = true`, junto con casos destacados procedentes de los `recurso_interno` miembros (mostrando etiqueta de la etapa o recurso origen).
2. **Clínica de Campo agregada:** consulta `contribucion-comunidad` asociadas tanto a la ruta como a cualquiera de sus nodos `recurso_interno` y `acompanamiento`, permitiendo filtrar por etapa o por recurso específico y publicar preguntas nuevas correctamente enrutadas al elemento donde surgió la duda.
3. **Cierre y publicación de logros:** el nodo `cierre_logro` ofrece al usuario un asistente para redactar el resumen de implementación de su `proyecto-usuario` (aprendizajes, fotos/evidencias autorizadas, insumos y recursos utilizados), elegir explícitamente si lo hace público en la galería de logros de la ruta y activar la visibilidad de su `insignia-emitida` (`es_publica`).

### `D-KH12-07` — Experiencia en tres superficies clave

1. **Ficha pública de la ruta (`/rutas/[slug]`):**
   - Cabecera orientada al objetivo y resultado tangible, con resumen cuantitativo real de su composición (ej. *1 curso · 1 taller · 2 guías · 1 plano · 2 acompañamientos · lista de tienda · 2 hitos de cierre*).
   - Barra lateral inteligente para usuario autenticado: desglose inmediato de **"Ya disponible en tu cuenta"** vs **"Pendiente por adquirir o preparar"** (separando elementos de Formación y elementos `2a`/`2b` de tienda/Reservas).
   - Pestañas claras (consistentes con la ficha de recursos):
     - **Mapa de la ruta:** etapas ordenadas con nodos diferenciados visualmente según tipo (`Formación`, `Acompañamiento`, `Tienda / Ecosistema`, `Hito en campo`, `Publicación de logro`).
     - **Proyectos y logros:** casos reales implementados por usuarios de la ruta y de sus recursos vinculados.
     - **Clínica y dudas:** dudas resueltas por el equipo y la comunidad, filtrables por etapa o elemento.
2. **Espacio personal (`/mi-aprendizaje`):**
   - Sección **"Mis rutas activas"** con barra de progreso por etapas, acceso directo al `proyecto-usuario` de la ruta y **1 a 3 siguientes acciones recomendadas** para evitar saturación visual.
3. **Studio editorial (`/operacion/rutas` y `/operacion/rutas/[slug]`):**
   - Constructor visual separado del editor de recursos atómicos para crear/editar `ruta-conocimiento`, `etapa-ruta` y `nodo-ruta`:
     - Selector de recursos publicados de Formación (Grupo 1).
     - Selector de recursos de tiendas/servicios físicos de `app_reservas` clasificados como Grupo `2a` o `2b` (advirtiendo si un servicio detectado pertenece al Grupo `2c` pendiente de formalización en Formación).
     - Definición de plantillas de `hito_aplicacion` y criterios de `cierre_logro`.
     - Tablero de validación editorial y readiness agregado antes de publicar la ruta.

### `D-KH12-08` — No anidamiento en v1, gobernanza y degradación segura

1. **Sin anidamiento de rutas en v1:** un `nodo-ruta` de tipo `recurso_interno` solo referencia recursos atómicos de `recurso-conocimiento` (nunca otra `ruta-conocimiento`). Esta restricción simplifica el cálculo de progreso, las validaciones de readiness y evita grafos recursivos complejos en Fase 2A.
2. **Readiness de publicación de ruta:** una `ruta-conocimiento` requiere al menos `1` `etapa-ruta` con al menos `1` `nodo-ruta`, todos sus nodos `obligatorio` apuntando a recursos publicados y vigentes, y coherencia de cierre cuando incluya `cierre_logro`.
3. **Degradación segura:** si un recurso miembro o un ítem externo `2a`/`2b` se archiva o deja de estar disponible después de publicar la ruta, el recorrido histórico del usuario permanece intacto y la interfaz muestra un aviso controlado (*"Elemento en actualización"*) y notifica al Studio.

### `D-KH12-09` — Saneamiento e higiene obligatoria en `app_reservas` previa al selector de rutas

Como parte inseparable de la reclasificación inicial (`Fase 2A`) y tomando como base la matriz [KH-12.01](../../kh-12/01-matriz-reclasificacion-inicial-kh12.md), se ejecutan tres acciones controladas sobre `recursos_reservables` en `app_reservas` (siempre previo respaldo fresco y sin borrar historial comercial existente):

1. **Registros de prueba / *smoke* / demo (`22` + `1`):**
   - Verificar referencias en reservas, líneas de orden y disponibilidades:
     - Si el registro de prueba/smoke no posee transacciones reales, se desactiva inmediatamente (`activo = false`, `estado_publicacion = 'pausado'`) y puede depurarse en ventana autorizada con respaldo; si tuviera referencias de pruebas previas, se conserva inactivo (`pausado`) preservando integridad referencial.
     - El registro `[DEMO]` (`demo-finca-viva-ambala-coincidencias`) se marca explícitamente como no elegible para rutas (`activo = false` o marcado como demo excluido).
   - **Regla preventiva:** ninguna suite de pruebas o *smoke test* automatizado debe crear filas persistentes en la BD productiva de `app_reservas`.
2. **Descargables legados de Formación en `app_reservas` (`Grupo 1`):**
   - **Los `16` registros legados que duplican un `frm-*` existente** (de `espaciosplus.com/catalogo-descargable` y `camilosalazar.co/es/recursos/*`) se pausan (`activo = false`, `estado_publicacion = 'pausado'`) manteniendo `clasificacion_ecosistema = 'asociado_formacion'`, conservando trazabilidad de órdenes históricas y dejando activo únicamente el recurso canónico sincronizado desde `app_formacion`.
   - **Los `7` descargables legados restantes que coinciden con Formación pero carecen de espejo `frm-*` homólogo** (`6` en `espaciosplus.com/catalogo-descargable` + `mp-5-principios-tecnologia-consciente`) se normalizan mediante resincronización controlada hacia `formacion.iwage.co/p/<slug>` (y consolidación de `mp-5-principios-tecnologia-consciente` / `mp-principios-tecnologia-consciente`), evitando dos puntos de venta paralelos para un mismo contenido.
3. **Posibles duplicados en mobiliario `espacios_plus` (`14` pares `espacios-<slug>` vs `<slug>`):**
   - Cruzar cada par contra el catálogo vigente de `app_espacios_plus` y contra órdenes/reservas históricas en `app_reservas` para determinar el identificador canónico (`origen + origen_slug`).
   - Pausar (`activo = false`, `estado_publicacion = 'pausado'`) el registro redundante de cada par confirmado como duplicado para que el selector de nodos `bien_fisico_tienda` (`Grupo 2a`) nunca muestre productos repetidos.
   - Reforzar la llave idempotente `origen + origen_slug` en la sincronización de `app_espacios_plus` -> `app_reservas` para impedir nuevos duplicados.
4. **Invariante de visibilidad en Rutas:** el selector de nodos externos del Studio de Rutas (`app_formacion`) filtra únicamente recursos con `activo = true`, `estado_publicacion = 'publicado'` y `clasificacion_ecosistema IN ('bien_fisico_tienda', 'servicio_fisico_tienda')`, excluyendo automáticamente cualquier registro pausado, demo, prueba o legado consolidado.

---

## 5. Caso ancla de validación: "Implementar mi meliponario"

Ejemplo completo de articulación sobre `ruta-conocimiento` (`etapa-ruta` + `nodo-ruta`):

| Etapa (`etapa-ruta`) | Tipo (`nodo-ruta`) | Elemento / Referencia | Clasificación / Origen | Rol en el objetivo del usuario |
|---|---|---|---|---|
| **1. Fundamentos y diagnóstico del sitio** | `recurso_interno` (`curso`) | Curso base de meliponicultura y ecología de especies nativas | Formación | Comprender biología, especies locales y criterios técnicos antes de intervenir |
| **1. Fundamentos y diagnóstico del sitio** | `recurso_interno` (`guia` / `formato`) | Guía y checklist de evaluación floral, sombra, agua y viento | Formación | Verificar viabilidad del predio y floración antes de comprar insumos |
| **1. Fundamentos y diagnóstico del sitio** | `acompanamiento` | Sesión de revisión de predio y viabilidad con especialista | Formación (`ADR-009`) | Validar ubicación y especies objetivo antes de montar infraestructura |
| **2. Infraestructura, insumos y entorno** | `recurso_interno` (`plano`) | Planos de cajas tecnificadas y soportes antihormigas | Formación | Evaluar autoconstrucción o validar especificaciones técnicas de compra |
| **2. Infraestructura, insumos y entorno** | `bien_fisico_tienda` | **Tienda de Meliponario:** cajas racionales, trampas, velos, herramientas y material inicial | `app_reservas` — **Grupo 2a** | Adquirir los bienes físicos necesarios en la tienda correspondiente |
| **2. Infraestructura, insumos y entorno** | `servicio_fisico_tienda` | *(Opcional)* Visita demostrativa a meliponario anfitrión / experiencia de campo | `app_reservas` — **Grupo 2b** | Conocer un meliponario operativo en persona antes de recibir colonias |
| **3. Práctica guiada en campo** | `recurso_interno` (`taller`) | Taller experiencial presencial de manejo, trasiego y división | Formación | Adquirir destreza práctica segura supervisada en campo |
| **4. Instalación y primeros 30–90 días** | `hito_aplicacion` | Hito del proyecto: *"Instalación y bitácora de los primeros 30 días"* | `proyecto-usuario` / `hito-proyecto` | Documentar ubicación final, checklist sanitario y evidencias reales de campo |
| **4. Instalación y primeros 30–90 días** | `recurso_interno` (`protocolo`) | Protocolo de control de plagas y rescate de colonias | Formación | Ayuda inmediata de consulta rápida ante incidencias reales |
| **4. Instalación y primeros 30–90 días** | `acompanamiento` | Sesión de seguimiento día 30 / resolución de incidencias | Formación (`ADR-009`) | Acompañar la estabilización del meliponario con especialista |
| **5. Cierre y publicación de logros** | `cierre_logro` | Publicación del caso *"Mi meliponario implementado"* + elegibilidad de insignia | `proyecto-usuario` + `insignia-emitida` | Consolidar evidencias, compartir aprendizajes con consentimiento y acreditar logro |

---

## 6. Estrategia de entrega por fases (Roadmap secuencial confirmado)

Se sigue estrictamente la entrega incremental en tres subfases:

| Subfase | Alcance | Qué queda fuera en esta subfase |
|---|---|---|
| **Fase 2A — Saneamiento, clasificación y MVP Ruta Agregadora modular** | 1) Auditoría y reclasificación idempotente de los recursos `programa_ruta` y `kit_tecnico` a tipos atómicos y posterior retiro de ambos enums.<br>2) **Saneamiento e higiene (`D-KH12-09`) + `clasificacion_ecosistema` en `app_reservas` (`recurso-reservable`):** depuración/pausa de `22` registros de prueba/smoke + `1` demo, consolidación de `16+7` descargables legados de Formación, resolución de `14` pares duplicados en mobiliario `espacios_plus`, backfill del `100 %` de los `223` registros en Grupos `1`/`2a`/`2b`/`2c` y validación obligatoria en servidor y UI para todo recurso nuevo.<br>3) Creación en Strapi de `ruta-conocimiento`, `etapa-ruta` y `nodo-ruta`.<br>4) Constructor de rutas en Studio (`/operacion/rutas`).<br>5) Ficha pública `/rutas/[slug]` (mapa por etapas, *"qué ya tienes vs qué falta"*, proyectos/logros agregados y Clínica de Campo agregada) + enlaces trazables hacia tiendas/servicios `2a`/`2b` + *"Mis rutas"* en `/mi-aprendizaje`. | Paquetes comerciales con precio único de ruta, checkout incremental multi-componente, webhooks/APIs de stock en tiempo real con tiendas y anidamiento de rutas. |
| **Fase 2B — Paquete comercial y checkout incremental** | Soporte en `oferta-comercial` y `app_reservas` para adquirir paquetes de ruta o *"completar lo faltante"* usando `evaluatePriorRightsRecognition`, generando múltiples `concesion-acceso` y `derecho-acompanamiento` atómicos desde un snapshot congelado. | Facturación unificada con bienes físicos (`2a`) o servicios físicos de tienda (`2b`). |
| **Fase 2C — Integración activa con tiendas y reservas del ecosistema** | Consulta opcional de disponibilidad/precio referencial para nodos `2a`/`2b` y webhooks opcionales desde `app_reservas` para actualizar automáticamente el estado del nodo cuando el usuario compre o reserve con trazabilidad de ruta. | Inventario físico o logística dentro de `app_formacion`. |

---

## 7. Riesgos, mitigaciones y criterios de aceptación de diseño

| Riesgo | Impacto potencial | Mitigación en arquitectura |
|---|---|---|
| Ruptura de enlaces o accesos al retirar `programa_ruta` y `kit_tecnico` | Pérdida de matrículas, concesiones o SEO de los `6` recursos publicados | Reclasificación conservando `documentId`, `slug`, relaciones y `programa_aprendizaje`; verificación de conteo cero previa a eliminar los enums del esquema. |
| Incorporar servicios de asistencia técnica (`Grupo 2c`) sin pasar por `ADR-009` | Pérdida de derechos consumibles, privacidad de expedientes y trazabilidad pedagógica | Bloqueo editorial en el selector de nodos externos: los ítems `2c` no pueden añadirse como `bien_fisico_tienda` ni `servicio_fisico_tienda`; deben formalizarse primero como `acompanamiento` en Formación. |
| Acoplamiento operativo con tiendas externas (`2a`/`2b`) | Caídas o bloqueos de la ficha de ruta si un catálogo físico cambia | Referencias ligeras en `nodo-ruta` + degradación segura; stock, checkout físico y logística permanecen en `app_reservas`/tiendas. |
| Complejidad de consultas en ficha pública con 3 colecciones (`ruta` -> `etapa` -> `nodo`) | Latencia en SSR o múltiples roundtrips a Strapi | Carga poblada en una sola consulta Strapi controlada por ruta + caché corta de catálogo público hidratando el estado privado por usuario en capa BFF. |
| Falsa sensación de logro por pagos o sesiones (`PED-01`) | Emisión de insignias o logros sin implementación verificada | Separación estricta entre nodos de acceso/insumo/sesión y `hito_aplicacion`/`cierre_logro` respaldados por `entrega-practica` aprobada. |

---

## 8. Definiciones cerradas en revisión `v0.4.0` y siguientes pasos de planeación

Las definiciones arquitectónicas clave quedan alineadas de la siguiente manera:

| # | Tema | Definición cerrada en `ADR-010 v0.4.0` |
|---|---|---|
| 1 | **Persistencia** | Tablas/colecciones separadas en Strapi desde el inicio: `ruta-conocimiento` -> `etapa-ruta` -> `nodo-ruta` (preservando proyección auxiliar hacia `relacion-recurso`). |
| 2 | **Secuencia** | Ejecución incremental en orden **Fase 2A -> Fase 2B -> Fase 2C**. |
| 3 | **Tiendas, servicios y clasificación continua en `app_reservas`** | Campo `clasificacion_ecosistema` en `recurso-reservable`: **Grupo 1 (`asociado_formacion`)**, **Grupo 2a (`bien_fisico_tienda`)**, **Grupo 2b (`servicio_fisico_tienda`)** y **Grupo 2c (`servicio_tecnico_pendiente_formacion`)**. Incluye **reclasificación inicial del 100 % de los 223 registros existentes** y **clasificación obligatoria validada en servidor y UI para todo recurso nuevo**. |
| 4 | **Alcance v1** | Ruta como agregador plano de elementos atómicos + nodos `2a`/`2b` + hitos + cierre de logro, sin anidamiento de rutas dentro de rutas en v1. |
| 5 | **Depuración de catálogo** | Reclasificar los registros actuales con `programa_ruta` y `kit_tecnico` a su `tipo_recurso` atómico cercano y eliminar ambos valores del enum `tipo_recurso`. |
| 6 | **Limpieza e higiene de `app_reservas`** | Pausar/depurar `22` registros de prueba/smoke + `1` demo, consolidar `16` descargables legados duplicados de `frm-*` + `7` legados sin espejo `frm-*` y resolver los `14` pares duplicados `espacios-<slug>` vs `<slug>` en mobiliario antes de exponer nodos `2a`/`2b` al Studio de Rutas (`D-KH12-09`). |

### Artefactos de planeación (estado y siguiente paso)

1. **Matriz bilateral AS-IS (`Completado — pendiente de validación puntual`):** [01-matriz-reclasificacion-inicial-kh12.md](../../kh-12/01-matriz-reclasificacion-inicial-kh12.md) con el 100 % de los `223` registros de `app_reservas` y los `6` `programa_ruta`/`kit_tecnico` de `app_formacion`.
2. **Siguiente paso — Especificación técnica de Fase 2A (contratos, esquemas, scripts de saneamiento y diseño UX):**
   - Diseño exacto de atributos/relaciones de `ruta-conocimiento`, `etapa-ruta`, `nodo-ruta` y `recurso-reservable.clasificacion_ecosistema`.
   - Plan detallado de ejecución segura para saneamiento (`D-KH12-09`) y reclasificaciones iniciales (consultas de integridad en órdenes/reservas antes de pausar).
   - Contrato de lectura unificada y cálculo de progreso derivado + flujo de publicación de logros.
   - Diseño detallado de UI para `/rutas/[slug]`, `/mi-aprendizaje` y constructor `/operacion/rutas`.
