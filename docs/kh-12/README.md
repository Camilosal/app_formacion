# KH-12 — Rutas de Conocimiento Aplicado como agregadores orientados a objetivo

> **Estado vigente:** Planeación arquitectónica y técnica completa (**pendiente de aprobación formal en `GATE-ENTRADA-KH12.md`**). No se ha ejecutado todavía código de implementación, migración de esquemas ni cambios en bases de datos.

**Fecha de corte:** 2026-12-06  
**ADR rector:** [ADR-010 v0.4.0](../kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md) (`D-KH12-01` a `D-KH12-09`)  
**Fase estratégica:** **Fase 2** (sobre Fase 1 consolidada en `KH-11` y contrato `kh11.route-extension.v1` / `DP-013`)  
**Sistemas involucrados:** `app_formacion`, `app_reservas` (`Portal-Reservas`) y tiendas/portales del ecosistema

---

## Mapa documental de `KH-12`

| # | Documento | Propósito | Estado |
|---|---|---|---|
| **ADR** | [`../kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md`](../kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md) | Decisiones arquitectónicas `D-KH12-01..09`, modelo de entidades, clasificación `app_reservas` y caso ancla *Meliponario* | `v0.4.0` — Propuesto para aprobación |
| **00** | [`00-plan-maestro-epicas-backlog-kh12.md`](./00-plan-maestro-epicas-backlog-kh12.md) | **Plan Maestro:** fases (`2A`, `2B`, `2C`), bloques, 7 épicas (`KH-12.1`..`KH-12.7`), backlog atómico, validaciones y procesos operativos | `v0.1.0` — Borrador completo |
| **01** | [`01-matriz-reclasificacion-inicial-kh12.md`](./01-matriz-reclasificacion-inicial-kh12.md) | Inventario 1:1 de los `223` registros actuales de `app_reservas`, los `6` `programa_ruta`/`kit_tecnico` de `app_formacion` y hallazgos de higiene | `v0.1.0` — Validación editorial pendiente |
| **02** | [`02-especificacion-tecnica-fase-2a-kh12.md`](./02-especificacion-tecnica-fase-2a-kh12.md) | Diseño técnico detallado de Fase 2A: esquemas Strapi, validador `app_reservas`, motor `kh12-routes-core`, contratos HTTP, UX y secuencia de despliegue | `v0.1.0` — Especificado |
| **Gate In** | [`GATE-ENTRADA-KH12.md`](./GATE-ENTRADA-KH12.md) | Condiciones acumulativas obligatorias de entrada por fase (`2A`, `2B`, `2C`) y decisiones editoriales previas | Pendiente de firma (`NO-GO` hasta aprobación) |
| **Gate Out** | [`GATE-KH-12-EVIDENCIAS.md`](./GATE-KH-12-EVIDENCIAS.md) | Registro append-only de evidencias de pruebas, conteos BD, capturas y cierre de `Gate KH-12A/B/C` | Plantilla lista para ejecución |

---

## Reglas operativas de gobierno en `KH-12`

1. **No ejecutar a ciegas:** ningún cambio en esquemas Strapi o BD se aplica sin aprobar primero [`GATE-ENTRADA-KH12.md`](./GATE-ENTRADA-KH12.md) y tomar respaldo fresco `pg_dump -Fc` de `formacion` y `reservas`.
2. **Secuencia estricta:** **Fase 2A** -> validación de piloto *"Implementar mi meliponario"* -> **Fase 2B** -> **Fase 2C**.
3. **Autonomía preservada:** los recursos individuales (`ADR-001..009`) y el flujo de tiendas/reservas existentes siguen funcionando de forma independiente durante toda la evolución de `KH-12`.


### Documentación agregada posteriormente (Fases 2B, 2C y cierre)

- [`03-especificacion-tecnica-fase-2b-kh12.md`](./03-especificacion-tecnica-fase-2b-kh12.md) — Especificación técnica de Fase 2B (`KH-12.6`: paquete comercial incremental sin doble cobro).
- [`04-especificacion-tecnica-fase-2c-kh12.md`](./04-especificacion-tecnica-fase-2c-kh12.md) — Especificación técnica de Fase 2C (`KH-12.7`: caché resiliente y webhook HMAC con tiendas).
- [`05-plan-cierre-pendientes-kh12.md`](./05-plan-cierre-pendientes-kh12.md) — Plan operativo, editorial y técnico para cerrar los pendientes posteriores al despliegue (`Bloques A..E`).
