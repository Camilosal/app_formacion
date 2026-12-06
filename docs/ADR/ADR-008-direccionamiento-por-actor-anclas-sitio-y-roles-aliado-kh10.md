# ADR-008: Direccionamiento de Contenido por Actor, Anclas de Sitio y Roles Funcionales de Aliado (`V4 / KH-10`)

- **Estado:** Aprobado por dirección en chat el `2026-12-04` (alcance exclusivo: staging). `AJ-03` satisfecho: autoriza `KH-10.1`, `KH-10.2` y `KH-10.3`. `KH-10.4` queda fuera (cada marca con su propio ciclo spec → plan).
- **Fecha:** `2026-12-04`
- **Épica propuesta:** `KH-10` (`KH-10.1` Roles funcionales en `app_reservas`, `KH-10.2` Actor y anclas en `app_formacion`, `KH-10.3` Vinculación página→recurso en `app_iwage`, `KH-10.4` Producción de contenido por marca)
- **Referencias:** [`PLAN-MAESTRO.md`](../kh-00/PLAN-MAESTRO.md), [`ROADMAP.md`](../kh-00/ROADMAP.md) (termina en `KH-09`), [`VOCABULARIO-Y-ESTADOS.md`](../kh-00/VOCABULARIO-Y-ESTADOS.md), [`CONTRATOS-API-VIGENTES.md`](../kh-00/CONTRATOS-API-VIGENTES.md), [`ADR-001`](./ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md), [`ADR-007`](./ADR-007-red-aliados-comunidad-open-badges-e-ia-segura-kh09.md), y el diseño origen: `app_iwage/docs/superpowers/specs/2026-12-04-contenido-formativo-actores-iwage-design.md`

---

## 1. Contexto y Problema

`Gate V3` (`KH-09`) cerró el `2026-12-02` con 42 recursos publicados y piloto de 5 ofertas activas. La plataforma sabe **qué** recurso existe, **de qué marca** es y **quién** lo produjo — pero no **para quién** es.

- `VOCABULARIO-Y-ESTADOS.md` no define ninguna dimensión de audiencia, actor o destinatario.
- `/api/public/recursos` filtra solo por `marca` y `categoria`.
- El sitio Iwagé enlaza a formación únicamente por marca (5 páginas + footer), sin ancla página→recurso.
- Consecuencia operativa: un propietario que opera `iwage_hospeda` e `iwage_naturaleza` no puede recibir su contenido sin recibir el de otras marcas, y un comprador ve los mismos recursos que un aliado.

### Decisiones ratificadas con dirección (`2026-12-04`)

1. **Repositorio único formativo:** todo el contenido formativo reposa en `app_formacion` y se vincula desde cada página de `app_iwage`. No se crean cuerpos formativos en el sitio.
2. **Doble vitrina sin integración nueva:** el contenido de aliados aparece también en el portal de reservas usando el puente SSO y el outbox de matrícula ya vigentes desde `KH-09` y `KH-03`.
3. **Bloques separados por marca:** `iwage_naturaleza` e `iwage_hospeda` comparten propietario pero redactan tarifa, agenda y reseñas por separado. El núcleo transversal se redacta una sola vez.
4. **Roles funcionales en `app_reservas`:** el actor se define en `aliado` (fuente de verdad operativa) y `app_formacion` lo consume.
5. **Reseñas de Hospeda bloqueadas:** no se redactan hasta existir la entidad `reseña` y el flujo post-estadía. Se declaran como dependencia, no se omiten.
6. **Ancla como campo explícito:** la vinculación se modela en campos nuevos de `recurso-conocimiento`, no dentro del JSON libre de `contextos_uso`.
7. **Línea de reparto:** obligación → `/ayuda` del sitio; competencia y kit → formación.

---

## 2. Regla de No Colisión de Roles (obligatoria)

Existen **tres** vocabularios de "rol" y este ADR **no** los unifica ni reutiliza sus nombres:

| Vocabulario | Dueño | Qué modela | Estado |
|---|---|---|---|
| 9 roles editoriales (`autor_productor`, `director_marca`, …) en `kh-governance-core.mjs` | `app_formacion` | **Permisos RBAC** en Studio por `marca-origen` (`KH-07`, `KH-09.1`) | Vigente, intocable |
| `session.rol === 'aliado'` y `studioScope.role` en el claim SSO HMAC | `app_reservas` | **Tipo de sesión** para decidir el alcance del puente SSO (`ADR-007` §2.3) | Vigente, intocable |
| **`ROLES_ALIADO`** (nuevo) | `app_reservas` | **Función empresarial del actor** en la operación: qué hace con el activo | Se propone aquí |

`ROLES_ALIADO` se almacena en un campo distinto (`roles`, no `rol` ni `tipo`) y se expone a formación bajo un nombre distinto (`actores_objetivo` en el recurso, `aliado_roles` en el reflejo de `marca-origen`), de modo que ninguna lectura existente de `role` cambie de significado.

---

## 3. Arquitectura de Datos Aditiva (`KH-10`)

Conservando intactas todas las colecciones de V1, V2, `KH-08` y `KH-09`.

### 3.1 Catálogos normativos nuevos (`VOCABULARIO-Y-ESTADOS.md`)

| Catálogo | Valores | Semántica |
|---|---|---|
| `ROLES_ALIADO` | `titular`, `operador`, `anfitrion_guia`, `proveedor` | Funciones **acumulables** sobre una misma persona natural o jurídica |
| `ACTORES_OBJETIVO` | `cliente`, `titular`, `operador`, `anfitrion_guia`, `proveedor` | Audiencia declarada de un recurso formativo (`cliente` es el actor de demanda; los otros cuatro provienen de `ROLES_ALIADO`) |
| `ANCLAS_SITIO` | Registro acotado de claves `marca/seccion` de páginas de lista o de rol (≈30 claves; ver diseño §5.2) | Página de `app_iwage` donde el recurso resuelve una necesidad |
| `STAGES_JOURNEY` | `tramo_inicio`, `tramo_operacion`, `tramo_decisiones`, `tramo_colectivo`, `tramo_continuidad` | Promoción del `stage_key` hoy atrapado en `microleccion-contextual` a catálogo reutilizable |

Se declara explícitamente que `contextos_uso` (`campo/taller/hogar_espacio/oficina_gestion/aula_digital/visita_fisica`) describe **situación física** y `momentos_necesidad` (`nuevo/mas/aplicar/cambiar/resolver`) describe **necesidad**: ninguno de los dos se reutiliza para identidad ni para ubicación digital.

### 3.2 Extensiones sobre colecciones existentes

| App · Colección | Atributos aditivos | Propósito e invariantes |
|---|---|---|
| `app_reservas` · `aliado` | `roles` (`json`, lista validada contra `ROLES_ALIADO`, default `[]`) | Fuente de verdad del actor. **`tipo` no se modifica ni se retira**: `TIPOS_ALIADO_ADMIN` en `src/pages/api/admin/aliados/index.ts` sigue operando. Coexistencia hasta cobertura completa. |
| `app_formacion` · `recurso-conocimiento` | `actores_objetivo` (`json`, default `[]`), `anclas_sitio` (`json`, default `[]`) | Direccionamiento por audiencia y por página. Vacío = recurso sin ancla, visible solo desde la vitrina de marca. |
| `app_formacion` · `marca-origen` | `aliado_roles` (`json`), `sincronizado_reservas_roles_at` (`datetime`) | Reflejo local de `aliado.roles` usando el patrón `sincronizado_reservas_*` de `ADR-007` §2.3 y `reservas-sync.ts`. |

### 3.3 Backfill determinista de `roles`

Derivación desde `aliado.tipo` y `recurso-reservable.origen` de sus recursos activos:

1. `anfitrion → anfitrion_guia` · `proveedor → proveedor` · `operador → operador`.
2. `aliado` (comodín) → por `origen`: `iwage_gestion`/`iwage_tierras` → `titular`; `iwage_naturaleza` → `anfitrion_guia`.
3. Comodín sin recursos activos: `roles = []` y `metadata.clasificacion_pendiente = true` (bandera de `metadata`, **no** un valor de `ROLES_ALIADO`). Sin roles no recibe contenido direccionado.
4. Todo `titular` recibe además `operador` **solo si** Reservas registra que él mismo se liquida. Si liquida el Hub, no.
5. La derivación es idempotente y revisable: se ejecuta vía script con salida `dry-run` primero y se audita en `registro-editorial`.

### 3.4 Consumo en `app_formacion` (decisión de acoplamiento)

Los roles se consumen por **reflejo sincronizado** en `marca-origen.aliado_roles`, **no** ampliando los claims del token SSO HMAC.

- Motivo: el payload actual de `api/portal/sso-formacion.ts` viaja firmado y hoy solo resuelve `aliadoId` + `studioScope`. Un claim de roles congela una foto de permisos variables en el momento del login; un cambio de rol dejaría claims obsoletos vigentes hasta el vencimiento del token.
- El reflejo reutiliza un puente ya cerrado en `Gate V3`, así que `KH-10` no abre superficie de seguridad nueva.
- Consecuencia aceptada: latencia de propagación de un rol igual al ciclo del reconciliador existente, irrelevante para direccionar contenido formativo.

### 3.5 Contrato de lectura

- `GET /api/public/recursos` incorpora los parámetros `ancla` y `actor` junto a los existentes `marca` y `categoria`. Solo recursos con `estado_editorial IN ['publicado','en_actualizacion']`.
- `app_iwage`: `src/lib/formacion-anclas.ts` (path→clave canónica, timeout y degradado a vacío) y `src/components/brand/FormacionParaPagina.astro`. `FormacionMarcaBanner` **no se elimina**.
- Regla de render: donde ambos coincidan, se muestra `FormacionParaPagina` y se suprime el banner **solo si aquel devolvió contenido**; ante fallo de API el banner permanece y la página no pierde el acceso a formación.

---

## 4. Invariantes

1. Un recurso puede declarar varios `actores_objetivo`; el núcleo transversal declara los cuatro de oferta y se enlaza a cada marca con `relacion-recurso` tipo `part_of` — **nunca** se copia el núcleo por marca.
2. `anclas_sitio` solo acepta claves del registro; una clave inexistente es error de validación en backend, no un valor ignorado.
3. Ningún ancla apunta a rutas con parámetro dinámico (`/hospeda/alojamientos/[slug]` no es ancla).
4. Un aliado con recursos de dos marcas recibe el núcleo **una vez** y ambos bloques propios.
5. El contenido direccionado por `actores_objetivo` nunca sustituye reglas obligables del sitio: las 12 reglas de `REGLAS_PROPIETARIO_DOC`, los umbrales del escalafón y las políticas permanecen en `app_iwage/src/data/*-recursos.ts`.
6. `disponibilidad_comercial: pausada` es el mecanismo de bloqueo editorial: un recurso bloqueado existe, es auditable, y no es adquirible ni enlazable desde anclas.

---

## 5. Bloque Dependiente: Reseñas de Hospeda (`KH-10.4`)

`docs/DISCOVERY.md` de `app_iwage` registra que no existe content type `reseña` en `app_reservas` y que `testimonio` (editorial) no lo sustituye. Por tanto:

- El recurso formativo se crea con `estado_editorial: borrador`, `disponibilidad_comercial: pausada` y una `relacion-recurso` tipo `requires` hacia el flujo post-estadía.
- **Activación:** al existir `reseña` con flujo post-estadía (consentimiento, moderación, vínculo a la reserva), el recurso pasa a `revision_tecnica` y luego se publica. Trazabilidad *append-only* en `registro-editorial`.
- **Semántica pedagógica:** el pedido de reseña se dispara **después** de la estadía. El bloque enseña cómo se responde, no cómo se provoca.
- Mientras esté pausado, el ancla `hospeda/propietarios` sirve tarifa y agenda, que no tienen dependencia.

---

## 6. Secuencia de Implementación y Criterios de `Gate KH-10`

Bajo la política `AJ-05`, primero en `formacion_staging` y entornos aislados de `app_reservas`, sin tocar producción:

1. **`KH-10.1`** — `aliado.roles` + validación contra catálogo + script de backfill (`dry-run` → ejecución) + suite focal de `app_reservas` incluida `portal-ui` y `admin/aliados`.
2. **`KH-10.2`** — Catálogos en `VOCABULARIO-Y-ESTADOS.md`, campos en `recurso-conocimiento`, validación en `kh-domain-core.mjs` junto a `contextos_uso`, checkboxes en `operacion/recursos/[slug].astro`, filtros `ancla`/`actor` en `/api/public/recursos`, índices `marcas_origen(reservas_aliado_id)` ya existente reutilizado.
3. **`KH-10.3`** — Reflejo sincronizado de roles + `formacion-anclas.ts` + `FormacionParaPagina.astro` en el registro de anclas.
4. **`KH-10.4`** — Producción de contenido marca por marca, cada una con su propio ciclo spec → plan. Pilotos: **Café** (único CTA de alta sin flujo), **Hospeda** (incorporación sin ruta post-firma), **Naturaleza** (contenido denso atrapado en `/ayuda`).
5. **Criterios obligatorios de salida:**
   - Suite unitaria completa en `app_formacion` con pruebas específicas de: intersección actor×marca×ancla, rechazo de claves de ancla inexistentes, y aislamiento de un aliado de dos marcas (recibe núcleo una vez).
   - Suite de `app_reservas` verde, incluida la focal de 6 archivos del `ACTA-ACEPTACION-PILOTO-2026-12-03` y regresión de `formacion-mi-biblioteca`.
   - Backfill con cero aliados en `roles` vacío sin `clasificacion_pendiente` marcada.
   - `astro build` de `app_iwage` sin errores y degradado silencioso verificado con la API de formación caída.
   - Cero recursos de reseñas de Hospeda visibles en producción mientras no exista el flujo post-estadía (verificable por API).
   - Regresiones completas en `formacion_staging`: `KH-01`, `KH-05`, `KH-06`, `KH-07`, `KH-08`, `KH-09`.

---

## 7. Alternativas Consideradas y Descartadas

| Alternativa | Razón de descarte |
|---|---|
| Reutilizar `contextos_uso` o `momentos_necesidad` para la ancla de página | Confunde tres semánticas distintas (situación física, necesidad, ubicación digital) en un mismo catálogo y haría ambigua la validación existente en `kh-domain-core.mjs`. |
| Reutilizar `microleccion-contextual` como modelo general | Su taxonomía es avícola (`module_key` RM01–RM14, `familia_insight` huevos/mortalidad/incubación). Su **estructura** sí es el molde; sus **enums** no. |
| Ampliar el claim `role` del SSO HMAC con los roles funcionales | Congela permisos variables en el login y abre superficie de seguridad nueva en un token firmado ya auditado (§3.4). |
| Sustituir `aliado.tipo` por `roles` | `TIPOS_ALIADO_ADMIN` y el portal consumen `tipo`; la sustitución es una migración destructiva sin beneficio para este objetivo. |
| Redactar el núcleo transversal por marca | Garantiza divergencia y mensajes contradictorios al propietario doble, que es justamente el caso que motiva el ADR. |
| Escribir el bloque de reseñas de Hospeda con anticipación | No hay entidad `reseña`: se enseñaría un flujo que no ocurre, y el aliado lo detectaría en la primera estadía. |

---

## 8. Consecuencias

- La formación pasa de direccionarse por marca a direccionarse por **actor × marca × momento**, con las tres dimensiones en catálogos normativos y validados.
- `app_iwage` obtiene contexto formativo por página sin alojar contenido ni duplicar el cuerpo de reglas de `/ayuda`.
- Ninguna colección nueva: **tres campos aditivos y cuatro catálogos**, lo que mantiene el modelo dentro del núcleo de 6+11 colecciones de `ADR-001`.
- El comodín `aliado` de `tipo` queda sin función tras el backfill, pero no se retira en este ciclo.
- Aprobación y registro ya existentes desde el `2026-12-04`: aprobación formal de dirección, fila en el registro maestro de `INDICE-DOCUMENTACION-VIGENTE.md` y entrada de `KH-10` en `ROADMAP.md`, con `AJ-03` satisfecho para `KH-10.1`–`KH-10.3`. **`KH-10.4` queda fuera** de esta autorización. Único trabajo pendiente declarado: las cuatro secciones de taxonomía en `VOCABULARIO-Y-ESTADOS.md`, redactadas y listas para aterrizar con la tarea siguiente (`Task 3`).
