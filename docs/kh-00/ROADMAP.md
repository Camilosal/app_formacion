# ROADMAP Reconciliado — Iwagé Conocimiento (v0.2.1 — KH-00R.1)

Este roadmap reconcilia las 10 fases originales (`00–09`) y los 19 sprints nominales (`0–18`, mantenidos solo como referencia no vinculante) con las épicas `KH-00`, `KH-00R`, `KH-00R.1` y `KH-01` a `KH-09`, incorporando la política de aprobación escalonada (`AJ-05`), la convergencia de V2 (`AJ-11`) y el frente paralelo de activos (`AJ-12`).

---

## 1. Secuencia Lógica y Puertas de Liberación

```mermaid
flowchart LR
    KH00["KH-00 Auditoría AS-IS (Completada)"] --> KH00R["KH-00R Reconciliación v0.2.0 (Completada)"]
    KH00R --> KH00R1["KH-00R.1 Cierre Documental v0.2.1 (Completada)"]
    KH00R1 --> GateInKH01["Gate Entrada KH-01: D-07 + A-01..A-04, A-06 + ADR-003, ADR-005"]
    GateInKH01 --> KH01["KH-01 Seguridad, Staging y Evidencias (KH-01.4->01.1->01.2->01.3->01.5)"]
    GateInKH01 --> Activos["Frente Paralelo: Producción y Recuperación de Activos"]
    KH01 --> GateKH01["Gate Salida KH-01 / Entrada KH-02"]
    GateKH01 --> KH02["KH-02 6 Colecciones Strapi + Backfill 43 Registros"]
    KH02 --> GateInKH03["Gate Entrada KH-03: D-03, D-04, D-05 + ADR-002 + Contratos"]
    GateInKH03 --> KH03["KH-03 Comercio, Outbox P0, AccessGrant, Descargas y Pub. Mínima"]
    KH03 --> GateInKH04["Gate Entrada KH-04: KH-03 OK + KH-03.4 + A-05 + 2 Activos Piloto"]
    Activos --> GateInKH04
    GateInKH04 --> KH04["KH-04 Catálogo, Biblioteca Unificada y Piloto Ampliado"]
    KH04 --> GateV1["Gate V1: Liberación Infraestructura y Gestión"]
    GateV1 --> KH05["KH-05 Studio Modular, Academia y Certificados (D-06)"]
    GateV1 --> KH06["KH-06 Agenda, EventEdition sin Curso y Reservas"]
    KH05 --> KH07["KH-07 Gobernanza Editorial por Marca"]
    KH05 --> GateV2["Gate V2: Requiere KH-05 + KH-06 + KH-07"]
    KH06 --> GateV2
    KH07 --> GateV2
    GateV2 --> KH08["KH-08 Laboratorio, Proyectos y Evidencias V3"]
    KH08 --> KH09["KH-09 Comunidad Curada e IA Segura V3"]
    KH09 --> GateV3["Gate V3: Apropiación y Ecosistema Colaborativo"]
    GateV3 --> KH10["KH-10 Actor, Anclas de Sitio y Roles de Aliado (ADR-008 Aprobado)"]
    KH10 --> GateKH10["Gate KH-10: Direccionamiento por actor verificado"]
```

---

## 2. Roadmap Detallado por Liberación y Épica

| Liberación | Épica | Fases v0.1.0 | Sprints ref. *(no vinculantes)* | Prioridad | Alcance técnico y funcional reconciliado | Gate / Criterio de salida |
|---|---|---|---|---|---|---|
| **Base** | **KH-00** | Fase 00 (parte 1) | 0 | P0 | Auditoría AS-IS read-only: repos, Strapi, PostgreSQL, Nginx, Auth, Reservas, 43 programas y ADRs iniciales | **Completada** (`docs/kh-00/01..07`) |
| **Base** | **KH-00R** | Fase 00 (reconciliación) | 0 | P0 | Consolidación v0.2.0, unificación en `docs/kh-00/`, correspondencia `KH-001`..`KH-037`, adelanto de outbox P0 a `KH-03` | **Completada** |
| **Base** | **KH-00R.1** | Fase 00 (cierre) | 0 | P0 | Cierre v0.2.1: 6 colecciones, `N:1`, jerarquía documental, orden `KH-01`, gates escalonados, `release_readiness`, aislamiento staging y contratos vigentes | **Completada** — Requiere **Gate Entrada KH-01** |
| **V1** | **KH-01** | Fase 00 (entorno) + seguridad | 1 | P0 | Ejecución obligatoria `KH-01.4 -> KH-01.1 -> KH-01.2 -> KH-01.3 -> KH-01.5 -> GATE-KH-01`: staging integral (13 componentes), mount `/app/private-files`, protección de activos y evidencias estudiantiles, perímetro Nginx, retiro `/admin` y token granular | **Gate KH-01:** mínimo de regresión (`23` casos base) + pruebas nuevas `KH-01` verdes + rollback en staging |
| **V1** | **Frente Activos** | Transversal (paralelo) | 1–4 | P0/P1 | Ola 0 (2 PDFs piloto), Ola 1 (15 pagos), Ola 2 (6 gratuitos + `D-01`), Ola 3 (conciliación horaria `D-06`), usando ficha estándar de 22 campos. *Nota:* los 2 activos piloto son requeridos en `KH-04`, pero su ausencia no bloquea contratos genéricos en `KH-03` ni el resto del catálogo bloquea V1 | Activos Ola 0 validados (`sha256`, legibilidad, licencia) antes de `KH-04` |
| **V1** | **KH-02** | Fase 01 | 2–3 | P0 | **6 colecciones aditivas** (`recurso-conocimiento`, `version-recurso`, `activo-conocimiento`, `oferta-comercial`, `concesion-acceso`, `relacion-recurso`) + extensiones a 11 existentes, saneamiento (`MELI-2026-11`, `CAFE-2026-12`, `NAT-2026-12`, `D-01`) y backfill idempotente con lote auditado (`43/43` contabilizados/resueltos) | **Gate KH-02:** mínimo de regresión + pruebas de modelo/invariantes/migración verdes; cero ruptura `/p/[slug]` |
| **V1** | **KH-03** | Fase 02 + ex-KH-06 + pub. mínima | 4–5 | P0 | `subject_key`, `AccessGrant` `N:1` opcional, `version_scope` + snapshot inmutable, idempotencia dual (`event_id` + `origin_dedup_key` con `recurso_id` `UNIQUE` en BD), `release_readiness`, **outbox durable `pago_eventos` + reconciliación**, descarga segura `/api/assets/[assetKey]/download` y **`KH-03.4` publicación mínima** | **Gate KH-03:** pruebas `AJ-02` + `AJ-07` + recuperación tras caída verdes |
| **V1** | **KH-04** | Fases 03 y 04 | 6–8 | P0/P1 | Catálogo `/api/public/recursos`, `/explorar` y `/p/[slug]` adaptativos (`Próximamente`/`En preparación`/`Temporalmente no disponible` cuando no cumple `release_readiness`), **Biblioteca Unificada** (`/mi-aprendizaje` + `mi-cuenta/aprendizaje`), favoritos/colecciones y **Piloto Vertical ampliado (`CA-1`..`CA-10`)** | **Gate V1:** Piloto 100% aprobado + E2E Playwright en staging + autorización explícita de producción |
| **V2** | **KH-05** | Fase 05 | 9–10 | P1 | Refactor de `operacion/cursos/[slug].astro` (`104.8 KB`) a Studio modular, reutilización de recursos canónicos (eliminando duplicación BioCorral), competencias y certificados conciliados (`D-06`) | Requisito para **Gate V2** |
| **V2** | **KH-06** | Fase 06 | 11 | P1 | `EventEdition` directa para eventos/talleres/actividades sin curso, agenda personal, check-in QR y disponibilidad compartida en `app_reservas` | Requisito para **Gate V2** |
| **V2** | **KH-07** | Fase 07 | 12 | P1 | Gobernanza editorial completa: roles por marca, flujo borrador -> revisión técnica -> revisión editorial -> publicado, madurez independiente y trazabilidad | **Gate V2:** exige **`KH-05 + KH-06 + KH-07`** aprobados integralmente |
| **V3** | **KH-08** | Fase 08 | 13–15 | P2 | Proyectos personales (`proyecto-usuario`), hitos, evidencias privadas por defecto con consentimiento revocable e integración operativa con apps (BioCorral, El Corral, Configuradores) | Piloto de proyecto aplicado verificado |
| **V3** | **KH-09** | Fase 09 | 16–18 | P3 | Aliados curados, comunidad moderada, licencias institucionales e inteligencia contextual con autorización previa por `AccessGrant` y `subject_key` | **Gate V3:** cero fuga de datos y métricas validadas |
| **V4** | **KH-10** | Fase 10 *(nueva; excede las 10 fases originales `00–09`)* | 19+ *(excede los sprints nominales `0–18`)* | P2 | **`ADR-008` (Aprobado `2026-12-04`; `KH-10.1`–`KH-10.3` en staging, `KH-10.4` fuera):** `aliado.roles` en `app_reservas` + backfill determinista; `actores_objetivo` y `anclas_sitio` en `recurso-conocimiento` con 4 catálogos en `VOCABULARIO-Y-ESTADOS.md`; filtros `ancla`/`actor` en `/api/public/recursos`; reflejo `marca-origen.aliado_roles` por sincronización (no por claim SSO); vinculación página→recurso en `app_iwage` | **Gate KH-10:** intersección actor×marca×ancla probada, backfill con cero aliados sin `roles` ni `clasificacion_pendiente`, `app_reservas` y `app_iwage` en verde, reseñas de Hospeda no visibles hasta existir el flujo post-estadía, y regresiones `KH-01`/`05`/`06`/`07`/`08`/`09` |

---

## 3. Reglas de Gobernanza de Avance (`AJ-05`, `AJ-11`)

1. **Gates escalonados:**
   - **Entrada `KH-01`:** `D-07` + `A-01`..`A-04` + `ADR-003` y `ADR-005` aprobados (habilita staging, **no** producción).
   - **Entrada `KH-01`:** `D-07` + `A-01`..`A-04` + `A-06` (**Node 26 Active LTS**) + `ADR-003` y `ADR-005` aprobados (habilita staging, **no** producción).
   - **Entrada `KH-02`:** Gate `KH-01` aprobado + `D-01`, `D-02`, `D-05` + `ADR-001`..`ADR-005` aprobados + matriz de migración y reglas de dominio consolidadas.
   - **Entrada `KH-03`:** `KH-02` validado + `D-03`, `D-04`, `D-05` + `ADR-002` aprobado + contratos vigentes + `release_readiness`.
   - **Entrada `KH-04`:** `KH-03` validado + `KH-03.4` + `A-05` + 2 activos piloto revisados + licencias/ofertas piloto + outbox durable comprobado.
   - **Certificación (`D-06`):** resuelta antes de habilitar o revalidar comercialmente programas con horas certificadas y formalizada en `KH-05`.
2. **Autorización independiente de producción:** ninguna aprobación de staging autoriza despliegue productivo; producción requiere evidencias de pruebas, informe de cambios, riesgos residuales, plan de reversión y aprobación explícita.
3. **Ajuste de estimaciones:** los 19 sprints nominales son únicamente referencia lógica de secuenciación; el dimensionamiento real se actualizará tras completar `KH-01` y `KH-02`.


---

## 4. Extensión Posterior — Fases de Conocimiento Aplicado (`KH-11` y `KH-12`)

| Liberación / Fase | Épica | Alcance técnico y funcional | Gate / Criterio de entrada y salida |
|---|---|---|---|
| **Fase 1 (Conocimiento Aplicado)** | **`KH-11`** | Unidades autónomas de acompañamiento especializado, ledger de derechos consumibles, saga de reservas prepagadas, reconciliación financiera y contrato preparatorio `kh11.route-extension.v1` (`DP-013`). | [`../kh-11/GATE-ENTRADA-KH11.md`](../kh-11/GATE-ENTRADA-KH11.md) · [`../kh-11/GATE-KH-11-EVIDENCIAS.md`](../kh-11/GATE-KH-11-EVIDENCIAS.md) |
| **Fase 2A** | **`KH-12.1`–`KH-12.5`** | Clasificación continua (`clasificacion_ecosistema`) y saneamiento (`D-KH12-09`) en `app_reservas`; reclasificación de `programa_ruta`/`kit_tecnico`; colecciones `ruta-conocimiento`, `etapa-ruta` y `nodo-ruta`; motor derivado + `/rutas/[slug]` + `/mi-aprendizaje` + Studio y ruta piloto *"Implementar mi meliponario"*. | **Entrada:** [`../kh-12/GATE-ENTRADA-KH12.md`](../kh-12/GATE-ENTRADA-KH12.md)<br>**Salida:** `Gate KH-12A` en [`../kh-12/GATE-KH-12-EVIDENCIAS.md`](../kh-12/GATE-KH-12-EVIDENCIAS.md) |
| **Fase 2B** | **`KH-12.6`** | Paquete comercial de ruta y checkout incremental aplicando `evaluatePriorRightsRecognition` para evitar doble cobro sobre adquisiciones previas. | Requiere `Gate KH-12A` + `Gate Entrada KH-12B` -> `Gate KH-12B` |
| **Fase 2C** | **`KH-12.7`** | Integración activa opcional con tiendas y servicios del ecosistema (`2a`/`2b`) vía caché referencial y webhooks idempotentes sin acoplar inventario ni logística. | Requiere `Gate KH-12B` + `Gate Entrada KH-12C` -> `Gate KH-12C` |

Detalle completo de épicas, historias atómicas y procesos operativos `P-KH12-01..04` en [`../kh-12/00-plan-maestro-epicas-backlog-kh12.md`](../kh-12/00-plan-maestro-epicas-backlog-kh12.md).
