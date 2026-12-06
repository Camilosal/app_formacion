# Gate de Entrada KH-01 (`GATE-ENTRADA-KH01`)

**Estado actual:** **`APROBADO PARA STAGING (2026-11-28 — NO autoriza producción)`**  
**Clasificación documental actual:** `APTO — GATE ENTRADA VERIFICADO (SOLO STAGING)`  
**Alcance habilitado:** Ejecución de la épica **`KH-01` exclusivamente en entorno aislado `formacion_staging`**. **No autoriza despliegue en producción.**

---

## 1. Requisitos Obligatorios para Abrir KH-01 (`AJ-05`)

| # | Requisito | Tipo | Documento de referencia | Estado actual |
|---|---|---|---|---|
| 1 | Aprobar **`D-07`** (retiro enlace público `/admin` del footer en `PortalLayout.astro:132`) | Decisión producto | [`DECISIONES-Y-AUTORIZACIONES-KH01.md`](./DECISIONES-Y-AUTORIZACIONES-KH01.md) | `Aprobado (solo staging — 2026-11-28)` |
| 2 | Autorizar **`A-01`** (mount `./data/app_formacion/strapi/private-files:/app/private-files` en staging/compose) | Autorización infra | [`DECISIONES-Y-AUTORIZACIONES-KH01.md`](./DECISIONES-Y-AUTORIZACIONES-KH01.md) | `Aprobado (solo staging — 2026-11-28)` |
| 3 | Autorizar **`A-02`** (creación de entorno **`formacion_staging`** aislado en 13 componentes, `AJ-08`) | Autorización infra | [`BACKLOG-KH-01-DETALLADO.md`](./BACKLOG-KH-01-DETALLADO.md) | `Aprobado (solo staging — 2026-11-28)` |
| 4 | Autorizar **`A-03`** (ajuste `nginx.conf` tras inspección de dependencias Admin/Studio) | Autorización seguridad | [`DECISIONES-Y-AUTORIZACIONES-KH01.md`](./DECISIONES-Y-AUTORIZACIONES-KH01.md) | `Aprobado (solo staging — 2026-11-28)` |
| 5 | Autorizar **`A-04`** (rotación a API Token granular Strapi con expiración y sin permisos globales) | Autorización seguridad | [`DECISIONES-Y-AUTORIZACIONES-KH01.md`](./DECISIONES-Y-AUTORIZACIONES-KH01.md) | `Aprobado (solo staging — 2026-11-28)` |
| 6 | Autorizar **`A-06`** (upgrade de runtime a **Node.js 26 Active LTS `node:26-alpine`** en staging: `Dockerfile`, `strapi/Dockerfile`, `package.json`, `strapi/package.json`) | Autorización seguridad / runtime | [`BACKLOG-KH-01-DETALLADO.md`](./BACKLOG-KH-01-DETALLADO.md) | `Aprobado (directiva Node LTS — solo staging)` |
| 7 | Aprobar **`ADR-003`** (Almacenamiento privado de activos y evidencias estudiantiles + perímetro) | ADR | [`adr/ADR-003-...`](../ADR/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md) | `Aprobado (solo staging — 2026-11-28)` |
| 8 | Aprobar **`ADR-005`** (Aislamiento integral de staging, estrategia pruebas y piloto ampliado) | ADR | [`adr/ADR-005-...`](../ADR/ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md) | `Aprobado (solo staging — 2026-11-28)` |

---

## 2. Orden Obligatorio de Ejecución Una Vez Aprobado (`AJ-04`)

1. **`KH-01.4`**: Provisionar `formacion_staging` aislado sobre **Node.js 26 Active LTS (`node:26-alpine`)** (13 componentes `AJ-08`), validar pruebas negativas de aislamiento, verificar `pg_dump`/`pg_restore` y correr mínimo de regresión (23 casos base) + `npm audit`.
2. **`KH-01.1`**: Montar `/app/private-files` en `formacion_staging_app` y validar lectura segura.
3. **`KH-01.2`**: Cerrar bypass ACL de `/uploads` moviendo cargas de `subir-recurso.ts` al almacenamiento privado.
4. **`KH-01.3`**: Mover evidencias estudiantiles de `aula/entregas.ts` a `/app/private-files/evidencias/` y crear `GET /api/evidencias/[entregaId]/archivo` con control por titularidad/rol/marca.
5. **`KH-01.5`**: Inspeccionar dependencias reales de Strapi Admin/Studio, endurecer `nginx.conf`, retirar `/admin` del footer público y activar token granular Strapi.
6. **`GATE-KH-01`**: Emitir informe de evidencias completo (`AJ-09`).

---

## 3. Restricciones Activas Hasta Cierre de `GATE-KH-01`

- Prohibido iniciar `KH-02` o modificar esquemas Strapi en producción.
- Prohibido habilitar nuevas adquisiciones comerciales en `https://formacion.iwage.co`.
- Prohibido desplegar cambios de `KH-01` a producción sin una autorización separada de liberación productiva (`AJ-05`).
