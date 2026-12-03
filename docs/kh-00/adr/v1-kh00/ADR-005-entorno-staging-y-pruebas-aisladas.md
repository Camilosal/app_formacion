# ADR-005: Entorno de Staging Aislado y Política de Pruebas Previas a Producción

> Documento histórico de auditoría. Sus propuestas técnicas pueden haber sido sustituidas por KH-00R, KH-00R.1 y los ADR vigentes. Consultar el índice documental antes de implementar.

- **Estado:** Propuesto (obligatorio antes de cualquier cambio de esquema en KH-01+)
- **Fecha:** 2026-11-27
- **Contexto:** Actualmente `formacion_web` y `formacion_strapi` corren directamente contra la base `formacion` en `sostenibilidad_db`, sin un par de contenedores `staging` equivalente al que ya existe para otros servicios (ej. `iwagranja-staging-*`). Además, la ejecución de `npm test` en el host falla en 5 de 13 archivos por ausencia de `node_modules` locales.
- **Decisión:**
  1. Ninguna migración de esquema Strapi, backfill de datos ni cambio de `nginx.conf` o webhooks de pago se aplicará directamente en producción sin haber pasado primero por un entorno **`formacion_staging`** (base de datos `formacion_staging` clonada sin secretos productivos + `formacion_staging_strapi` + `formacion_staging_app` apuntando a `reservas` sandbox/staging).
  2. La suite de pruebas unitarias e integración (`tests/*.test.mjs`) deberá ejecutarse dentro de un contenedor Node 22 con las dependencias completas del proyecto (o etapa `test` del `Dockerfile`) para garantizar `23/23` casos verdes antes de cualquier build de producción.
- **Alternativas descartadas:**
  1. Probar esquemas nuevos y scripts de backfill directamente sobre `formacion` en producción aprovechando que hay 0 matrículas: introduce riesgo innecesario de corrupción de los 43 programas publicados y de caída de `formacion.iwage.co`.
- **Consecuencias:**
  - Permite validar migración, rollback, webhooks Wompi sandbox y Playwright E2E con cero impacto en `https://formacion.iwage.co`.
