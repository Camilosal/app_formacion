# ADR-006: Laboratorio, Proyectos Personales, Portafolio Revocable, `xAPI-ready` e Integración Multi-App (`V3 / KH-08` y Lineamientos `KH-09`)

- **Estado:** Aprobado por dirección en chat (alcance exclusivo staging para `KH-08`; lineamientos preliminares `D-PED-06` definidos para `KH-09` — 2026-12-01)
- **Fecha:** 2026-12-01
- **Épicas cubiertas:** `KH-08` (`KH-08.1`, `KH-08.2`, `KH-08.3`) y preparación estructural hacia `KH-09`
- **Referencias:** [`PLAN-MAESTRO.md`](../kh-00/PLAN-MAESTRO.md), [`CONTRATOS-API-VIGENTES.md`](../kh-00/CONTRATOS-API-VIGENTES.md), [`../../kh-ped-01/05-competencias-y-evaluacion.md`](../kh-ped-01/05-competencias-y-evaluacion.md), [`../../kh-ped-01/06-interoperabilidad-y-tecnologia.md`](../kh-ped-01/06-interoperabilidad-y-tecnologia.md)

---

## 1. Contexto y Decisiones Ratificadas (2026-12-01)

Con **Gate V2** (`KH-05 + KH-06 + KH-07`) validado y desplegado en producción sin ventas activas, el programa inicia **V3** comenzando por **`KH-08`** en `formacion_staging` bajo las siguientes definiciones aprobadas:

1. **Cadencia modular:** Planificar `ADR-006` e implementar **`KH-08`** por bloques secuenciales en staging (`KH-08.1 -> KH-08.2 -> KH-08.3`) antes de abrir `KH-09`.
2. **Decisión `D-PED-05` (*offline-first*):** **Diferida explícitamente.** No implementar sincronización *offline-first* (`IndexedDB` + sync `KH-PED-020`) en `KH-08` hasta medir la fricción real de conectividad en el Piloto 1. Todos los flujos de `KH-08` operan 100% en línea respetando diseño liviano móvil.
3. **Integración multi-repositorio (`KH-08.3`):** Autorizada la integración paralela en **`app_formacion`**, **`app_gallinero`** (`BioCorral` / `El Corral`) y **`app_espacios_plus`** (Configuradores y Guías), preservando sus suites de pruebas y convenciones individuales.
4. **Lineamientos preliminares `D-PED-06` para `KH-09`:**
   - Aprovechar el motor **`qdrant`** ya desplegado en el servidor para RAG contextual con **pre-filtro obligatorio por `AccessGrant` y `subject_key`** bajo tres modos pedagógicos no-resolutivos (*Tutor Socrático*, *Resistencia Calibrada*, *Copiloto de Aumentación*).
   - Emitir **Open Badges 3.0 (JSON-LD)** como complemento verificable sin reemplazar certificados PDF/QR.
   - Mantener trazabilidad `xAPI-ready` en PostgreSQL/Strapi **sin desplegar un LRS externo** por ahora.
   - Contemplar en `KH-09` lectura pedagógica agregada *read-only* de **Home Assistant (Granja)** si está disponible en el entorno.

---

## 2. Arquitectura de Datos Aditiva para `KH-08` (Strapi v5 + PostgreSQL)

Conservando las `6` colecciones de `ADR-001` más `coleccion-usuario` (`KH-04.5`) y `registro-editorial` (`KH-07`), se incorporan **3 colecciones aditivas** en `app_formacion/strapi` y extensiones compatibles sobre `entrega-practica`:

| Content Type Strapi | Tabla PostgreSQL | `draftAndPublish` | Propósito e Invariantes |
|---|---|---|---|
| `proyecto-usuario` | `proyectos_usuario` | `false` | Proyecto personal aplicado ligado a `subject_key` y `estudiante`; referencia opcional a `recurso-conocimiento` y `matricula`; ciclo configurable de seguimiento (`seguimiento_dias_json`: `[30, 60, 90]` default, `[15, 45, 90]`, `[30, 60, 120]`), registros `seguimiento_checks_json` (Transferencia Tier 7: `asistida`, `autonoma`, `no_transferida`) e `impacto_json` (Tier 8). |
| `hito-proyecto` | `hitos_proyecto` | `false` | Hitos privados dentro de un `proyecto-usuario` (`codigo`, `titulo`, `orden`, `estado`: `pendiente \| en_progreso \| completado`, `dia_objetivo`, `app_origen`, `external_ref`, `evidencia_entrega`). Titularidad heredada del `subject_key` del proyecto. |
| `evento-aprendizaje` | `eventos_aprendizaje` | `false` | Bitácora interna **append-only** compatible con **Actor–Verbo–Objeto–Resultado–Contexto (`xAPI-ready`)**. `event_id` UUIDv4 único, `actor_subject_key`, 10 verbos canónicos (`accessed`, `attempted`, `completed`, `diagnosed`, `logged_error`, `submitted_artifact`, `peer_reviewed`, `verified_field_check`, `transferred_followup`, `awarded_credential`), `result_json`, `context_json`. |

### Extensión Aditiva de `entrega-practica`
- Conserva `privacidad` por defecto en `privada_titular`.
- Se añaden campos opcionales:
  - `proyecto` (`manyToOne -> proyecto-usuario`), `hito` (`manyToOne -> hito-proyecto`).
  - `consentimiento_publicacion_at`, `consentimiento_revocado_at`, `autor_alias_publico`.
  - `revisiones_pares_json` (arreglo estructurado de revisiones entre pares bajo rúbrica de 4 niveles sin anular la autoridad de aprobación del facilitador para certificados).
  - Ampliación de `origen` enumerado incorporando `'espacios_plus'` junto a `'aula'`, `'iwagranja_app'`, `'presencial'`.

### Token Granular Strapi (`provision-staging-token.js`)
- `proyecto-usuario` y `hito-proyecto`: `find`, `findOne`, `create`, `update`, `delete`.
- `evento-aprendizaje`: únicamente `find`, `findOne`, `create` (**append-only**, sin `update` ni `delete` por principio mínimo de privilegio).

---

## 3. Reglas de Seguridad, Privacidad y Contratos (`KH-08`)

1. **Titularidad estricta por `subject_key`:** ningún endpoint de proyectos (`/api/mi-aprendizaje/proyectos`), consentimiento (`/api/mi-aprendizaje/evidencias/consentimiento`) ni eventos `xAPI` expone ni permite mutar registros de otro `subject_key` (`403 Forbidden`).
2. **Privacidad por defecto y revocación inmediata en portafolio (`AJ-10` / Ley 1581):**
   - Toda evidencia nace `privada_titular`. Solo aparece en el portafolio público (`/portafolio` o vista pública consultable) cuando `privacidad === 'publicable_autorizada'` o `'compartible_anonimizada'` **y** `consentimiento_revocado_at` es nulo o anterior a `consentimiento_publicacion_at`.
   - En `/portafolio` y en `/api/evidencias/[entregaId]/archivo`, los archivos privados del titular solo se exponen públicamente si el consentimiento vigente es explícitamente `'publicable_autorizada'` (`Cache-Control: no-store`); al revocar (`privada_titular`), el acceso público retorna inmediatamente `403`/`404` sin caché residual.
   - Nunca se expone correo electrónico, teléfono ni documento de identidad en vistas de portafolio público.
3. **Recomendador acotado (Regla École 42, `KH-PED-018`):**
   - El servicio de recomendaciones proyecta únicamente **entre 1 y 3 próximos pasos** derivados de relaciones `relacion-recurso` reales (`requires`, `complements`, `implements`, `used_in`, `part_of`), progreso/proyectos vigentes y `AccessGrant` activos, evitando listas saturadas.
4. **Separación LTEM sin métricas de vanidad (`KH-PED-019`):**
   - El tablero LTEM distingue explícitamente: Capa 1 Participación (Tier 1–2), Capa 2 Comprensión (Tier 3A/4A), Capa 4 Desempeño observable (Tier 6 rúbrica 4 niveles), Capa 5 Transferencia 30/60/90d (Tier 7), Capa 6 Impacto documentado (Tier 8).
5. **Integración HMAC multi-app (`KH-08.3`):**
   - Endpoint `POST /api/integrations/ecosistema/practice-event` autenticado con firma canónica HMAC-SHA256 (`timestamp.METHOD.pathAndQuery.sha256(body)`, ventana `±300s`), aceptando origen `iwagranja_app` (`FORMACION_IWAGRANJA_SSO_SECRET` / `FORMACION_ECOSISTEMA_HMAC_SECRET`) o `espacios_plus` (`FORMACION_ESPACIOS_HMAC_SECRET` / `FORMACION_RESERVAS_HMAC_SECRET`).
   - Idempotencia por `(origen, externalPracticeRef)` sobre `entrega-practica` / `hito-proyecto` y emisión automática de evento `xAPI-ready` (`verified_field_check`).
   - En `leccion.campo-10-pasos`, los enlaces a módulo externo resuelven el dominio según `marca_contexto` (`espacios_plus` -> `PUBLIC_ESPACIOS_URL`, `iwagranja` -> `PUBLIC_IWAGRANJA_URL`, etc.) en lugar de fijar `https://biocorral.iwage.co`.
   - Ruta QR unificada de estación física `/r/[slug]?ctx=qr&estacion=...` (junto con `/go/[slug]`) evalúa `visibilidad`: ficha liviana inmediata en `publico`/`preview`, o exige `AccessGrant` vigente en `solo_grant`, emitiendo evento `accessed`.

---

## 4. Consecuencias y Límites de Promoción

- **Solo Staging inicialmente (`AJ-05`):** Toda modificación de `KH-08` se prueba en `formacion_staging` (`127.0.0.1:4338`) más suites locales de `app_gallinero` y `app_espacios_plus`, sin tocar los contenedores productivos `formacion_web`, `formacion_strapi`, `gallinero_web` ni `espacios_plus_web` hasta validar el Gate `KH-08`.
- **Reversibilidad:** Todas las colecciones y campos de `KH-08` son 100% aditivos sobre PostgreSQL/Strapi sin alterar tablas ni contratos vigentes de V1/V2.
