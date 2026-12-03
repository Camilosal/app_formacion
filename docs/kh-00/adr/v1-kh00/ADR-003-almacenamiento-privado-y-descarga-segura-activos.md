# ADR-003: Almacenamiento Privado de `KnowledgeAsset` y Descarga Segura Controlada por BFF

> Documento histórico de auditoría. Sus propuestas técnicas pueden haber sido sustituidas por KH-00R, KH-00R.1 y los ADR vigentes. Consultar el índice documental antes de implementar.

- **Estado:** Propuesto (para aprobación antes de KH-01)
- **Fecha:** 2026-11-27
- **Contexto:** La auditoría detectó dos fallos críticos en `app_formacion`: (1) `formacion_app` no tiene montado `/app/private-files` en `docker-compose.yml`, haciendo imposible servir rutas privadas; (2) `subir-recurso.ts` usa `POST /api/upload` de Strapi, que guarda en `/public/uploads`, ruta servida directamente por Nginx sin validación de sesión ni matrícula. Además, la ruta `/api/descargas/[leccionId]/[bloqueIndex]` depende de un índice posicional inestable.
- **Decisión:**
  1. Montar `./data/app_formacion/strapi/private-files:/app/private-files` también en `formacion_app` dentro de `docker-compose.yml` (respetando aislamiento y permisos).
  2. Almacenar todo binario entregable privado (`KnowledgeAsset` con `visibilidad = solo_grant`) exclusivamente bajo `/app/private-files` y **nunca** en `/public/uploads` (reservado únicamente para portadas/imágenes públicas).
  3. Servir descargas exclusivamente a través de `GET /api/assets/[assetKey]/download` en el BFF Astro, validando `AccessGrant` (`activo` y no expirado) o `matricula` legacy, previniendo path traversal y emitiendo `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff` y `ETag` (`sha256`).
- **Alternativas descartadas:**
  1. Confiar en URLs ofuscadas en `/uploads/*`: vulnerable a enumeración o compartición directa de URL sin revocación posible.
  2. Mantener la lectura vía HTTP interno a `formacion_strapi/uploads` sin token ACL por usuario: no escala ni protege archivos privados si Nginx sigue proxiando `/uploads`.
- **Consecuencias:**
  - Garantiza revocación inmediata ante reembolso (`grant.revoked` -> `403`).
  - Desacopla la URL de descarga de la posición del bloque en una lección.
