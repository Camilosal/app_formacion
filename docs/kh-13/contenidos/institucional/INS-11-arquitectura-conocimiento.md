---
id: INS-11
familia: institucional
titulo: Arquitectura del conocimiento
slug: arquitectura-conocimiento
audiencias: [visitante]
tipo_documental: pagina_institucional
lote: G
prioridad: P1
estado: publicada
version_contenido: 0.1.0
---

# Arquitectura del conocimiento

La arquitectura del conocimiento de Iwagé Conocimiento organiza las identidades, versiones, relaciones y ofertas del portal. Su propósito es que cada recurso sea trazable, versionado y coherente con su contexto.

## Identidades

Cada entidad del portal tiene una identidad propia:

| Entidad | Identidad |
|---|---|
| **Recurso** | Curso, guía o plantilla con contenido y metadatos. |
| **Oferta** | Recurso o composición con precio y condiciones comerciales. |
| **Adquisición** | Registro de la compra con condiciones congeladas. |
| **Derecho** | Acceso resultante de una adquisición (licencia, vigencia). |

Las identidades se mantienen separadas: un recurso puede tener varias ofertas, una oferta puede generar varias adquisiciones, y cada adquisición tiene sus propios derechos.

## Versiones

Cada recurso se versiona. Las versiones permiten:

- Trazar la evolución del contenido.
- Conservar el historial de cambios.
- Mantener los accesos de compradores anteriores.

Una nueva versión no afecta las adquisiciones anteriores: cada comprador conserva las condiciones de su oferta original.

## Relaciones

Los recursos pueden relacionarse entre sí:

- Un recurso puede referenciar a otro (sin clonarlo).
- Una ruta (fase 2) compone recursos existentes.
- Las dependencias son visibles en el Studio editorial.

## Ofertas vs. rutas

- Una **oferta** es una composición comercial: define precio, componentes y condiciones de venta.
- Una **ruta** es una composición pedagógica: organiza recursos alrededor de un objetivo de aprendizaje.
- No son lo mismo: una ruta puede incluir ofertas, pero la ruta en sí no es una oferta.

## Principios

- **Trazabilidad:** cada entidad tiene origen y versión.
- **No clonación:** las composiciones referencian, no copian.
- **Congelamiento:** las condiciones de cada adquisición se preservan.
- **Separación de identidades:** recurso, oferta, adquisición y derecho son distintos.

## Enlaces relacionados

- [Metodología](/nosotros/metodologia/) (INS-05)
- [Tipos de recursos](/ayuda/tipos-de-recursos/) (AY-02)
- [Qué es una ruta](/ayuda/que-es-una-ruta-de-conocimiento-aplicado/) (AY-36)
