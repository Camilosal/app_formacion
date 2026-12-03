# Decisiones de Producto y Autorizaciones Escalonadas (v0.2.1 — KH-00R.1)

> **Estado general:** Todas las decisiones (`D-01`–`D-07`), autorizaciones (`A-01`–`A-06`) y los `ADR-001`–`ADR-005` permanecen en estado **`Pendiente de aprobación`** hasta autorización explícita de dirección. Ninguna autorización de `staging` autoriza automáticamente despliegue productivo (`AJ-05`).

---

## 1. Catálogo de Decisiones de Dirección / Producto (`D-01` a `D-07`)

| ID | Tema | Opciones | Recomendación KH-00R / KH-00R.1 | Gate que la requiere | Estado |
|---|---|---|---|---|---|
| **D-01** | Duplicado *"5 Principios de Tecnología Consciente"* (`mp-5-principios-tecnologia-consciente` gratis vs `mp-principios-tecnologia-consciente` COP 10.000) | **A)** Archivar gratis con `301` hacia versión paga · **B)** Mantener gratis como resumen abierto y paga como edición completa | **A** si hay 1 solo binario; **B** solo si existen 2 entregables distintos | **Gate KH-02** | `Aprobado (diferenciar; pago deshabilitado hasta activo real diferenciado — solo staging, 2026-11-28)` |
| **D-02** | Fuente de verdad editorial para descargables de Espacios Plus y Marca Personal | **A)** `formacion` (`KnowledgeResource`) como fuente única y vitrinas consumen su API · **B)** Seguir editando en CMS origen y sincronizar | **A** (evita doble edición y desincronización de precios con `reservas`) | **Gate KH-02** | `Aprobado (Opción A: Iwagé Conocimiento fuente maestra distribuible — solo staging, 2026-11-28)` |
| **D-03** | Alcance de acceso para entitlement `iwagranja:paid` | **A)** Solo `escuela-operacion-iwagranja` y `iwg-ruta-*` en V1 · **B)** Incluir recursos de marcas hermanas | **A** en V1 (piloto controlado) y expansión selectiva en V1.1 | **Gate KH-03** *(movida desde KH-04, `AJ-05`)* | `Aprobado (Opción A: Escuela de Operación y rutas explícitas configurables; sin revocar otros derechos al expirar — solo staging, 2026-11-28)` |
| **D-04** | Política ante reembolso de descargables digitales ya descargados | **A)** `grant.revoked` revoca inmediatamente el `AccessGrant` (`403` a descargas futuras/actualizaciones) · **B)** Congelar versión descargada y revocar solo futuras | **A** (consistente con control antifraude y devoluciones en `app_reservas`) | **Gate KH-03** *(movida desde KH-04, `AJ-05`)* | `Aprobado (Opción A: revocar descargas, consultas protegidas y actualizaciones futuras del derecho reembolsado preservando otros derechos, progreso, evidencias, trazabilidad y reconocimientos — solo staging, 2026-11-28)` |
| **D-05** | Política por defecto de acceso por versión (`version_scope`) | **A)** `minor_updates` (`>= versión adquirida` en misma versión mayor) para guías/formatos/protocolos y `fixed_version` para planos/kits · **B)** `all_versions` general | **A** (protege sostenibilidad ante versiones mayores `2.0.0`, `AJ-07`) | **Gate KH-02** *(modelo)* y **Gate KH-03** *(contratos)* | `Aprobado y ratificado para contratos KH-03 (Opción A + snapshot inmutable — solo staging, 2026-11-28)` |
| **D-06** | Conciliación horaria de los 20 programas certificables (`horas_certificadas` vs minutos de lección) | **A)** Ajustar `horas_certificadas` a duración real verificable · **B)** Completar lecciones/prácticas documentadas hasta cubrir las horas | **A** en rutas cortas; **B** en cursos pagos y talleres presenciales documentando práctica en finca | **Gate de Certificación** *(previo a revalidar/vender certificables, formalizado en `KH-05`)* | `Aprobado (Opción Híbrida: retirar en 3 descargables, ajustar rutas cortas y sumar práctica verificable en cursos/talleres — solo staging, 2026-11-29)` |
| **D-07** | Retiro del enlace público `/admin` (`CMS Strapi`) en `PortalLayout.astro:132` | **A)** Retirar `<a href="/admin">` del pie público y ocultar `/operacion` a no operadores · **B)** Mantenerlo | **A** (higiene de superficie pública; no sustituye seguridad perimetral) | **Gate Entrada KH-01** | `Aprobado (Opción A — solo staging, 2026-11-28)` |

---

## 2. Política de Aprobación Escalonada por Gate (`AJ-05`)

### 2.1 Gate de Entrada `KH-01` (Habilita trabajo exclusivamente en `staging`)
Requisitos obligatorios previos:
- [x] **`D-07`** aprobada (solo staging, 2026-11-28).
- [x] **`A-01`** autorizada: montar `/app/private-files` en `formacion_staging_app` con volumen aislado de staging (`2026-11-28`).
- [x] **`A-02`** autorizada: crear entorno **`formacion_staging`** integralmente aislado (`AJ-08`: BD, Strapi, Astro, Redis, volúmenes, sandbox Wompi, SMTP capturado) (`2026-11-28`).
- [x] **`A-03`** autorizada: endurecer `nginx.conf` (inspección previa de dependencias Admin/Studio + restricción de `/users-permissions` y `/content-type-builder`) (`2026-11-28`).
- [x] **`A-04`** autorizada: emitir API Token granular en Strapi (con expiración, rotación y sin permisos globales) reemplazando `full-access` (`2026-11-28`).
- [x] **`A-06`** autorizada: actualizar runtime a **Node.js 26 Active LTS (`node:26-alpine`)** en `Dockerfile`, `strapi/Dockerfile`, `package.json` y `strapi/package.json` dentro de `staging` (`KH-01.4`) por directiva de Node Active LTS (`2026-11-28`).
- [x] **`ADR-003`** aprobado (`Propuesto -> Aprobado solo staging`, `2026-11-28`).
- [x] **`ADR-005`** aprobado (`Propuesto -> Aprobado solo staging`, `2026-11-28`).

### 2.2 Gate de Entrada `KH-02` (Modelo y Backfill en `staging`)
Requisitos obligatorios previos:
- [x] **`GATE-KH-01`** aprobado con evidencias completas (`GATE-KH-01-EVIDENCIAS.md`, `2026-11-28`).
- [x] **`D-01`**, **`D-02`** y **`D-05`** resueltas (solo staging, `2026-11-28`; más `D-PED-02`).
- [x] **`ADR-001` a `ADR-005`** aprobados por dirección/arquitectura (alcance exclusivo staging, `2026-11-28`).
- [x] Matriz de migración actualizada y reglas del modelo de dominio (6 colecciones + invariantes) consolidadas.

### 2.3 Gate de Entrada `KH-03` (Comercio, Outbox P0, `AccessGrant` y Descarga Segura)
Requisitos obligatorios previos:
- [x] Modelo reconciliado (`KH-02`) implementado y probado en staging (`GATE-KH-02` aprobado por dirección sujeto a verificación de capacidad del servidor, `2026-11-28`).
- [x] **`D-03`** y **`D-04`** resueltas (solo staging, `2026-11-28`).
- [x] **`D-05`** ratificada e incorporada a los contratos de `AccessGrant` y snapshot inmutable (`2026-11-28`).
- [x] **`ADR-002`** aprobado (solo staging).
- [x] Contratos transaccionales vigentes (`CONTRATOS-API-VIGENTES.md`) y especificación de elegibilidad comercial (`release_readiness`, `AJ-06`) aprobados como referencia normativa de staging.

### 2.4 Gate de Entrada `KH-04` (Catálogo, Biblioteca y Piloto Vertical Ampliado)
Requisitos obligatorios previos:
- [x] **`KH-03`** validado (incluyendo outbox durable `pago_eventos`, reconciliación, `reservas_staging` + Wompi Sandbox en vivo, PostgreSQL outbox y UI Chromium comprobados en staging, `2026-11-29`).
- [x] Publicación mínima **`KH-03.4`** operativa en staging (con sincronización automática *best-effort* hacia `reservas_staging` verificada, `2026-11-29`).
- [ ] **`A-05`** autorizada y entregados los **2 archivos PDF reales del piloto** (`tierras-protocolo-vap-propietarios` y `ep-guia-acabados-barnizado`), revisados y con `sha256`.
- [ ] Licencias y ofertas del piloto definidas y verificadas con `release_readiness`.

### 2.5 Gate de Certificación (`D-06`) y Entrada `KH-05` (`D-PED-04`)
- [x] **`D-06`** aprobada en modo híbrido (solo staging, `2026-11-29`) para ejecución en `KH-05`: retirar certificación en los 3 descargables, ajustar horas reales en rutas cortas y documentar carga práctica verificable en cursos/talleres presenciales.
- [x] **`D-PED-04`** aprobada (solo staging, `2026-11-29`) para ejecución en `KH-05`: rúbrica de 4 niveles + reflexión individual en `entrega-practica` y mínimo Nivel 3 + horas conciliadas en `certificado`.
- [ ] Conciliación completa verificada en **Gate V2** antes de habilitar comercialmente programas certificables en producción.

---

## 3. Autorización Independiente de Despliegue Productivo (`AJ-05`)

Ninguna autorización otorgada para `staging` constituye autorización de despliegue en producción (`https://formacion.iwage.co`). Cada pase a producción exigirá aprobación explícita separada respaldada por:
1. Evidencias de pruebas ejecutadas según formato `AJ-09` (mínimo de regresión + pruebas nuevas).
2. Informe detallado de cambios (código, esquemas Strapi, lotes de backfill, Nginx, variables).
3. Riesgos residuales documentados.
4. Plan de reversión sin pérdida (`ADR-004` / `AJ-13`).
5. Firma/aprobación explícita de liberación por dirección.
