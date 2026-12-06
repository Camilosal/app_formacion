# EPIC KH-00, KH-00R y KH-00R.1 — Documentación Técnica y Arquitectura de Iwagé Conocimiento

**Fecha:** 2026-11-27  
**Portal evaluado:** `https://formacion.iwage.co` (`app_formacion`)  
**Versión vigente del Plan Maestro:** **0.2.1**  
**Estado:** Cierre documental **KH-00R.1** completado (`APTO CON CONDICIONES` — pendiente aprobaciones de dirección en [GATE-ENTRADA-KH01.md](./GATE-ENTRADA-KH01.md)). **Cero cambios en producción.**

---

## Punto de Entrada Recomendado

Antes de implementar cualquier épica o interpretar un documento histórico, consultar obligatoriamente:
1. **[INDICE-DOCUMENTACION-VIGENTE.md](./INDICE-DOCUMENTACION-VIGENTE.md)** *(Jerarquía de precedencia y catálogo maestro de documentos vigentes vs históricos)*.
2. **[INFORME-CIERRE-KH00R1.md](./INFORME-CIERRE-KH00R1.md)** *(Resumen ejecutivo, estado del Gate `KH-01` y riesgos residuales)*.
3. **[GATE-ENTRADA-KH01.md](./GATE-ENTRADA-KH01.md)** *(Condiciones exactas de aprobación para iniciar `KH-01` en staging)*.

---

## Documentación Normativa Vigente (`v0.2.1`)

| Documento | Propósito | Enlace |
|---|---|---|
| **Índice y Jerarquía** | Precedencia normativa y mapa de qué documento usar por épica | [INDICE-DOCUMENTACION-VIGENTE.md](./INDICE-DOCUMENTACION-VIGENTE.md) |
| **Plan Maestro v0.2.1** | Fuente maestra única de visión, modelo (6 colecciones), seguridad y roadmap | [PLAN-MAESTRO.md](./PLAN-MAESTRO.md) |
| **Registro de cambios** | Evolución `0.1.0` -> `0.2.0` -> `0.2.1` | [CHANGELOG.md](./CHANGELOG.md) |
| **Roadmap reconciliado** | Secuencia `KH-00 -> KH-00R -> KH-00R.1 -> KH-01..KH-09`, Gate V2 (`KH-05+06+07`) | [ROADMAP.md](./ROADMAP.md) |
| **Matriz de correspondencia** | Trazabilidad 1:1 de `KH-001`..`KH-037` hacia épicas y archivos reales | [MATRIZ-BACKLOG-RECONCILIADO.md](./MATRIZ-BACKLOG-RECONCILIADO.md) |
| **Matriz de ajustes KH-00R.1** | Seguimiento de los 14 ajustes (`AJ-01` a `AJ-14`) con evidencia y estado | [MATRIZ-AJUSTES-KH00R1.md](./MATRIZ-AJUSTES-KH00R1.md) |
| **Vocabulario y estados** | Equivalencias normalizadas (inventario, Strapi, API, UI, producción) | [VOCABULARIO-Y-ESTADOS.md](./VOCABULARIO-Y-ESTADOS.md) |
| **Contratos API vigentes** | Especificación normativa reconciliada (`N:1`, `subject_key`, `release_readiness`, outbox P0) | [CONTRATOS-API-VIGENTES.md](./CONTRATOS-API-VIGENTES.md) |
| **Backlog KH-01 detallado** | Orden obligatorio `KH-01.4 -> 01.1 -> 01.2 -> 01.3 -> 01.5 -> GATE-KH-01` | [BACKLOG-KH-01-DETALLADO.md](./BACKLOG-KH-01-DETALLADO.md) |
| **Gate de entrada KH-01** | Checklist de aprobación formal previa para entorno `staging` | [GATE-ENTRADA-KH01.md](./GATE-ENTRADA-KH01.md) |
| **Inventario de activos pendientes** | Ficha de 22 campos, 9 estados de producción y 43 registros sin doble conteo | [INVENTARIO-ACTIVOS-PENDIENTES.md](./INVENTARIO-ACTIVOS-PENDIENTES.md) |
| **Decisiones y autorizaciones** | Aprobación escalonada por gate (`D-01`–`D-07` y `A-01`–`A-06`) | [DECISIONES-Y-AUTORIZACIONES-KH01.md](./DECISIONES-Y-AUTORIZACIONES-KH01.md) |
| **Informe de cierre KH-00R.1** | Dictamen final obligatorio para revisión de dirección | [INFORME-CIERRE-KH00R1.md](./INFORME-CIERRE-KH00R1.md) |

### Registros de Decisión Arquitectónica (`adr/`, Estado: `Propuesto — pendiente aprobación explícita`)
- [ADR-001: Modelo de conocimiento, 6 colecciones, invariantes y `release_readiness`](./adr/ADR-001-modelo-conocimiento-taxonomia-y-relaciones.md)
- [ADR-002: Identidad estable, cardinalidad `N:1`, `version_scope`, idempotencia dual y outbox P0](./adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md)
- [ADR-003: Almacenamiento privado de activos y evidencias estudiantiles + seguridad perimetral](./adr/ADR-003-almacenamiento-privado-activos-y-evidencias-estudiantes.md)
- [ADR-004: URLs canónicas, fuente maestra única y rollback sin pérdida](./adr/ADR-004-urls-canonicas-compatibilidad-y-rollback-sin-perdida.md)
- [ADR-005: Aislamiento integral de staging, pruebas y piloto vertical ampliado](./adr/ADR-005-staging-pruebas-publicacion-minima-y-piloto-ampliado.md)

---

## Documentación Histórica de Auditoría AS-IS (`KH-00` — Conservada con Advertencia)

Contiene la evidencia de partida recolectada en `KH-00`. Sus propuestas técnicas pueden haber sido sustituidas por `KH-00R`, `KH-00R.1` y los ADR vigentes:
- [01-inventario-tecnico-as-is.md](./01-inventario-tecnico-as-is.md) · [02-arquitectura-as-is-y-to-be.md](./02-arquitectura-as-is-y-to-be.md) · [03-inventario-y-migracion-contenidos.md](./03-inventario-y-migracion-contenidos.md) · [04-modelo-dominio-y-brechas.md](./04-modelo-dominio-y-brechas.md) · [05-especificacion-contratos-api.md](./05-especificacion-contratos-api.md) · [06-estrategia-migracion-rollback-y-pruebas.md](./06-estrategia-migracion-rollback-y-pruebas.md) · [07-backlog-riesgos-y-decisiones.md](./07-backlog-riesgos-y-decisiones.md) · Archivo inicial [`adr/v1-kh00/`](./adr/v1-kh00/ADR-001-reconciliacion-modelo-conocimiento-sobre-strapi.md).

## Extensión documental KH-13

La fuente canónica de [ADR-011](../kh-13/ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md) y el [plan y reconciliación KH-13](../kh-13/README.md) están en `docs/kh-13/`. Véase el [gate de entrada](../kh-13/GATE-ENTRADA-KH13.md): la preparación documental no autoriza iniciar KH-13.1, publicar ni comercializar. Las decisiones ADR-009 y ADR-010 conservan su alcance.
