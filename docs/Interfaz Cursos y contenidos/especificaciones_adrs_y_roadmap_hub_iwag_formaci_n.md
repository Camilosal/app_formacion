# Especificaciones Técnicas, ADRs y Roadmap de Implementación
**Proyecto:** Portal de Formación — Hub Iwagé (`app_formacion`)  
**Referencia visual y funcional:** `portal_hub_iwage.html` (versión validada)  
**Marco pedagógico:** `KH-PED-01` (White Paper Maestro Iwagé Conocimiento)  
**Stack base:** Astro 7 (Node standalone), React 19, Tailwind CSS v4, Strapi v5, PostgreSQL, Redis (`ioredis`), Qdrant, Nginx (`/private-files`), `qrcode`, `pdf-lib`, `app_reservas` y `n8n`.

---

## Parte 1 — Especificaciones Funcionales y Técnicas

### 1.1 Arquitectura de Información y Rutas

La aplicación separa estrictamente la **experiencia minimalista del estudiante** (baja carga cognitiva, enfoque en acción concreta) de la **consola operativa del facilitador** (analítica multidimensional y revisión).

| Ruta en Astro | Audiencia | Objetivo principal | Componentes React clave |
| :--- | :--- | :--- | :--- |
| `/mi-aprendizaje` (`Mi Hub`) | Estudiante | Punto de entrada limpio: nivel `KH-PED-01` en 1 línea, pulso semanal, tarjetas con 1 barra + próxima acción, bloque de próximo encuentro y accesos a `Hub Docs`. | `PulseBadgeModal`, `CourseMinimalCard`, `NextEncounterCard`, `HubDocsStrip` |
| `/aula/[programa]/[leccion]` | Estudiante | Entorno de estudio con paneles laterales colapsables a demanda (Temario izquierdo + Copiloto IA derecho), `Solo Lectura`, `Modo Enfoque` y barra componible de recursos. | `AulaShell`, `CollapsibleSyllabus`, `LessonResourceTabs`, `InteractiveToolMount`, `CopilotDrawer` |
| `/catalogo` | Público / Estudiante | Las 5 ofertas del piloto filtrables por modalidad (`Suscripción`, `Guía`, `Cohorte`) y territorio, con enlace al Aula o a `app_reservas`. | `CatalogFilterGrid` |
| `/mi-aprendizaje/proyectos` y `/portafolio` | Estudiante / Público | **Portafolio Vivo**: 4 insignias verificables con QR (privadas por defecto), evidencias aprobadas con toggle de publicación y consentimiento independiente para `/comunidad`, más seguimiento 30/60/90 días. | `VerifiableBadgesGrid`, `QrVerificationModal`, `EvidencePrivacyList`, `FollowUpMilestones` |
| `/verificar/[codigo]` | Público | Validación pública de credenciales QR (`IWAGE-VER-XXXXX`). Respeta el estado de privacidad del estudiante. | Página SSR en Astro (sin JS pesado) |
| `/comunidad` | Estudiante | Comunidad basada en práctica (sin foros): **Agenda de Encuentros** (Virtual/Presencial/Híbrido), **Vitrina de Casos Reales**, **Clínica de Campo (SOS)** y **Directorio Territorial opt-in**. | `EncountersAgenda`, `CaseShowcase`, `FieldClinicSOS`, `TerritorialDirectory` |
| `/operacion/entregas` | Facilitador | Consola operativa con **Avance Multidimensional** (`KH-PED-01`, 3 dimensiones y matriz de 7 recursos) y **Cola de Revisión** (Aprobar, Pedir ajustes, Marcar *Caso destacado*). | `KhAnalyticsDashboard`, `ResourceUsageMatrix`, `DeliveryReviewQueue` |

---

### 1.2 Modelo de Datos (Strapi v5 + PostgreSQL)

#### A. Lección componible con Dynamic Zone de 7 recursos
En la colección `leccion` de Strapi v5, se reemplazan los campos rígidos por una **Dynamic Zone (`recursos`)** con 7 componentes tipados. Cada componente incluye `obligatorio: boolean` y `peso_avance: integer`.

1. `recurso.introduccion`: `contexto`, `objetivo`, `criterio_observable`, `tiempo_estimado_min`.
2. `recurso.capsula`: `titulo`, `duracion_min`, `media_url`, `puntos_clave (json)`.
3. `recurso.documentacion` (**Hub Docs**): `codigo_doc`, `version_vigente`, `titulo`, `contenido_md`, `checklist_items (json)`, `pdf_privado_path`, `es_avanzado (boolean)`, `requiere_reto_id (relation)`.
4. `recurso.herramienta`: `tipo_herramienta (enum: biocorral_racion | vap_matrix | barnizado_calc | sso_externo)`, `config_json`, `url_sso_opcional`.
5. `recurso.evaluacion`: `titulo`, `puntaje_minimo_aprobacion (default: 67)`, `preguntas_json`.
6. `recurso.reporte`: `titulo`, `placeholder_guia`, `requiere_adjunto (boolean)`.
7. `recurso.reto`: `titulo`, `criterio_observable`, `pasos_campo (json)`, `insignia_asociada (relation)`.

#### B. Tablas transaccionales y de telemetría en PostgreSQL

| Entidad / Tabla | Campos clave | Regla de unicidad e índices |
| :--- | :--- | :--- |
| `progreso_recurso` | `id`, `usuario_id`, `programa_id`, `leccion_id`, `recurso_uid`, `tipo_recurso`, `estado`, `conteo_usos`, `porcentaje_avance`, `puntaje`, `payload_json` (checks, inputs simulador, respuestas), `ultima_interaccion` | `UNIQUE (usuario_id, leccion_id, recurso_uid)` · Índice compuesto `(usuario_id, programa_id, tipo_recurso)` |
| `entrega_operativa` | `id`, `usuario_id`, `programa_id`, `leccion_id`, `tipo_entrega (reporte\|reto)`, `nota`, `archivo_privado_path`, `estado (pending\|adjustments\|approved)`, `retroalimentacion`, `es_caso_destacado (bool)`, `revisor_id`, `revisado_en` | Índice en `(estado, created_at)` para `/operacion/entregas` |
| `pulso_semanal` | `id`, `usuario_id`, `semana_iso (YYYY-Www)`, `acciones_practicas_count`, `ultima_accion_tipo` | `UNIQUE (usuario_id, semana_iso)`. Nunca se borran filas antiguas; el acumulado no vuelve a cero por inactividad. |
| `insignia_emitida` | `id`, `usuario_id`, `insignia_codigo`, `codigo_verificacion (IWAGE-VER-XXXX)`, `criterio_cumplido`, `evidencia_id`, `es_publica (default: false)`, `emitida_en` | `UNIQUE (codigo_verificacion)` · `UNIQUE (usuario_id, insignia_codigo)` |
| `portafolio_item` | `id`, `usuario_id`, `entrega_id`, `es_publico (default: false)`, `consentimiento_comunidad (default: false)`, `seguimiento_30d`, `seguimiento_60d`, `seguimiento_90d` | `UNIQUE (entrega_id)` |
| `encuentro_comunidad` | `id`, `formato (clinica\|taller_abierto\|dia_campo\|cierre_ciclo)`, `modalidad (virtual\|presencial\|hibrido)`, `programa_id`, `fecha_inicio`, `duracion_min`, `ubicacion_o_url`, `cupo_total`, `reserva_externa_id`, `resumen_3_puntos (json)` | Sincronizado con `app_reservas` cuando `modalidad != virtual` |
| `encuentro_rsvp` | `id`, `encuentro_id`, `usuario_id`, `estado (confirmado\|cancelado\|asistio)`, `cupo_prioritario (bool)` | `UNIQUE (encuentro_id, usuario_id)` |
| `clinica_bloqueo` | `id`, `usuario_id`, `programa_id`, `bloqueo_texto`, `dato_medido`, `archivo_privado_path`, `respuesta_verificada`, `hub_doc_ref_id`, `verificado_por` | Índice en `(programa_id, created_at)` |
| `directorio_territorial` | `id`, `usuario_id`, `opt_in (default: false)`, `region`, `verticales_json`, `intereses_colaboracion` | `UNIQUE (usuario_id)` · Solo visible si `opt_in = true` |

---

### 1.3 Contratos de API, Seguridad y RAG

1. **Control de acceso (`concesion-acceso`):**
   - Middleware SSR valida que el `usuario_id` tenga una `concesion-acceso` vigente para el `programa_id` antes de renderizar `/aula/[programa]/[leccion]` o servir cualquier archivo en `/private-files` (vía `X-Accel-Redirect` de Nginx).
2. **Aislamiento del Copiloto IA (`POST /api/aula/copiloto`):**
   - El backend construye obligatoriamente el filtro de Qdrant con base en la sesión autenticada del usuario (nunca confiado al cliente):
     ```json
     {
       "must": [
         { "key": "programa_id", "match": { "value": "biocorral" } },
         { "key": "version_vigente", "match": { "value": "v1.2" } },
         { "key": "concesion_requerida", "match": { "any": ["concesion_usuario_activa"] } }
       ]
     }
     ```
   - Si el score de similitud es inferior al umbral o la consulta refiere a un programa sin concesión, el asistente responde con un rechazo acotado citando la política de `concesion-acceso`.
3. **Verificación pública de insignias (`GET /verificar/[codigo]`):**
   - Si `es_publica = false`, la ruta responde estado *«Credencial válida en modo privado por decisión del titular»* sin exponer datos personales ni evidencias.
   - Si `es_publica = true`, muestra titular, insignia, fecha, criterio observable cumplido y QR generado con `qrcode`.
4. **Puente SSO con BioCorral:**
   - Endpoint `POST /api/sso/biocorral-token` firma un token efímero (TTL 60s, un solo uso en Redis) para saltar a `biocorral.iwage.co/escuela` manteniendo `return_to` hacia la lección activa.

---

### 1.4 Reglas de Negocio (`KH-PED-01` y Gamificación Intrínseca)

* **Cálculo de dimensiones (solo visible en `/operacion/entregas`):**
  * **Consumo y consulta:** promedio de `intro`, `capsula` y `doc` (porcentaje de checklist completado).
  * **Uso y ejecución:** promedio de `tool` (`runs > 0 = 100%`), `eval` (`approved = 100%`, `attempt = 45%`) y `reporte` (`validated = 100%`, `submitted = 70%`, `adjustments = 40%`).
  * **Aplicación en campo:** `75%` retos prácticos aprobados + `25%` hitos voluntarios de seguimiento (30/60/90d).
* **Reglas de desbloqueo y emisión de insignias:**
  * `tool.runs >= 1` en BioCorral → emite `Formulador BioCorral`.
  * `tool.runs >= 1` en VAP → emite `Evaluador VAP`.
  * `entrega_operativa.estado = 'approved'` en Reto BioCorral → emite `Práctica Validada BioCorral` + desbloquea `Hub Doc Avanzado v2.0` (`Larva de Mosca Soldado y Bore`).
  * `seguimiento_30d = true` → emite `Implementación Sostenida 30d`.
  * `pulso_semanal >= 3 semanas` o reto aprobado → habilita **cupo prioritario** en encuentros presenciales e híbridos.
* **Eventos hacia `n8n` (Outbox transaccional):**
  * `entrega.enviada`, `entrega.aprobada`, `entrega.ajustes_solicitados`, `entrega.destacada`, `insignia.emitida`, `encuentro.rsvp_confirmado`, `seguimiento.hito_registrado`.

---

### 1.5 Requisitos No Funcionales

* **Mobile-first real (`390 px`):** Cero desbordamiento horizontal en todas las vistas. En `< 1024 px`, los paneles laterales del Aula operan como *drawers* superpuestos con `backdrop` cerrable al tocar fuera.
* **Rendimiento y resiliencia:** Guardado optimista de checkboxes de `Hub Docs` con debounce de 400 ms y respaldo en `localStorage` para conexiones rurales intermitentes.
* **Observabilidad:** `/api/health` debe exponer `gitSha`, versión de build, estado de PostgreSQL, Redis y Qdrant.

---

## Parte 2 — Architecture Decision Records (ADRs)

### ADR-001: Migración de Docmost a `Hub Docs` nativo en Strapi v5 + respaldo PDF
* **Estado:** Aceptado
* **Contexto:** Mantener Docmost como wiki externa fragmentaba la sesión, duplicaba permisos y obligaba al estudiante a salir del aula para consultar fichas de campo.
* **Decisión:** Gestionar toda la documentación operativa dentro de `app_formacion` mediante el componente `recurso.documentacion` en Strapi v5, con checklists interactivos persistidos en `progreso_recurso`, control de `version_vigente` y descarga PDF offline servida vía Nginx (`/private-files`).
* **Consecuencias:** Se elimina una infraestructura adicional, se unifica el control de acceso por `concesion-acceso` y se habilitan desbloqueos condicionales de documentos avanzados.

### ADR-002: Arquitectura componible de 7 recursos por lección y telemetría unificada
* **Estado:** Aceptado
* **Contexto:** Los LMS tradicionales miden solo reproducción de video. El marco `KH-PED-01` exige diferenciar consumo, uso de herramientas, desempeño observado y aplicación real en campo.
* **Decisión:** Modelar cada lección mediante una Dynamic Zone de 7 componentes tipados (`intro`, `capsula`, `doc`, `tool`, `eval`, `reporte`, `reto`) y consolidar toda la trazabilidad en una única tabla `progreso_recurso` con `payload_json`.
* **Consecuencias:** Máxima flexibilidad pedagógica (una lección activa solo los recursos que necesita) y consultas agregadas simples para alimentar tanto el avance simple del estudiante como la consola del facilitador.

### ADR-003: Divulgación progresiva y separación estricta de densidad visual
* **Estado:** Aceptado
* **Contexto:** Exponer métricas multidimensionales, matrices de 7 recursos y 4 niveles `KH-PED-01` al estudiante satura la interfaz y contradice los principios de neuroaprendizaje del Hub.
* **Decisión:** Mantener `Mi Hub` y el `Aula` estrictamente minimalistas (1 barra general, 1 próxima acción, paneles colapsables a demanda y micro-feedback en línea) y trasladar toda la analítica detallada a la vista exclusiva `/operacion/entregas`.
* **Consecuencias:** Menor fricción cognitiva y mayor foco en la ejecución práctica para el estudiante, sin sacrificar visibilidad operativa para el facilitador.

### ADR-004: Aislamiento del Copiloto IA (Qdrant RAG) por `concesion-acceso`
* **Estado:** Aceptado
* **Contexto:** Qdrant ya cuenta con 479 puntos indexados en producción, pero exponer el asistente sin filtrado estricto podría filtrar contenido de ofertas no adquiridas o versiones obsoletas.
* **Decisión:** Inyectar en el servidor un filtro obligatorio en cada consulta a Qdrant (`programa_id`, `version_vigente` y `concesion-acceso` activa del usuario) y mostrar siempre en la cabecera del panel derecho el contexto acotado y la cita exacta del documento.
* **Consecuencias:** Cumplimiento editorial y comercial garantizado, con respuestas auditables y cero fuga de contenidos entre verticalidades.

### ADR-005: Gamificación intrínseca sin XP punitivo y credenciales privadas por defecto
* **Estado:** Aceptado
* **Contexto:** Los rankings públicos y las rachas diarias penalizan a personas que trabajan en finca o taller y fomentan el consumo superficial.
* **Decisión:** Implementar un **Pulso Semanal sostenible** (no vuelve a cero por pausas), **Insignias Verificables** emitidas solo por uso/evidencia real con QR (`/verificar/[codigo]`), **desbloqueos tangibles** (Hub Docs avanzados y cupo prioritario) y mención de **Caso destacado** curada por el facilitador. Todo nace privado por defecto.
* **Consecuencias:** Motivación alineada a la aplicación real y respeto total por la privacidad del usuario.

### ADR-006: Comunidad basada en práctica y agenda híbrida en lugar de foros
* **Estado:** Aceptado
* **Contexto:** Los foros tradicionales presentan baja adopción y generan hilos vacíos sin impacto operativo.
* **Decisión:** Estructurar `/comunidad` en cuatro módulos útiles: **Agenda de Encuentros** (Virtual/Presencial/Híbrido acoplada a `app_reservas` y `n8n`), **Vitrina de Casos Reales** (alimentada opt-in desde Portafolio Vivo), **Clínica de Campo** (SOS estructurado con respuesta verificada y enlace a Hub Doc) y **Directorio Territorial** (opt-in privado por defecto).
* **Consecuencias:** Interacción centrada en resolver bloqueos reales de campo/taller y conversión natural hacia los encuentros presenciales del ecosistema.

---

## Parte 3 — Roadmap de Implementación

### Fase 0 — Saneamiento del Piloto y Cierre de Bloqueos (Semana 1)
*Objetivo: dejar estable la base productiva del corte del 4 de diciembre de 2026 antes de desplegar la nueva UX.*
- [ ] Corregir permiso editorial para que el rol `revisor_editorial` no vea la acción «Crear curso» y validar prueba automatizada.
- [ ] Inyectar `GIT_SHA` en el pipeline de build/despliegue para que `/api/health` deje de reportar `gitSha: unknown`.
- [ ] Conciliar horarios y cupos entre `app_formacion` y `app_reservas` (Taller Café `09:00–12:00`; Taller Naturaleza con tope consistente de 12 cupos).
- [ ] Ejecutar prueba punta a punta con usuario real en **Escuela BioCorral** (ficha → SSO → aula → entrega → `/operacion/entregas`).
- [ ] Validar el salto autenticado y retorno con `biocorral.iwage.co/escuela`.

### Fase 1 — Cascarón Minimalista del Aula y Dynamic Zone de 7 Recursos (Semanas 2–3)
*Objetivo: implementar el nuevo layout colapsable y la estructura componible en Strapi v5.*
- [ ] Crear en Strapi v5 los 7 componentes de la Dynamic Zone `recursos` y migrar las lecciones piloto (BioCorral, VAP y Barnizado).
- [ ] Crear migración PostgreSQL para `progreso_recurso` y API `POST /api/progreso/recurso`.
- [ ] Refactorizar `src/pages/aula/[programa]/[leccion].astro` con `AulaShell` (paneles laterales colapsables en desktop, drawers a 390 px en móvil, botón `Solo Lectura` y `Modo Enfoque`).
- [ ] Rediseñar `/mi-aprendizaje` (`Mi Hub`) en su versión minimalista (1 barra por curso, 1 próxima acción, línea discreta `KH-PED-01`).

### Fase 2 — `Hub Docs` Interactivo, Herramientas y Consola de Facilitador (Semanas 4–5)
*Objetivo: convertir los PDFs estáticos en práctica interactiva y centralizar la analítica en operación.*
- [ ] Implementar `Hub Docs` nativo con checklists persistentes (debounce + respaldo local) y descarga PDF offline vía `/private-files`.
- [ ] Montar las 3 herramientas interactivas en React 19: Calculadora BioCorral, Matriz VAP con semáforo en vivo y Calculadora de Barnizado Natural.
- [ ] Construir la consola `/operacion/entregas` con cálculo agregado de `KH-PED-01`, 3 dimensiones por curso, matriz de 7 recursos y cola interactiva (`Aprobar`, `Pedir ajustes`, `Caso destacado`).
- [ ] Conectar la aprobación de entregas con la creación automática de registros privados en `/mi-aprendizaje/proyectos`.

### Fase 3 — Copiloto IA Acotado y Gamificación Verificable (Semanas 6–7)
*Objetivo: activar el panel derecho con Qdrant seguro y la capa de gamificación silenciosa.*
- [ ] Exponer `POST /api/aula/copiloto` con filtro obligatorio de Qdrant por `concesion-acceso`, `programa_id` y `version_vigente`, retornando citas exactas.
- [ ] Implementar tablas `pulso_semanal` e `insignia_emitida` + motor de reglas (incluyendo desbloqueo de `Hub Doc Avanzado v2.0` al aprobar el Reto BioCorral).
- [ ] Construir la sección de **Insignias Verificables** en `/portafolio`, generación de QR con `qrcode` y la ruta pública SSR `/verificar/[codigo]` respetando privacidad.
- [ ] Activar el bloque de seguimiento voluntario a **30 / 60 / 90 días**.

### Fase 4 — Comunidad sin Foros, Encuentros y Automatizaciones `n8n` (Semanas 8–9)
*Objetivo: habilitar la capa relacional práctica y encender los flujos de Ola 2.*
- [ ] Implementar `/comunidad` con sus 4 vistas: **Agenda de Encuentros**, **Vitrina de Casos Reales**, **Clínica de Campo (SOS)** y **Directorio Territorial opt-in**.
- [ ] Integrar los encuentros presenciales e híbridos con los cupos de `app_reservas` y el beneficio de **cupo prioritario**.
- [ ] Encender `n8n` (salir de `disabled_by_config`) y extender `docs/n8n-workflow-formacion-crm.json` para recordatorios 24h de encuentros, notificaciones de entregas/ajustes, emisión de insignias y seguimiento 30/60/90 días.

---

### Criterios de Aceptación (Definition of Done) y Riesgos Clave

* **Criterios de cierre por fase:**
  1. Cero errores de consola y cero desbordamiento horizontal en viewport `390 × 844`.
  2. Todas las mutaciones de progreso, privacidad y revisiones protegidas por verificación de sesión y rol en servidor.
  3. Cobertura E2E del flujo completo: *recurso usado → entrega enviada → revisión en `/operacion/entregas` → insignia verificada + Hub Doc desbloqueado → consentimiento en `/comunidad`*.
* **Riesgos y mitigación:**
  * *Riesgo:* Desincronización de cupos entre `/comunidad` y `app_reservas`. **Mitigación:** `app_reservas` permanece como fuente única de verdad para cupos presenciales mediante consulta en vivo/webhook.
  * *Riesgo:* Fuga de contexto en el Copiloto IA. **Mitigación:** Pruebas automatizadas de regresión consultando términos de ofertas no adquiridas (ej. Taller Café desde sesión BioCorral) exigiendo rechazo explícito.
  * *Riesgo:* Baja conectividad en zonas rurales. **Mitigación:** Respaldo offline de PDFs en `/private-files` y persistencia local temporal de checklists y borradores de reportes antes de sincronizar.