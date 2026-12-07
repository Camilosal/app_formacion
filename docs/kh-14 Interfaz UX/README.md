# Iwagé Conocimiento — paquete documental UX/UI

Fecha: 2026-12-07. Versión del paquete: 0.1.0.

## Orden de lectura

1. IC-UX-001 — Auditoría UX/UI y benchmark.
2. IC-UX-002 — Identidad visual y dirección artística (incluye tablero HTML).
3. IC-UX-003 — Arquitectura de experiencia **v0.2.0**, vigente.
4. IC-UX-004 — Iwagé Design System (catálogo HTML, tokens JSON, CSS e inventario CSV).
5. IC-UX-005 — Prototipos de interfaces (HTML y capturas PNG).
6. ADR-014 — Arquitectura de experiencia y sistema de diseño.
7. KH — Reconciliación arquitectónica, funcional, editorial y UX/UI.

## Ejecución

Las plantillas REC-00 a REC-06 se encuentran junto al documento KH. REC-00 contiene los hashes de los diez insumos principales; comprobados durante el empaquetado. REC-02 contiene referencias precargadas, no resultados de auditoría.

Los HTML son prototipos autónomos; no son código de producción. La versión histórica IC-UX-003 v0.1.0 se conserva en `historico/`; no usarla como insumo vigente.

Confirmar la numeración KH y la carpeta de destino con el repositorio. Ejecutar primero la reconciliación en modo de solo lectura respecto del producto; no desplegar el prototipo ni modificar código, datos o infraestructura.

DEC-EXP: evaluar al cierre del frente UX la necesidad de un subsistema de experimentación persistida (hipótesis, variables, tratamientos, iteraciones y criterios de validación). No constituye alcance aprobado de implementación.
