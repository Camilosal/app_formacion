---
id: AY-39
familia: ayuda
titulo: Reconocer recursos y sesiones ya adquiridos
slug: reconocer-recursos-y-sesiones-adquiridos
audiencias: [beneficiario, comprador]
tipo_documental: referencia
lote: F
prioridad: P0
estado: publicada
version_contenido: 0.1.0
---

# Reconocer recursos y sesiones ya adquiridos

> **Estado:** en desarrollo. Este artículo describe el mecanismo esperado cuando la funcionalidad de rutas esté habilitada.

## Resultado

El sistema reconoce los recursos y sesiones que ya adquiriste para evitar doble cobro o doble asignación.

## Cuándo aplica

- Cuando adquieres una **ruta** que incluye recursos que ya compraste individualmente.
- Cuando adquieres una ruta que incluye **sesiones de acompañamiento** que ya tienes.
- Cuando un recurso de la ruta ya está completado.

## Qué se reconoce

| Recurso ya adquirido | Efecto en la ruta |
|---|---|
| Curso comprado individualmente | Se incluye en la ruta sin cobro adicional. |
| Guía o plantilla comprada | Se incluye en la ruta sin cobro adicional. |
| Sesiones de acompañamiento compradas | Se reconocen en la ruta sin doble asignación. |
| Recurso ya completado | Se marca como completado en la ruta. |

## Qué no se reconoce automáticamente

- Recursos adquiridos con una licencia diferente (ej. licencia personal vs. comercial).
- Recursos adquiridos para otra cuenta.
- Sesiones de acompañamiento ya consumidas (agotadas o vencidas).

## Cómo funciona

1. Al adquirir una ruta, el sistema identifica los recursos que ya tienes.
2. El precio de la ruta se ajusta para no cobrar los recursos ya adquiridos.
3. Los recursos se vinculan a tu ruta automáticamente.
4. Las sesiones se reconocen en tu saldo de acompañamiento sin duplicar.

## Verificación

Después de adquirir una ruta, verifica en **Mi Aprendizaje** que:

- Los recursos ya adquiridos aparecen en la ruta.
- El precio reflejó el descuento correspondiente.
- Las sesiones no se duplicaron en tu saldo.

## Si hay un error

Si un recurso ya adquirido no se reconoce:

1. Revisa que la cuenta sea la misma.
2. Verifica que el recurso esté activo (vigencia no vencida).
3. Contacta a [soporte](/ayuda/contactar-soporte/) (AY-35) con tu número de orden original y el de la ruta.

## Estado actual

El mecanismo de reconocimiento de derechos está en desarrollo como parte de la fase 2. Cuando esté disponible, se aplicará automáticamente en el checkout de rutas.

## Enlaces relacionados

- [Qué es una ruta](/ayuda/que-es-una-ruta-de-conocimiento-aplicado/) (AY-36)
- [Elegir una ruta](/ayuda/elegir-ruta-segun-objetivo/) (AY-37)
- [Condiciones de compra](/confianza/condiciones-de-compra/) (CF-04)
