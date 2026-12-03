# ADR-004: Estrategia de URLs Canónicas y Retrocompatibilidad

> Documento histórico de auditoría. Sus propuestas técnicas pueden haber sido sustituidas por KH-00R, KH-00R.1 y los ADR vigentes. Consultar el índice documental antes de implementar.

- **Estado:** Propuesto (para aprobación antes de KH-02)
- **Fecha:** 2026-11-27
- **Contexto:** Existen 43 URLs públicas indexadas y referenciadas desde `iwage.co`, `reservas.iwage.co`, `espaciosplus.com` y `camilosaldarriaga.com` bajo el patrón `https://formacion.iwage.co/p/<slug>`, además de `/marca/<marca>`, `/aula/<programa>/<leccion>`, `/verificar/<codigo>` y los endpoints `GET /api/public/programas` y `GET /api/public/programas/[slug]`.
- **Decisión:**
  1. **Conservar `/p/<slug>` como URL canónica** de ficha pública tanto para programas formativos como para recursos descargables, kits, protocolos y eventos.
  2. Habilitar `/r/<slug>` opcionalmente únicamente como redirección permanente `301` hacia `/p/<slug>` si se desea semántica explícita de recurso en comunicaciones futuras, evitando contenido duplicado en buscadores.
  3. Conservar `/explorar`, `/marca/[marca]`, `/aula/[programa]/[leccion]`, `/mi-aprendizaje`, `/verificar/[codigo]` y los contratos JSON de `/api/public/programas*` y `/api/integrations/reservas/*` durante toda la transición.
- **Alternativas descartadas:**
  1. Mover las fichas de descargables a `/recursos/<slug>` rompiendo `/p/<slug>`: rompería enlaces existentes en `app_iwage`, `app_reservas` (`url_publica`) y `url_vitrina_origen`.
- **Consecuencias:**
  - Cero enlaces rotos en el ecosistema Iwagé y conservación de autoridad SEO.
  - Menor fricción de implementación en `app_iwage` y `app_reservas`.
