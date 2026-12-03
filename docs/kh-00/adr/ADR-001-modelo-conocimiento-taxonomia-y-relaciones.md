# ADR-001 (Revisado KH-00R.1): Modelo de Conocimiento, Seis Colecciones Aditivas, Taxonomía, Relaciones y Elegibilidad Comercial

- **Estado:** Aprobado (alcance exclusivo: staging — 2026-11-28)
- **Fecha:** 2026-11-27
- **Reemplaza/Amplía:** [`./v1-kh00/ADR-001-reconciliacion-modelo-conocimiento-sobre-strapi.md`](./v1-kh00/ADR-001-reconciliacion-modelo-conocimiento-sobre-strapi.md)

## Contexto

La auditoría `KH-00` comprobó que `formacion_strapi` (Strapi v5) fuerza los 43 registros existentes bajo `programa -> modulo -> leccion`, obligando a crear módulos y lecciones ficticios para los 23 `guia_kit` de Espacios Plus y Marca Personal. La revisión `KH-00R.1` (`AJ-01`, `AJ-06`) exige unificar explícitamente las **seis colecciones aditivas**, documentar sus invariantes estructurales y evitar la comercialización de recursos sin entregables reales mediante elegibilidad comercial (`release_readiness`).

## Decisión Propuesta

1. **Seis colecciones aditivas núcleo sobre Strapi v5 (`AJ-01`):**

| Entidad conceptual | Content type Strapi | Propósito |
|---|---|---|
| `KnowledgeResource` | `recurso-conocimiento` | Identidad canónica, tipo, modalidad, licencia, madurez, procedencia y publicación |
| `ResourceVersion` | `version-recurso` | Versionado semántico (`semver`), `changelog`, estado y marca `es_vigente` |
| `KnowledgeAsset` | `activo-conocimiento` | Activo entregable individual (`asset_key`, formato, visibilidad, driver, ruta privada, `sha256`, tamaño) |
| `CommercialOffer` | `oferta-comercial` | Condiciones comerciales, precio COP, `disponibilidad_comercial`, `version_scope`, `reservas_recurso_slug` |
| `AccessGrant` | `concesion-acceso` | Derecho efectivo e independiente del usuario sobre un recurso (ver `ADR-002`) |
| `ResourceRelation` | `relacion-recurso` | Relación semántica tipada entre recursos (`origen`, `destino`, `tipo_relacion`, orden, notas) |

2. **Once colecciones existentes conservadas y extendidas sin destrucción:**
   - Se conservan: `programa`, `modulo`, `leccion`, `edicion-cohorte`, `estudiante`, `matricula`, `progreso-leccion`, `entrega-practica`, `certificado`, `marca-origen` y `evento-inbox`.
   - La relación entre `recurso-conocimiento` y `programa` (`programa_aprendizaje`) es **opcional**. Un recurso descargable **no** requiere módulos, lecciones ni matrículas ficticias.
   - `programa`/`modulo` podrán referenciar recursos canónicos en `KH-05` para eliminar la duplicación actual de las 8 lecciones `campo-10-pasos` entre `escuela-operacion-iwagranja` y `iwg-ruta-*`.

3. **Invariantes obligatorias del modelo (`AJ-01`):**
   1. Un `KnowledgeResource` puede tener múltiples `ResourceVersion`.
   2. Un `KnowledgeResource` puede tener múltiples `CommercialOffer`.
   3. Una `ResourceVersion` puede contener múltiples `KnowledgeAsset`.
   4. Solo puede existir **una** versión marcada `es_vigente = true` por recurso (garantizado por validación transaccional e índice parcial único en PostgreSQL `WHERE es_vigente = true`).
   5. Toda `ResourceRelation` debe identificar explícitamente `origen`, `destino` y `tipo_relacion` (`part_of | requires | complements | derived_from | implements | supersedes | used_in | validated_by | related_to`).
   6. Impedir relaciones duplicadas `(origen, destino, tipo_relacion)`, autorreferencias (`origen == destino`) y ciclos en relaciones direccionales jerárquicas/prerrequisito (`part_of`, `requires`, `supersedes`).
   7. Las relaciones semánticas **no** sustituyen automáticamente el orden pedagógico, las actividades obligatorias ni los prerrequisitos internos de un `programa`.
   8. Los `KnowledgeResource` pueden reutilizarse en múltiples programas, rutas y experiencias sin duplicar su registro maestro.

4. **Separación de dimensiones independientes:**
   - `modalidad_entrega` (`descargable|asincrono|presencial|hibrido|sincronico|interactivo`), `licencia_tipo`, `madurez_tecnica` (`experimental|preliminar|revisado|validado|consolidado`), `estado_editorial` (`borrador|revision_tecnica|revision_editorial|publicado|en_actualizacion|archivado|retirado`), `procedencia_json` (`marca`, `autores`, `proyecto_ref`, `experimento_ref`, `bitacora_ref`, `fuente_externa_*`) y `disponibilidad_comercial` (`disponible|agotada|pausada|retirada`, más `preventa` reservado pero **deshabilitado en V1**).

5. **Elegibilidad de liberación comercial (`release_readiness`, `AJ-06`):**
   - Implementada como **servicio de dominio calculado** en backend (sin requerir nueva colección ni booleano persistido).
   - Evalúa en backend antes de activar oferta, sincronizar a Reservas, iniciar checkout/adquisición o tras retiro de versión/activo: recurso publicado, versión apta vigente, oferta activa y completa, licencia definida, política de actualizaciones definida, entregables obligatorios disponibles por tipo (`guía/protocolo/formato`, `plano/kit`, `curso`, `taller`, `evento`, `herramienta`, `paquete`), coherencia comercial y ausencia de bloqueos.
   - Una ficha puede permanecer publicada como informativa (*Próximamente*, *En preparación*, *Temporalmente no disponible*) cuando aún no cumpla `release_readiness`.

## Consecuencias

- Impide comercializar descargables sin sus archivos reales sin bloquear la visibilidad informativa de las fichas.
- Unifica inequívocamente el núcleo en **6 colecciones nuevas + 11 conservadas**.
