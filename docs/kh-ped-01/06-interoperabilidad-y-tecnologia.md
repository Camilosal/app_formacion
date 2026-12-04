# 06 — Interoperabilidad, Tecnología y Protección de Derechos (`KH-PED-01`)

> [!IMPORTANT]
> **Estado:** `Propuesto — pendiente de aprobación` (cubre **Actividad 7**).  
> **Restricción crítica:** **No desplegar todavía un LRS independiente** ni sustituir el sistema actual de `certificado` (`PDF + QR + hash_integridad`). Toda evolución respeta [`../kh-00/CONTRATOS-API-VIGENTES.md`](../kh-00/CONTRATOS-API-VIGENTES.md) y `ADR-001`–`ADR-005`.

---

## 1. Vocabulario Canónico de Eventos de Aprendizaje (`xAPI-Ready`)

En lugar de adoptar SCORM (limitado a navegador online) o instalar un LRS pesado en V1/V2, `app_formacion` debe emitir internamente eventos estructurados con modelo **Actor–Verbo–Objeto–Resultado–Contexto** usando **`subject_key`** como identificador inmutable de actor (nunca email ni PK volátil):

| Verbo canónico (`verb_id`) | Significado en el Hub | Capa LTEM asociada | Entidad origen en `app_formacion` |
|---|---|---|---|
| `accessed` | Consulta ayuda inmediata / QR de estación / lección | Tier 1–2 (Participación / *Apply*) | Ruta `/r/[slug]?ctx=qr` o descarga `/api/assets/...` |
| `attempted` | Inicia diagnóstico *Pre-Lab* o simulación | Tier 3A / 5 | `leccion.quiz` / simulador |
| `completed` | Completa módulo, *Pre-Lab* o checklist | Tier 2 / 4A | `progreso-leccion` |
| `diagnosed` | Resuelve caso ramificado o barrera del entorno | Tier 4A / 5 | `leccion.quiz` / reto semanal |
| `logged_error` | Registra fallo real y corrección (EMT) en campo/taller | Tier 6 *(proceso)* | `entrega-practica` |
| `submitted_artifact` | Entrega prototipo/bitácora en `entrega-practica` | Tier 6 | `POST /api/aula/entregas` |
| `peer_reviewed` | Evalúa entrega de par mediante rúbrica de 4 niveles | Tier 6 | Módulo cohorte (`KH-05`/`KH-08`) |
| `verified_field_check` | Validación en aplicación operativa o presencial | Tier 6 | `app_gallinero` / `/operacion/asistencia` |
| `transferred_followup` | Registro de aplicación real en ventana 30/60/90d | Tier 7 (Transferencia) | Seguimiento post-misión (`KH-08`) |
| `awarded_credential` | Emisión de certificado / futura insignia verificable | Tier 6 (Aprobación) | `certificado` |

### Estructura JSON Conceptual del Evento Interno (`KH-08`)
```json
{
  "eventId": "uuid-v4-generado-en-origen",
  "occurredAt": "2026-11-28T14:20:00Z",
  "actorSubjectKey": "subj_...",
  "verb": "logged_error",
  "object": {
    "type": "recurso-conocimiento",
    "recursoId": "rec_...",
    "versionSemver": "1.0.0",
    "leccionSlug": "..."
  },
  "result": {
    "rubricTier": 3,
    "completed": true,
    "offlineCaptured": true
  },
  "context": {
    "marca": "iwage_meliponas",
    "edicionCodigo": "MELI-2027-01",
    "channel": "pwa_field",
    "grantOrigin": "pago_reservas"
  }
}
```

---

## 2. Compatibilidad Futura con xAPI y Criterios para Evaluar un LRS

- **Por qué no desplegar un LRS independiente ahora:** el volumen inicial (`0` estudiantes y `0` matrículas AS-IS) y las prioridades P0 de seguridad/outbox (`KH-01`–`KH-03`) hacen innecesario operar otro servicio con su propia base de datos, backups y monitoreo.
- **Cómo asegurar compatibilidad sin costo prematuro:** usar `eventId` UUIDv4, `actorSubjectKey`, semántica Actor–Verb–Object–Result–Context y registrar eventos relevantes en PostgreSQL (`eventos_aprendizaje` en `KH-08`, análogo al patrón auditable de `eventos_inbox`).
- **Disparadores objetivos para reevaluar un LRS externo/autohospedado (solo en `KH-09` o posterior):**
  1. Más de 3 aplicaciones externas emitiendo trazas de aprendizaje de forma concurrente.
  2. Necesidad formal de interoperabilidad institucional con SENA, universidades o aliados que consuman `PUT /xapi/statements` estándar.
  3. Volumen analítico que justifique desacople de lectura sin degradar la BD transaccional de Strapi/PostgreSQL.

---

## 3. Ruta de Evolución hacia Open Badges 3.0 (Sin Reemplazar Certificados Actuales)

- **Estado vigente (`KH-05` / `D-06`):** se conserva y fortalece el `certificado` actual (PDF + QR + `hash_integridad` verificable en `/verificar/[codigo]`), corrigiendo primero la consistencia horaria (`D-06`) y vinculándolo a la aprobación por rúbrica Tier 6.
- **Evolución en `KH-09` (sujeta a `D-PED-06`):** emitir como **complemento portable** un artefacto JSON-LD compatible con **Open Badges 3.0 (1EdTech / W3C Verifiable Credentials)** por cada `certificado` aprobado con rúbrica `Nivel >= 3`:
  - El JSON-LD referenciará únicamente el `codigo_verificacion`, las competencias validadas, criterios de rúbrica y un enlace a la evidencia pública **solo si el estudiante otorgó `privacidad = publicable_autorizada`**.
  - El PDF actual permanece vigente para impresión, trámites rurales y compatibilidad con usuarios sin billeteras digitales.

---

## 4. Sincronización Offline Idempotente (Flujo Único en `KH-08`)

Tal como advierte la investigación, xAPI por sí solo no resuelve el modo desconectado. Para el piloto técnico de **un único flujo crítico de campo** en `KH-08` (registro de bitácora con checklist, nota y foto comprimida), se especifica:

1. **Almacenamiento local acotado en cliente:** `IndexedDB` por `subject_key` autenticado con sesión vigente (limpieza automática al cerrar sesión explícitamente en dispositivos compartidos).
2. **Identificador de idempotencia en origen:** generación de `client_event_id` (UUIDv4) y `captured_at` en el instante exacto de captura offline en campo.
3. **Cola persistente con reintentos exponenciales:** al recuperar conectividad, envío vía `POST /api/aula/entregas/sync` con cabecera `Idempotency-Key: <client_event_id>`.
4. **Resolución en backend:** restricción `UNIQUE(subject_key, client_event_id)` en PostgreSQL reutilizando la disciplina de idempotencia dual de `KH-03`; si la entrega ya existe, responde `200 OK` idempotente sin duplicar archivos ni puntajes.
5. **Presupuesto de adjuntos:** compresión previa en navegador (máximo 1280px / ~350 KB por imagen) para no saturar enlaces móviles rurales.

---

## 5. Integraciones con Aplicaciones del Ecosistema (Fuente Única de Verdad)

| Sistema | Responsabilidad autoritativa (Fuente de Verdad) | Intercambio con `app_formacion` | Restricción invariante |
|---|---|---|---|
| **`app_formacion` (Strapi + Astro)** | Catálogo `KnowledgeResource`, versiones, ofertas, `AccessGrant`, progreso, `entrega-practica`, `certificado` | Proyecta recursos/biblioteca; expone webhooks HMAC y descargas privadas | No cobra directamente ni duplica usuarios de pagos. |
| **`app_reservas` (Mi Cuenta)** | Identidad unificada (`subject_key`), pagos, órdenes, cupos/agenda física, outbox `pago_eventos` | Envía `grant.activated` / `grant.revoked` vía HMAC; provee verificación/sesión | Única pasarela de comercio y reservas físicas. |
| **`app_gallinero` (BioCorral)** | Operación avícola/granja y prácticas operativas diarias | SSO HMAC `/api/escuela/sso`; envía `external_practice_ref` a `entrega-practica` | No administra catálogo ni concesiones comerciales. |
| **`app_espacios_plus`** | Configuradores 3D/métricos, cotizador, visitas técnicas | Enlaza desde configurador hacia guías/misiones y recibe tráfico contextual | Sus activos descargables viven privados en `app_formacion`. |
| **`app_iwage`** | Portal editorial e institucional (58 bitácoras) | Lee catálogo público retrocompatible `/api/public/programas` y `/recursos` | No almacena `AccessGrant` ni evidencias estudiantiles. |
| **`n8n` + Chatwoot/WhatsApp** | Orquestación asíncrona de avisos y micro-retos | Recibe webhooks HMAC y consulta elegibilidad antes de contactar | Canal no crítico; cero autoridad sobre pagos o accesos. |
| **Home Assistant (Granja Iwagé)** | Telemetría física y automatización de finca | *(Solo `KH-09`)* Lectura agregada/anonimizada para retos de trazabilidad | Nunca exponer credenciales ni control de actuadores desde el portal. |

---

## 6. Modos Pedagógicos de IA (`OECD 2026` + `Mursion`, Solo `KH-09`)

Siguiendo la advertencia de la OCDE (2026) contra herramientas de IA orientadas a entregar respuestas listas (*performance gains alongside learning losses*), cualquier capacidad de IA que se evalúe en **`KH-09`** queda restringida a **tres modos orientados al proceso**:

1. **Tutor Socrático:** responde con preguntas guía, pistas graduales y contra-ejemplos; tiene **prohibido** redactar el entregable completo del estudiante.
2. **Simulador de Resistencia Calibrada (patrón Mursion):** adopta roles realistas que no ceden fácilmente (ej. curaduría evaluando norma NSR-10, cliente cuestionando presupuesto o auditor de trazabilidad de miel) y cierra siempre con feedback *feed-forward*.
3. **Copiloto en Modo Aumentación para Facilitadores:** agrupa errores recurrentes (EMT) de una cohorte para ayudar al facilitador humano a preparar la clínica de obstáculos; nunca toma decisiones automáticas de aprobación o revocación.

---

## 7. Derechos de Acceso, Privacidad y Seguridad (`AccessGrant` + Ley 1581)

1. **Pre-filtro obligatorio por `AccessGrant` y `version_scope`:** toda consulta de asistente IA, envío de micro-retos por WhatsApp, acceso por QR de estación privada o lectura de documentación en biblioteca debe validar previamente `AccessGrant.estado == "activo"`, vigencia temporal y alcance `semver` mediante `subject_key`. Ningún índice vectorial o cache compartida puede mezclar contenido `solo_grant` entre usuarios sin concesión válida.
2. **Evidencias privadas por defecto (`AJ-10`):** toda fila de `entrega-practica` nace con `privacidad = privada_titular`. Solo pasa a portafolio abierto o ejemplo comunitario tras consentimiento explícito, granular y revocable (`publicable_autorizada`), almacenando archivos en `/app/private-files/evidencias/<subjectKey>/<entregaId>/`.
3. **Protección de datos en Colombia (Ley 1581 de 2012):** consentimiento informado separado para (a) cuenta/servicio formativo, (b) mensajería espaciada por WhatsApp y (c) publicación voluntaria en portafolio abierto; anonimización obligatoria en tableros de impacto agregados.
