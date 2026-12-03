# ADR-002: Unificación de `AccessGrant` y Matrícula sin Identidad ni Comercio Paralelos

> Documento histórico de auditoría. Sus propuestas técnicas pueden haber sido sustituidas por KH-00R, KH-00R.1 y los ADR vigentes. Consultar el índice documental antes de implementar.

- **Estado:** Propuesto (para aprobación antes de KH-03)
- **Fecha:** 2026-11-27
- **Contexto:** `app_reservas` ya centraliza la identidad de usuario final (`users-permissions` + `clientes`), la pasarela Wompi, órdenes, reservas, reembolsos y el portal `/mi-cuenta`. `app_formacion` ya consume esa identidad vía SSO HMAC / Magic Link y activa `matricula` por webhook idempotente (`evento-inbox`).
- **Decisión:**
  1. Mantener **100% de la identidad, autenticación por contraseña, checkout Wompi, órdenes, disponibilidad y reservas** en `app_reservas`. No crear pasarela, carrito ni tabla de usuarios con contraseña en `app_formacion`.
  2. Crear `concesion-acceso` (`AccessGrant`) en `formacion_strapi` como registro maestro de derechos de acceso a cualquier `KnowledgeResource`, activado por el mismo canal HMAC idempotente (`eventos_inbox`) desde `app_reservas`, SSO de `app_gallinero` (`entitlements`), inscripción gratuita o beca administrativa.
  3. Cuando el `KnowledgeResource` tenga `programa_aprendizaje`, el controlador transaccional crea/actualiza simultáneamente `concesion-acceso` y `matricula` vinculados `1:1`.
- **Alternativas descartadas:**
  1. Crear checkout Wompi o usuarios locales dentro de `app_formacion`: violaría la restricción arquitectónica y fragmentaría Mi Cuenta.
  2. Usar `matricula` también para descargas simples de un PDF/DXF: mezcla estados académicos (`progreso_pct`, `asistencia_confirmada_at`) con derechos de descarga y complica la biblioteca unificada.
- **Consecuencias:**
  - `reservas.iwage.co/mi-cuenta/aprendizaje` y `formacion.iwage.co/mi-aprendizaje` comparten una única fuente de derechos (`AccessGrant`).
  - Se mantiene retrocompatibilidad con `POST /api/integrations/reservas/enrollment` y `GET /api/integrations/reservas/mis-cursos`.
