# Vocabulario Canónico y Estados Normalizados (v0.2.1 — KH-00R.1)

Este documento fija la equivalencia exacta entre el **inventario editorial**, los **esquemas Strapi v5 (`snake_case`)**, los **contratos API JSON** y las **etiquetas visibles en Frontend**, incorporando los ajustes de `AJ-01`, `AJ-02`, `AJ-06`, `AJ-07` y `AJ-12`.

---

## 1. Tipos de Recurso (`tipo_recurso` / `resourceType`)

| Valor Strapi (`recurso-conocimiento.tipo_recurso`) | Valor API (`resourceType`) | Etiqueta UI (`es-CO`) | CTA Pre-adquisición | CTA Post-adquisición | Equivalencia AS-IS (`programa.modalidad`) |
|---|---|---|---|---|---|
| `curso` | `curso` | Curso online | `Inscribirme` | `Entrar al aula` | `curso_asincrono` |
| `programa_ruta` | `programa_ruta` | Ruta aplicada | `Iniciar ruta` | `Continuar ruta` | `microleccion_ruta` (multi-módulo) |
| `microleccion` | `microleccion` | Microlección | `Consultar microlección` | `Abrir lección` | `microleccion_ruta` (1 lección) |
| `guia` | `guia` | Guía técnica | `Obtener guía` | `Descargar / Consultar` | `guia_kit` (guía) |
| `protocolo` | `protocolo` | Ficha / Protocolo | `Consultar protocolo` | `Descargar protocolo` | `guia_kit` / `microleccion_ruta` (protocolo) |
| `formato` | `formato` | Formato / Plantilla | `Obtener plantilla` | `Descargar plantilla` | `guia_kit` (plantilla) |
| `plano` | `plano` | Plano constructivo | `Adquirir planos` | `Descargar planos` | `guia_kit` (plano) |
| `kit_tecnico` | `kit_tecnico` | Kit técnico | `Adquirir kit` | `Descargar kit` | `guia_kit` (kit / pack) |
| `taller` | `taller` | Taller presencial | `Consultar fechas y reservar` | `Ver reserva y materiales` | `taller_presencial` |
| `evento` | `evento` | Evento / Jornada | `Registrarme` | `Ver entrada y agenda` | `cohorte_hibrida` / nuevo |
| `actividad` | `actividad` | Actividad práctica | `Participar` | `Ver instrucciones` | Nuevo (V2/V3) |

---

## 2. Dimensiones Independientes: Producción, Publicación, Madurez y Disponibilidad Comercial (`AJ-06`, `AJ-12`)

- **Regla estricta:** Mantener separados los estados de producción de activos, publicación editorial, madurez técnica y disponibilidad comercial.

| Dimensión | Valores Canónicos | Significado operativo |
|---|---|---|
| `estado_produccion` *(gestión operativa de activos, `AJ-12`)* | `identificado`, `en_recuperacion`, `en_produccion`, `en_revision_tecnica`, `en_revision_editorial`, `preparado`, `publicado`, `en_actualizacion`, `retirado` | Seguimiento de empaquetamiento de activos reales antes de habilitar distribución |
| `estado_editorial` *(en `recurso-conocimiento`)* | `borrador`, `revision_tecnica`, `revision_editorial`, `publicado`, `en_actualizacion`, `archivado`, `retirado` | Ciclo editorial del recurso. `archivado`/`retirado` **no revoca** `AccessGrant` previos |
| `madurez_tecnica` *(en `recurso-conocimiento`)* | `experimental`, `preliminar`, `revisado`, `validado`, `consolidado` | Respaldo experimental/productivo; nunca se mezcla con estado de publicación |
| `disponibilidad_comercial` *(en `oferta-comercial`)* | `disponible`, `agotada`, `pausada`, `retirada` *(y `preventa` reservado, **deshabilitado en V1**)* | Controla si la oferta admite nuevas adquisiciones, siempre validado en backend junto con `release_readiness` |

### 2.1 Estados visibles cuando una ficha publicada no cumple `release_readiness` (`AJ-06`)
Una ficha puede permanecer publicada de forma informativa aunque no pueda adquirirse todavía; la UI mostrará explícitamente uno de los tres avisos según el caso:
- **`Próximamente`** (recurso en producción / Ola 1–2 sin versión final publicada).
- **`En preparación`** (recurso en revisión técnica o con activos pendientes de validación).
- **`Temporalmente no disponible`** (oferta pausada, sin cupos vigentes en ediciones o bloqueo operativo temporal).

*(Nota sobre `preventa`: se conserva como valor futuro del enum comercial para no requerir migración destructiva después, pero su activación queda **prohibida en V1**).*

### 2.2 Modalidad de Entrega (`modalidad_entrega` / `deliveryModality`) y Nivel (`nivel`)
- **`modalidad_entrega`:** `descargable`, `asincrono`, `presencial`, `hibrido`, `sincronico`, `interactivo`.
- **`nivel`:** `basico` ("Introductorio / Básico"), `intermedio` ("Intermedio"), `avanzado` ("Avanzado / Especializado"), `todos` ("Todos los niveles").

### 2.3 Licencias de Uso (`licencia_tipo` / `licenseType`)
- `abierta_cc_by` ("Abierta CC BY 4.0")
- `abierta_cc_by_nc_sa` ("Abierta CC BY-NC-SA 4.0")
- `uso_personal_no_redistribuible` ("Uso personal / productivo — sin redistribución")
- `uso_comercial_proyecto` ("Uso en proyecto propio / obra — sin reventa de archivos")
- `institucional` ("Licencia institucional / organizacional")

---

## 3. `AccessGrant` (`concesiones_acceso`), Cardinalidad `N:1` y Políticas de Versión (`AJ-02`, `AJ-07`)

- **Cardinalidad con `matricula`:** **`N:1` opcional** (`concesion-acceso -> matricula`). Una concesión puede existir sin matrícula; una matrícula puede estar respaldada por múltiples concesiones independientes.

| Estado Strapi (`concesion-acceso.estado`) | Estado API (`grantStatus`) | Equivalencia Legacy `matricula.estado` | ¿Autoriza descarga privada? | ¿Autoriza aula? |
|---|---|---|---|---|
| `pendiente` | `pending` | `pendiente_pago` | No (`403`) | No |
| `activo` | `active` | `activa` / `completada` | **Sí** (sujeto a `version_scope` + `version_inicial` + vigencia) | **Sí** |
| `expirado` | `expired` | `expirada` | No (`403`) | No |
| `suspendido` | `suspended` | `en_revision` | No (`403`) | No |
| `revocado` | `revoked` | `revocada` | No (`403`) | No |

### 3.1 Políticas de Acceso por Versión (`version_scope`, `AJ-07`)
Toda evaluación usa comparación **semver** (`major.minor.patch`), nunca orden lexicográfico de cadenas, y respeta el snapshot inmutable (`version_inicial`, `version_scope`, `licencia_snapshot`, `expira_at`) congelado al momento de la adquisición:

| Política (`version_scope`) | Regla exacta | Ejemplo (adquiriendo `1.2.0`) |
|---|---|---|
| `fixed_version` | Acceso exclusivamente a `version_inicial` (`1.2.0`) | `1.0.0` No · `1.1.0` No · `1.2.0` **Sí** · `1.2.1` No · `1.3.0` No · `2.0.0` No |
| `minor_updates` | Acceso a `version_inicial` y versiones **posteriores** de la **misma versión mayor** (`>= 1.2.0` y `< 2.0.0`) | `1.0.0` No · `1.1.0` No · `1.2.0` **Sí** · `1.2.1` **Sí** · `1.3.0` **Sí** · `2.0.0` No |
| `all_versions` | Acceso a todas las versiones publicadas autorizadas mientras la concesión esté `activo` | Todas las publicadas vigentes **Sí** |
| `time_boxed` | Acceso únicamente dentro de la ventana temporal (`otorgado_at`..`expira_at`), aplicando el alcance de versiones congelado (`version_scope_base`: `fixed_version \| minor_updates \| all_versions`) | Evalúa ventana temporal **y** `version_scope_base` |

*(Las excepciones que habiliten versiones anteriores a `version_inicial` deben quedar expresamente declaradas en la licencia del recurso).*

### 3.2 Orígenes de Concesión (`origen_activacion` / `grantOrigin`)
`abierto_publico`, `gratis`, `pago_reservas`, `suscripcion_iwagranja`, `codigo_bono`, `beca_admin`, `paquete`.

---

## 4. Estados de Versiones, Activos, Ediciones, Evidencias y Relaciones

| Entidad Strapi | Campo | Valores Canónicos Normalizados |
|---|---|---|
| `version-recurso` | `estado` | `borrador`, `publicada`, `archivada` *(retiro comercial != archivado editorial != revocación por seguridad)* |
| `activo-conocimiento` | `visibilidad` | `publico`, `preview`, `solo_grant` |
| `activo-conocimiento` | `storage_driver` | `private_fs`, `external_url` *(prohibido `public_uploads` para `solo_grant`)* |
| `relacion-recurso` | `tipo_relacion` | `part_of`, `requires`, `complements`, `derived_from`, `implements`, `supersedes`, `used_in`, `validated_by`, `related_to` |
| `edicion-cohorte` | `tipo_evento` | `taller`, `cohorte`, `evento`, `jornada`, `actividad` |
| `edicion-cohorte` | `estado` | `abierta`, `llena`, `en_curso`, `finalizada`, `cancelada` |
| `entrega-practica` | `privacidad` | `privada_titular` *(por defecto)*, `compartible_anonimizada`, `publicable_autorizada` |
| `entrega-practica` | `estado_revision` | `pendiente`, `aprobada`, `ajustes_solicitados` |
| `evento-inbox` | `estado` | `procesado`, `ignorado_duplicado`, `revision`, `fallido` |
| `pago-evento` *(en `app_reservas`)* | `delivery_status` | `pending`, `delivered`, `review`, `exhausted` |

---

## 5. Áreas Temáticas (`CATEGORIAS_MARKETPLACE`)

1. `agroecologia-meliponicultura` — Agroecología, Granja y Abejas Nativas
2. `arquitectura-mobiliario-espacios` — Arquitectura Ligera, Mobiliario y Hábitat
3. `cafe-gastronomia-origen` — Café de Especialidad y Saberes de Origen
4. `turismo-hospitalidad-naturaleza` — Turismo Regenerativo, Naturaleza y Hospitalidad
5. `tierras-finanzas-gestion-rural` — Tierras, Finanzas y Gestión de Proyectos
6. `tecnologia-ia-sistemas` — Tecnología Consciente, IA y Sistemas Digitales

---

## 6. Actores, Roles y Momentos del Recorrido (`KH-10`)

Tres ejes distintos: identidad de aliado (`ROLES_ALIADO`), audiencia del recurso (`ACTORES_OBJETIVO`) y momento del recorrido (`STAGES_JOURNEY`). No se excluyen entre sí: `ACTORES_OBJETIVO` contiene los cuatro valores de `ROLES_ALIADO` y añade `cliente`. Ninguno de los tres es `contextos_uso` (situación física) ni `momentos_necesidad` (necesidad puntual).

### ROLES_ALIADO

Funciones **acumulables** de una persona natural o jurídica sobre un activo. No son tipos excluyentes. Fuente de verdad: `app_reservas` → `aliado.roles`.

- `titular` — dueño del activo (predio, alojamiento, tierra). Decide objetivos y calendario de uso propio.
- `operador` — gestiona calendario, tarifas, liquidaciones y facturación. Puede no ser el dueño.
- `anfitrion_guia` — entrega la experiencia en persona.
- `proveedor` — suministra insumos a una marca de operación propia (Café, Meliponario, Granja).

No confundir con los 9 roles editoriales de `kh-governance-core.mjs` (permisos RBAC en Studio) ni con `session.rol === 'aliado'` del claim SSO (tipo de sesión). Los tres vocabularios conviven; ver `ADR-008` §2.

### ACTORES_OBJETIVO

Audiencia declarada de un recurso formativo (`recurso-conocimiento.actores_objetivo`). Lista validada; vacío = recurso sin audiencia declarada, visible solo desde la vitrina de marca.

- `cliente` — actor de demanda.
- `titular`, `operador`, `anfitrion_guia`, `proveedor` — los cuatro de la lista anterior.

`cliente` **no** es un rol de `aliado`: ya existe en Reservas como usuario del portal. Los otros cuatro son exactamente `ROLES_ALIADO`: este catálogo lo amplía, no lo reemplaza. Un recurso puede declarar varios. El núcleo transversal declara los cuatro de oferta.

### STAGES_JOURNEY

Momento del recorrido del actor. Promoción de `stage_key` — hoy atrapado en `microleccion-contextual` — a catálogo normativo reutilizable.

- `tramo_inicio` — empezar algo nuevo.
- `tramo_operacion` — sostener el día a día.
- `tramo_decisiones` — decidir con datos (precio, temporada, escala).
- `tramo_colectivo` — articularse con otros (red, marca, comunidad).
- `tramo_continuidad` — heredar, renovar, cerrar.

Ortogonal a `momentos_necesidad` (`nuevo`/`mas`/`aplicar`/`cambiar`/`resolver`), que es necesidad puntual y no posición en un recorrido.

---

## 7. Anclas de Sitio (`KH-10`)

### ANCLAS_SITIO

Página de `app_iwage` donde un recurso formativo resuelve una necesidad. Clave = `marca/seccion`.

Reglas: una clave por página de lista o de rol; **nunca** rutas con parámetro dinámico (`hospeda/alojamientos/[slug]` no es ancla, `hospeda/alojamientos` sí). Lista validada en backend: una clave inexistente es error de validación, no un valor ignorado. Vacío = sin ancla, visible solo desde la vitrina de marca.

| Marca | Claves |
|---|---|
| Hospeda | `hospeda/propietarios` · `hospeda/propietarios/modelo-alianzas` · `hospeda/propietarios/valoracion` · `hospeda/alojamientos` · `hospeda/ayuda` |
| Naturaleza | `naturaleza/se-anfitrion` · `naturaleza/anfitriones` · `naturaleza/experiencias` · `naturaleza/programas` · `naturaleza/ayuda` |
| Tierras | `tierras/comprar` · `tierras/vender` · `tierras/vender/recursos` · `tierras/protocolo-vap` · `tierras/territorio` · `tierras/lab` · `tierras/propiedades` |
| Café | `cafe/proveedores` · `cafe/menu` · `cafe/visitantes` · `cafe/recetas` |
| Meliponario | `meliponas/polinizacion` · `meliponas/tienda` · `meliponas/proyectos` |
| Granja | `granja/visitas` · `granja/servicios` · `granja/subsistemas` · `granja/tienda` |

28 claves verificadas contra el árbol de rutas de `app_iwage`. `meliponas/trazabilidad` **no** figura: no existe como página y el diseño declara "cero URLs nuevas".

Línea de reparto: **obligación → `/ayuda` del sitio; competencia y kit → formación.** Las reglas citables y que cambian con política (las 12 de `REGLAS_PROPIETARIO_DOC`, umbrales del escalafón, políticas de cancelación) permanecen en `app_iwage/src/data/*-recursos.ts` y no se convierten en anclas.
