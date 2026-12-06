Módulo de documentación técnica bajo `docs/kh-12/` organizado como un paquete de gobierno de una release (`KH-12`) sobre la Fase 2 consolidada de `KH-11`, con dependencia directa al ADR rector `../kh-00/adr/ADR-010-routes-conocido-aplicado-como-agregadores.md`.

Estructura interna:
- `README.md`: índice del mapa documental, estado vigente, fecha de corte (`2026-12-06`), sistemas involucrados (`app_formacion`, `app_reservas`, tiendas/portales) y reglas operativas (no ejecutar sin `GATE-ENTRADA-KH12.md`, secuencia estricta 2A→2B→2C, preservación de autonomía de recursos individuales).
- `00-plan-maestro-epicas-backlog-kh12.md`: Plan Maestro con fases `2A`/`2B`/`2C`, bloques, las 7 épicas `KH-12.1..KH-12.7`, backlog atómico, validaciones y procesos operativos.
- `01-matriz-reclasificacion-inicial-kh12.md`: inventario 1:1 de los `223` registros actuales de `app_reservas` más los `6` `programa_ruta`/`kit_tecnico` de `app_formacion`, con hallazgos de higiene.
- `02-especificacion-tecnica-fase-2a-kh12.md`: especificación detallada de la Fase 2A (esquemas Strapi, validador `app_reservas`, motor `kh12-routes-core`, contratos HTTP, UX y despliegue).
- `03-especificacion-tecnica-fase-2b-kh12.md` y `04-especificacion-tecnica-fase-2c-kh12.md`: especificaciones técnicas de la Fase 2B (paquete comercial incremental sin doble cobro) y 2C (caché resiliente + webhook HMAC con tiendas).
- `05-plan-cierre-pendientes-kh12.md`: plan operativo/editorial/técnico para cerrar pendientes post-despliegue (Bloques A..E).
- `GATE-ENTRADA-KH12.md`: condiciones acumulativas obligatorias de entrada por fase (`2A`, `2B`, `2C`) y decisiones editoriales previas; actualmente `GO para desarrollo y pruebas aisladas de Fase 2A`.
- `GATE-KH-12-EVIDENCIAS.md`: registro append-only de evidencias de pruebas, conteos BD, capturas y cierre de `Gate KH-12A/B/C`, incluyendo ejecuciones reales de `npm run build` y `node --test tests/*.test.mjs` por aplicación.

Dirección de dependencias: el módulo es hoja de documentación que referencia artefactos de implementación en `src/lib/kh12-*`, `strapi/src/api/*`, `src/pages/api/*`, `src/pages/rutas*`, `src/pages/operacion/rutas*`, `scripts/kh12-*` y `tests/kh12-*` de `app_formacion` y `app_reservas`, pero no contiene código ejecutable propio.