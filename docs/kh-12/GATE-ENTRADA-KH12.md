# Gate de Entrada — KH-12 (Rutas de Conocimiento Aplicado como agregadores)

**Fecha de corte:** 2026-12-06  
**Estado vigente:** **`GO para desarrollo y pruebas aisladas de Fase 2A (`KH-12.1`–`KH-12.5`)`**, aprobado por el responsable del proyecto el `2026-12-06`. Migraciones sobre bases de producción, ejecución de `--apply` en producción y redespliegue productivo permanecen sujetos a respaldo fresco y confirmación operativa separada (`P-KH12-04`).  
**Documentos rectores:** [ADR-010 v0.4.0](../kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md), [Plan Maestro KH-12](./00-plan-maestro-epicas-backlog-kh12.md), [Matriz KH-12.01](./01-matriz-reclasificacion-inicial-kh12.md) y [Especificación Técnica Fase 2A](./02-especificacion-tecnica-fase-2a-kh12.md).

---

## 1. Requisitos documentales y de diagnóstico ya cubiertos

- [x] Definición arquitectónica alineada en [ADR-010 v0.4.0](../kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md) (`D-KH12-01`..`D-KH12-09`).
- [x] Inventario y matriz 1:1 completa de los `223` registros actuales de `app_reservas` y los `6` `document_id` (`12` filas) `programa_ruta`/`kit_tecnico` de `app_formacion` ([KH-12.01](./01-matriz-reclasificacion-inicial-kh12.md)).
- [x] Verificación de integridad referencial en PostgreSQL `reservas`: comprobado `num_reservas = 0` sobre los `74` registros vinculados a hallazgos de higiene (`22` prueba/smoke, `1` demo, `16+7` descargables legados, `14` pares duplicados `espacios_plus`).
- [x] Especificación técnica completa de Fase 2A ([KH-12.02](./02-especificacion-tecnica-fase-2a-kh12.md)) y Plan Maestro por épicas/procesos ([00-plan-maestro-epicas-backlog-kh12.md](./00-plan-maestro-epicas-backlog-kh12.md)).

---

## 2. Condiciones acumulativas para autorizar inicio de **Fase 2A (`KH-12.1`–`KH-12.5`)**

1. **Aprobación formal del diseño:**
   - [x] Aprobar [ADR-010 v0.4.0](../kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md) (pasando su estado de *Alineado en definiciones base* a *Aprobado*) y aprobar [KH-12.02](./02-especificacion-tecnica-fase-2a-kh12.md).
2. **Confirmación de decisiones puntuales de saneamiento (`KH-12.01` Parte D):**
   - [x] Confirmar pausa (`activo = false`, `estado_publicacion = 'pausado'`) de los `22` registros prueba/smoke y el `1` `[DEMO]`.
   - [x] Confirmar pausa de los `16` descargables legados que duplican `frm-*` y normalización de los `7` legados sin espejo `frm-*` hacia `formacion.iwage.co/p/<slug>`.
   - [x] Confirmar pausa de las `14` filas `espacios-<slug>` conservando `<slug>` base en `espacios_plus`.
   - [x] Confirmar reclasificación de `hosp-estandar-operacion-turistica-rural` como `curso` (por tener `programa_aprendizaje` activo) o instruir migración a `protocolo`, y aprobar la reclasificación de los `3` `kit_tecnico` (`formato` / `guia` / `guia`).
3. **Aislamiento y seguridad de ejecución:**
   - [ ] Ejecutar desarrollo y pruebas automatizadas únicamente contra bases sintéticas/aisladas (nunca sobre datos de producción).
   - [ ] Antes de cualquier backfill o despliegue productivo, solicitar autorización explícita separada para tomar respaldo fresco (`pg_dump -Fc`) de `formacion` y `reservas`, ejecutar `--dry-run`, validar diferencias y aplicar cambios.

---

## 3. Condiciones acumulativas de entrada para fases posteriores

### Entrada a **Fase 2B (`KH-12.6` — Paquetes comerciales y checkout incremental)**
- [ ] `Gate KH-12A` cerrado en verde en [GATE-KH-12-EVIDENCIAS.md](./GATE-KH-12-EVIDENCIAS.md).
- [ ] Aprobación comercial de reglas de precio compuesto, descuento/exclusión por derechos previos y política de devoluciones parciales coherente con `ADR-009`.
- [ ] Pruebas dedicadas en Wompi Sandbox y reconciliación financiera en `app_reservas` aprobadas antes de habilitar venta.

### Entrada a **Fase 2C (`KH-12.7` — Integración activa con tiendas del ecosistema)**
- [ ] `Gate KH-12B` cerrado y operando sin incidencias.
- [ ] Contrato de webhook y caché acordado con cada tienda del ecosistema (`iwage_meliponas`, `iwage_granja`, `espacios_plus`, etc.) garantizando desacoplamiento total de stock y envíos.
