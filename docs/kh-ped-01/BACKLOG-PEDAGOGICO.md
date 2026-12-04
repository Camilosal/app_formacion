# BACKLOG-PEDAGOGICO — Backlog Complementario `KH-PED-01`

> [!IMPORTANT]
> **Estado:** `Propuesto — pendiente de aprobación` (todas las historias aquí listadas están pendientes de priorización formal).  
> **Regla estricta:** **Ningún ítem pertenece a `KH-01`.** Este backlog complementa al [`../kh-00/BACKLOG-KH-01-DETALLADO.md`](../kh-00/BACKLOG-KH-01-DETALLADO.md) y al Roadmap [`../kh-00/ROADMAP.md`](../kh-00/ROADMAP.md) desde `Editorial/Operativo` y `KH-02` hasta `KH-09`.

---

## 1. Historias Complementarias Priorizadas (`KH-PED-001` a `KH-PED-024`)

### 1.1 Frente Editorial / Operativo y Taxonomía Temprana (`KH-02`–`KH-04` sin bloquear V1)

| ID | Título | Clasificación | Prioridad | Destino | Dependencias | Esfuerzo | Criterios de aceptación verificables | Estado |
|---|---|---|---|---|---|---|---|---|
| `KH-PED-001` | Compuerta Editorial Pedagógica (Action Mapping, sin VAK, CLT <=7 ítems) | **Imprescindible** | P1 | Editorial / Olas 1–3 | `D-PED-01` | XS | Checklist de 8 puntos aplicado a 100% de guías/PDFs nuevos; 0 menciones a VAK o neuromitos sin respaldo. | `Propuesto` |
| `KH-PED-002` | Normalización editorial "Espacios Plus sin promesas neuro" | **Imprescindible** | P1 | Editorial / Ola 1–2 | `D-PED-01` | XS | Recursos de diseño espacial sustituyen afirmaciones neuro infundadas por variables medibles (luz, orden, acústica, ergonomía). | `Propuesto` |
| `KH-PED-003` | Incorporar 5 metadatos taxonómicos ligeros en `recurso-conocimiento` | **Imprescindible** | P1 | `KH-02` | `Gate KH-01` + `D-PED-02` | XS | `momentos_necesidad`, `contextos_uso`, `objetivos_aplicacion_json`, `competencias_tags_json`, `modalidad_ayuda_inmediata` opcionales en Strapi; backfill 43/43 intacto. | `Propuesto` |
| `KH-PED-004` | Filtro dual en `/explorar`: Ayuda inmediata (*Aplicar/Resolver*) vs Ruta/Misión (*Nuevo/Más*) | **Imprescindible** | P2 | `KH-04` *(post-core o mejora UX)* | `KH-PED-003` | XS | Catálogo mantiene compra unitaria intacta y permite filtrar por momento de necesidad y contexto físico sin romper `Gate V1`. | `Propuesto` |
| `KH-PED-005` | Presupuesto mobile-first liviano en vistas de lección/ficha (WCAG AA, toque >=44px) | **Imprescindible** | P1 | `KH-04` / UX base | — | S | Vistas HTML de ficha <=150 KB sin media pesada, contraste AA y usabilidad probada en ancho 360px. | `Propuesto` |

### 1.2 Frente Piloto Pedagógico 1 (*Sistemas Vivos y Trazabilidad — Granja/Meliponas*, Independiente de `KH-04`)

| ID | Título | Clasificación | Prioridad | Destino | Dependencias | Esfuerzo | Criterios de aceptación verificables | Estado |
|---|---|---|---|---|---|---|---|---|
| `KH-PED-006` | Empaquetar Misión Piloto 1 (Reto + Pre-Lab + Bioseguridad + Rúbrica 4N) | **Experimental** | P1 | Piloto 1 *(Operativo)* | `D-PED-03`, `KH-PED-001` | S | Misión estructurada de 4 semanas lista con 12–18 cupos, equipos de 3–4 pax y guía de seguridad en Granja/Meliponario. | `Propuesto` |
| `KH-PED-007` | Producción e instalación física de 6–8 QR de estación en Granja/Meliponario | **Experimental** | P1 | Piloto 1 *(Operativo)* | `KH-PED-006` | XS | Placas laminadas apuntan a fichas móviles livianas (<=7 ítems) accesibles en <=2 toques. | `Propuesto` |
| `KH-PED-008` | Flujo WhatsApp no crítico de activación y recuperación espaciada (días 7, 21, 30, 60, 90) | **Experimental** | P2 | Piloto 1 (`n8n`/Chatwoot) | `D-PED-03` + opt-in Ley 1581 | S | Secuencia automática con `STOP` funcional; >=60% respuesta sin usar plataformas externas pagas. | `Propuesto` |
| `KH-PED-009` | Informe de validación de hipótesis `H-PED-1..5` y transferencia Tier 7 (día 90) | **Experimental** | P1 | Post-Piloto 1 | `KH-PED-006`..`008` | S | Reporte empírico con tasa de transferencia verificada, lecciones de fricción offline y decisión `go/pivot` para `KH-05`/`KH-08`. | `Propuesto` |

### 1.3 Evolución V2 (`KH-05`, `KH-06`, `KH-07`)

| ID | Título | Clasificación | Prioridad | Destino | Dependencias | Esfuerzo | Criterios de aceptación verificables | Estado |
|---|---|---|---|---|---|---|---|---|
| `KH-PED-010` | Compositor de Misiones Vivas y reutilización de recursos canónicos en Studio modular | **Imprescindible** | P1 | `KH-05` | `Gate V1` + `KH-PED-003` | M | Unifica 8 rutas duplicadas BioCorral mediante `relacion-recurso`; soporta Sprints, *Pre-Lab* y artefacto sin nuevas colecciones paralelas. | `Propuesto` |
| `KH-PED-011` | Generalización multi-marca de componente `leccion.campo-10-pasos` + bloque EMT | **Imprescindible** | P1 | `KH-05` | `Gate V1` | S | Mantiene retrocompatibilidad con 16 lecciones existentes y habilita práctica + error típico en Espacios Plus, Café, Meliponas y Tierras. | `Propuesto` |
| `KH-PED-012` | Rúbricas de 4 niveles y reflexión metacognitiva en `entrega-practica` | **Imprescindible** | P1 | `KH-05` | `Gate V1` + `D-PED-04` | S | `entrega-practica` registra puntaje 1–4 en 4 dimensiones, feedback accionable y reflexión individual anti-*free-riding*. | `Propuesto` |
| `KH-PED-013` | Conciliación competencias + horas reales + requisitos Tier 6 en `certificado` (`D-06`) | **Imprescindible** | P1 | `KH-05` | `D-06`, `KH-PED-012` | S | Ningún programa emite certificado sin cumplir mínimo Nivel 3 en ejecución y horas verificables conciliadas. | `Propuesto` |
| `KH-PED-014` | Compuerta *Pre-Lab* móvil y grupos de 3–4 personas sobre `edicion-cohorte` / `matricula` | **Imprescindible** | P1 | `KH-06` | `Gate V1` + `D-PED-04` | M | Bloquea asistencia presencial hasta superar `Pre-Lab` sin VAK; registra equipo en `matricula.metadata`; alerta de inactividad día 10. | `Propuesto` |
| `KH-PED-015` | Resolver unificado de QR de estación físico `/r/[slug]?ctx=qr` con control `AccessGrant` | **Imprescindible** | P1 | `KH-06` | `KH-03`, `Gate V1` | S | Respeta `visibilidad` (`publico`, `preview`, `solo_grant`) sin chocar con `matricula.qr_token` ni `/verificar/[codigo]`. | `Propuesto` |
| `KH-PED-016` | Integración de Compuerta Pedagógica en flujo editorial multi-marca (`KH-07`) | **Imprescindible** | P2 | `KH-07` | `KH-05`, `KH-PED-001` | S | Bloquea transición `revision_editorial -> publicado` si faltan criterios de *Action Mapping*, anti-VAK o seguridad física. | `Propuesto` |
| `KH-PED-017` | Enlace bidireccional contextual entre guías Espacios Plus y configuradores / visitas | **Experimental** | P2 | `KH-06` / `KH-08` | `KH-PED-015` | S | Prepara terreno para Piloto Pedagógico 2 (*Evolución espacial*) una vez exista Ola 1/2 de activos reales. | `Propuesto` |

### 1.4 Evolución V3 (`KH-08`, `KH-09`)

| ID | Título | Clasificación | Prioridad | Destino | Dependencias | Esfuerzo | Criterios de aceptación verificables | Estado |
|---|---|---|---|---|---|---|---|---|
| `KH-PED-018` | Grafo visual acotado (máx. 1–3 rutas desbloqueadas) sobre `relacion-recurso` | **Imprescindible** *(V3)* | P2 | `KH-08` | `KH-05`, `KH-PED-003` | M | Recomienda 1–3 pasos según diagnóstico y `/mi-aprendizaje`; nunca expone >3 opciones primarias simultáneas (regla École 42). | `Propuesto` |
| `KH-PED-019` | Seguimiento automatizado configurable 30/60/90d + tablero LTEM (Tiers 1–7) | **Experimental** | P2 | `KH-08` | `KH-PED-009`, `KH-PED-012` | M | Separa métricas UX (Tier 1–2) de desempeño (Tier 6) y transferencia triangulada (Tier 7); prohíbe vanidad. | `Propuesto` |
| `KH-PED-020` | Piloto técnico *offline-first* en 1 flujo único de bitácora (`IndexedDB` + sync idempotente) | **Experimental** | P2 | `KH-08` | `D-PED-05` + evidencia Piloto 1 | L | Captura offline con UUIDv4 y fotos comprimidas; `UNIQUE(subject_key, client_event_id)` impide duplicados tras reintentos. | `Propuesto` |
| `KH-PED-021` | Registro interno de eventos `xAPI-ready` en PostgreSQL + Portafolio Abierto revocable | **Imprescindible** *(V3)* | P2 | `KH-08` | `Gate V2` + `AJ-10` | M | Vocabulario estándar por `subject_key`; `entrega-practica` solo se publica con consentimiento explícito revocable. | `Propuesto` |
| `KH-PED-022` | Mediación cultural, *Peer Mentors*, doble convocatoria y gamificación *White Hat* | **Futuro** | P3 | `KH-09` | `Gate V2` + `KH-PED-021` | M | Escalera de participación periférica legítima (90-9-1); hitos colaborativos sin rachas punitivas ni *pointsification*. | `Propuesto` |
| `KH-PED-023` | Emisión complementaria **Open Badges 3.0** (JSON-LD) + evaluación de LRS | **Futuro** | P3 | `KH-09` | `D-PED-06`, `KH-PED-013`, `KH-PED-021` | M | Credencial verificable vinculada a rúbrica Tier 6 sin retirar PDFs; LRS independiente solo si supera umbral multi-app. | `Propuesto` |
| `KH-PED-024` | Modos IA (*Tutor Socrático*, *Resistencia Calibrada*, *Aumentación*) + lectura HA + alianzas Tolima | **Futuro / Condicionada** | P3 | `KH-09` | `D-PED-06` + `AccessGrant` pre-filtro | L | Cero fuga entre concesiones; IA bloquea entregar soluciones completas; enlaces con Tecnoparque SENA Tolima / CCI documentados. | `Propuesto` |

---

## 2. Matriz de Trazabilidad Final (`Actividades 1–9` -> `Entregables` -> `Decisiones`)

| Actividad requerida en `KH-PED-01` | Documento principal | Historias clave en Backlog | Decisión de aprobación vinculada |
|---|---|---|---|
| **1. Análisis de brechas** (6 categorías) | [`02-benchmark-y-evidencia.md`](./02-benchmark-y-evidencia.md) | `KH-PED-001`..`024` | `README.md` (`D-PED-01`..`06`) |
| **2. Taxonomía del conocimiento (`KH-02`)** | [`03-modelo-misiones-vivas.md`](./03-modelo-misiones-vivas.md) | `KH-PED-003`, `KH-PED-004` | **`D-PED-02`** |
| **3. Modelo de Misiones Vivas** | [`03-modelo-misiones-vivas.md`](./03-modelo-misiones-vivas.md) | `KH-PED-010`..`014`, `KH-PED-018` | **`D-PED-04`** |
| **4. Experiencia phygital** (8 componentes) | [`04-experiencia-phygital.md`](./04-experiencia-phygital.md) | `KH-PED-005`, `007`, `008`, `015`, `017`, `020` | **`D-PED-03`**, **`D-PED-05`** |
| **5. Arquitectura pedagógica** (10 criterios + sin VAK) | [`01-fundamentos-pedagogicos.md`](./01-fundamentos-pedagogicos.md) | `KH-PED-001`, `002`, `011`, `016` | **`D-PED-01`** |
| **6. Evaluación (LTEM + 4N + 30/60/90d)** | [`05-competencias-y-evaluacion.md`](./05-competencias-y-evaluacion.md) | `KH-PED-012`, `013`, `019` | **`D-PED-04`** |
| **7. Interoperabilidad, xAPI, OB3, IA, privacidad** | [`06-interoperabilidad-y-tecnologia.md`](./06-interoperabilidad-y-tecnologia.md) | `KH-PED-020`, `021`, `023`, `024` | **`D-PED-05`**, **`D-PED-06`** |
| **8. Piloto pedagógico independiente de `KH-04`** | [`07-pilotos-experimentales.md`](./07-pilotos-experimentales.md) | `KH-PED-006`..`009` | **`D-PED-03`** |
| **9. Reconciliación del roadmap (`KH-02`–`KH-09`)** | [`08-impacto-en-roadmap.md`](./08-impacto-en-roadmap.md) | Todas (`0` historias en `KH-01`) | `README.md` (`D-PED-01`..`06`) |
