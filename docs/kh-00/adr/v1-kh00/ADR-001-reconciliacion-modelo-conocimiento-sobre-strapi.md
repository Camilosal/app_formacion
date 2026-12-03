# ADR-001: Reconciliación del Modelo de Conocimiento sobre Strapi v5

> Documento histórico de auditoría. Sus propuestas técnicas pueden haber sido sustituidas por KH-00R, KH-00R.1 y los ADR vigentes. Consultar el índice documental antes de implementar.

- **Estado:** Propuesto (para aprobación antes de KH-02)
- **Fecha:** 2026-11-27
- **Contexto:** `formacion_strapi` modela todo contenido bajo `programa -> modulo -> leccion`. Como resultado, 23 recursos descargables de *Espacios Plus* y *Marca Personal* (`modalidad=guia_kit`) fueron envueltos artificialmente en módulos y lecciones de 1 elemento, sin versionado ni gestión real de activos.
- **Decisión:** Introducir 5 colecciones aditivas en Strapi v5 (`recurso-conocimiento`, `version-recurso`, `activo-conocimiento`, `oferta-comercial`, `concesion-acceso`) y **conservar intactas** las colecciones `programa`, `modulo`, `leccion`, `edicion-cohorte`, `progreso-leccion`, `entrega-practica` y `certificado`. `programa` pasa a ser una relación opcional `1:1` (`programa_aprendizaje`) desde `recurso-conocimiento` para recursos que requieren aula interactiva o evaluación.
- **Alternativas descartadas:**
  1. Seguir agregando campos y bloques a `programa`: perpetúa módulos ficticios para planos/formatos y bloquea el versionado independiente y las múltiples ofertas comerciales.
  2. Reemplazar `programa` y `edicion-cohorte` por nuevas tablas eliminando las existentes: implicaría migración destructiva y ruptura del Studio (`/operacion/cursos`), importador Markdown y certificados.
- **Consecuencias:**
  - Cero migración destructiva; convivencia limpia durante la transición.
  - Los 43 programas existentes pueden ser proyectados 1:1 mediante backfill idempotente.
  - Requiere actualizar el Studio operativo para gestionar `KnowledgeResource`, `ResourceVersion` y `KnowledgeAsset` de forma dedicada.
