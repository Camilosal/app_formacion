# Plan de Cierre de Pendientes Operativos, Editoriales y Técnicos — KH-12

- **Fecha:** 2026-12-06
- **Estado base:** Fases **2A**, **2B** y **2C** implementadas, desplegadas en vivo y con compuertas `Gate KH-12A`, `Gate KH-12B` y `Gate KH-12C` verificadas en [`GATE-KH-12-EVIDENCIAS.md`](./GATE-KH-12-EVIDENCIAS.md).
- **Alcance de este plan:** ordenar las acciones editoriales, comerciales, de higiene en código, de expansión de catálogo y de control de versiones que quedaron fuera del alcance técnico mínimo para operar en producción plena.

---

## 1. Bloque A — Habilitación comercial real del piloto *"Implementar mi meliponario"*

**Objetivo:** habilitar la compra incremental real de la ruta `/rutas/implementar-mi-meliponario` sin depender de fixtures sintéticos.

| Paso | Sistema / Responsable | Acción concreta | Criterio de verificación |
|---|---|---|---|
| **A.1** | `app_formacion` (Editorial / Studio) | Completar ficha de `meli-prae-educativo-escolar`: definir `licencia_tipo`, cargar PDF real en `private-files` (activo obligatorio) y pasar su oferta a `disponibilidad_comercial = 'disponible'`. | `evaluateReleaseReadiness` devuelve `eligible: true`. |
| **A.2** | `app_formacion` + `app_reservas` | Completar `meli-trazabilidad-cosecha-miel`: definir `licencia_tipo`, validar módulos/lecciones, activar oferta comercial (`disponible`) y sincronizar su espejo `frm-meli-trazabilidad-cosecha-miel` en `app_reservas` (`activo = true`, `estado_publicacion = 'publicado'`, `clasificacion_ecosistema = 'asociado_formacion'`). | Espejo publicado en `reservas` y oferta lista en `/api/checkout/ruta?slug=implementar-mi-meliponario`. |
| **A.3** | `app_formacion` (`/operacion/rutas/implementar-mi-meliponario`) | Activar *"Habilitar adquisición incremental en paquete"* (`oferta_paquete_json.habilitado = true`) y guardar/publicar en Studio. | Ficha pública `/rutas/implementar-mi-meliponario` muestra desglose *"Ya tienes X · Te faltan Y"* y botón de checkout activo. |

---

## 2. Bloque B — Retiro definitivo de `programa_ruta` y `kit_tecnico` en esquema y código (`D-KH12-01`)

**Objetivo:** eliminar ambos literales obsoletos del esquema Strapi y del dominio TypeScript/JS una vez confirmado que la BD ya tiene `0` filas.

| Paso | Archivo / Recurso | Acción concreta | Criterio de verificación |
|---|---|---|---|
| **B.1** | PostgreSQL `formacion` | Verificar previamente `SELECT count(*) FROM recursos_conocimiento WHERE tipo_recurso IN ('programa_ruta', 'kit_tecnico')` = `0`. | Conteo exacto `0`. |
| **B.2** | [`recurso-conocimiento/schema.json`](../../strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json) y [`kh-domain-core.mjs`](../../src/lib/kh-domain-core.mjs) | Retirar `'programa_ruta'` y `'kit_tecnico'` del enum `tipo_recurso` y de las listas/helpers activos de dominio. | Ningún selector o esquema Strapi acepta ambos literales. |
| **B.3** | Pruebas unitarias históricas (`app_formacion/tests/`) | Actualizar las `5` pruebas previas que referencian esos literales (`kh-schemas-strapi.test.mjs`, `kh-domain-core.test.mjs`, `kh05-studio-rubric-cert.test.mjs`, `kh11-1-acompanamiento.test.mjs`, `resource-structure.test.mjs`) y ajustar el caso negativo en `kh12-routes-core.test.mjs`. | `node --test --test-concurrency=2 tests/*.test.mjs` en verde (`0` fallos). |
| **B.4** | Infraestructura Docker (`formacion_strapi`, `formacion_app`) | Seguir el procedimiento de respaldo `pg_dump -Fc` y reconstrucción controlada (`docker compose build formacion_strapi formacion_app`). | Contenedores `healthy` y conteos base intactos. |

---

## 3. Bloque C — Formalización del Grupo `2c` (`24` servicios) y catálogo de rutas (`P-KH12-03`)

**Objetivo:** incorporar progresivamente los servicios técnicos de `app_reservas` hoy bloqueados como `servicio_tecnico_pendiente_formacion` y ampliar el catálogo de rutas.

1. **Formalización bajo `ADR-009` (`24` registros Grupo `2c`):**
   - Priorizar los servicios técnicos/talleres más demandados identificados en [`01-matriz-reclasificacion-inicial-kh12.md`](./01-matriz-reclasificacion-inicial-kh12.md).
   - Crear para cada uno su ficha `recurso-conocimiento` (`acompanamiento` o `taller`) en Studio con `acompanamiento_json`, especialista habilitado, capacidad operativa y oferta.
   - Sincronizar hacia `app_reservas` para que converjan automáticamente a `clasificacion_ecosistema = 'asociado_formacion'` (`Grupo 1`).
2. **Creación editorial de nuevas rutas por objetivo:**
   - Diseñar y publicar nuevas `rutas-conocimiento` desde `/operacion/rutas` por línea de negocio (BioCorral, Espacios Plus, Iwagé Café, Iwagé Naturaleza), combinando guías/cursos/acompañamientos propios con bienes `2a` y servicios `2b` ya clasificados.

---

## 4. Bloque D — Preservación de trazabilidad en vitrinas externas satélite (`KH-12.7`)

**Objetivo:** asegurar que los flujos de compra multi-paso iniciados desde una ruta mantengan `ruta_slug` y `nodo_codigo` hasta `POST /api/ordenes` en `app_reservas`.

1. Auditar las tiendas externas destino de enlaces `2a`/`2b` (ej. `meliponas.iwage.co`, `tierras.iwage.co`, `espaciosplus.com`).
2. Persistir temporalmente en sesión/navegador `utm_source=formacion`, `ruta_slug` y `nodo_codigo` cuando el visitante navega varias páginas antes del checkout, enviándolos en `origen_url` o `metadata.ruta_context` hacia `app_reservas`.
3. Verificar que, aun sin parámetros en vitrina, el fallback de correlación por `recursoSlug` en `/api/integrations/reservas/route-node-sync` actualiza proyectos activos del titular sin afectar hitos (`PED-01`).

---

## 5. Bloque E — Paso de Wompi a Producción y Cierre en Git

**Objetivo:** activar cobros reales cuando exista autorización comercial y dejar el código versionado limpiamente.

1. **Activación de Wompi Producción (requiere autorización explícita previa):**
   - Reemplazar en `/home/ubuntu/negocio/.env` las credenciales Sandbox (`pub_test_*`, `prv_test_*` y secretos de test) por credenciales productivas de Wompi (`pub_prod_*`, `prv_prod_*`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET`).
   - Recargar `reservas_app` (`docker compose up -d --no-deps reservas_app`) y validar una transacción controlada de comprobación.
2. **Versionado y respaldo en Git:**
   - Revisar cambios pendientes en `app_reservas` (`32` entradas en `git status -s`) y `app_formacion` (`168` entradas, separando los cambios propios de `KH-12` de modificaciones previas en `.qoder/repowiki`).
   - Confirmar commits limpios por repositorio y sincronizar con el remoto correspondiente.
