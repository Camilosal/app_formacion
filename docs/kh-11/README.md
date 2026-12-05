# KH-11 — Reconciliación y gate de entrada

> **Estado vigente:** GO de desarrollo de KH-11.1 aprobado por el usuario el 5 de diciembre de 2026 para el alcance y límites registrados en el [gate](GATE-ENTRADA-KH11.md). La publicación y venta mantienen sus condiciones posteriores. Los estados NO-GO anteriores se conservan como historia.

> **Aclaración vigente:** según confirma el usuario, el contenido final está consolidado en producción y sincronizado con Git. La pérdida del staging histórico no es por sí sola motivo de NO-GO para KH-11.

> **Actualización posterior:** el usuario informó que el administrador retiró los volúmenes al compilar main porque los contenedores y avances parciales llenaban el disco. Los productos estaban validados; se trabajará sobre main y la producción actuales, sin repetir esa acumulación. [Registro y alcance](evidencias/volumenes-staging-ausentes.txt).

**Corte:** 5 de diciembre de 2026, hora de Colombia. **Estado:** diseño documental condicionado; implementación y publicación de servicios de pago no autorizadas. Esta carpeta incorpora la evidencia de KH-11.0-E sin alterar los documentos rectores recibidos.

## Documentos rectores, conservados en su versión original

- [ADR-009 v0.2.0: acompañamiento especializado](../kh-00/adr/ADR-009-ADR-009-acompanamiento-especializado-y-transferencia-conocimiento-aplicado.md): propuesto; pendiente de aprobación.
- [KH-11 — Plan maestro y backlog v0.2.0](KH-11-Plan-maestro-y-backlog-v0.2.0.md): plan propuesto.
- [KH-11.0 — Informe de reconciliación bilateral v0.2.0](KH-11.0-Informe-reconciliacion-v0.2.0.md): línea base estática; sus resultados históricos no se presentan como mediciones actuales.

Los tres archivos estaban ya presentes y sin seguimiento de Git al recibir la orden; se conservan íntegros. La versión v0.2.0 coincide entre ellos. Sus ubicaciones sugeridas se resuelven con este índice y el acceso trazable siguiente, sin sustituir ni duplicar el informe original.

## Entregables de KH-11.0-E

1. [Informe arquitectónico y trazabilidad](01-informe-reconciliacion-arquitectonica.md).
2. [Entorno efectivo, diferencias ADR y hallazgos H-01–H-15](02-reconciliacion-entorno-efectivo.md).
3. [Línea base de regresión y piloto](03-linea-base-regresion.md).
4. [Gate de entrada KH-11.1](GATE-ENTRADA-KH11.md).
5. [Registro de evidencias y procedimientos reproducibles](GATE-KH-11-EVIDENCIAS.md).
6. [Adenda propuesta al ADR-009](04-propuesta-adenda-adr-009.md), sin aprobación ni sustitución de v0.2.0.
7. [Historial de cambios](CHANGELOG.md).

Los metadatos de PostgreSQL y la prueba sintética están en [evidencias](evidencias/). Los resultados se refieren al instante observado y a los commits indicados; no establecen la identidad completa del código desplegado. La recomendación y las condiciones de inicio constan en el gate.

## Avance posterior hacia la solicitud de GO

La información siguiente actualiza los estados históricos que aparecen en encabezados anteriores; la recomendación vigente continúa siendo **NO-GO para implementación y venta**.

8. [Diseño detallado propuesto](05-diseno-detallado-propuesto.md) y [decisiones para aprobación](06-decisiones-para-aprobacion.md).
9. [Staging y regresión](07-staging-y-regresion-go.md), con autorización limitada a DB sintéticas y resultados nuevos.
10. [Recuperación y rollback](08-recuperacion-y-rollback.md), con copia y restauración aislada y sus límites.
11. [Borrador de solicitud de GO de implementación](09-acta-solicitud-go.md), con responsables propuestos, bloqueantes y casillas sin firmar.

Las pruebas y respaldos no aprueban el ADR, la implementación, migraciones en ambientes existentes ni la venta. Los resultados de pruebas anteriores se preservan como historia; las actualizaciones posteriores prevalecen cuando difieren.
12. [Informe de cierre consolidado KH-11.0-E](10-informe-cierre-kh11-0e.md), con los doce puntos solicitados y las condiciones exactas de entrada.

**Corrección prioritaria del corte final:** los cinco volúmenes históricos de staging registrados antes ya no aparecen en Docker; la causa es desconocida. La [comprobación](evidencias/volumenes-staging-ausentes.txt) y la [actualización del informe](10-informe-cierre-kh11-0e.md#13-corrección-prioritaria-posterior-volúmenes-de-staging) prevalecen sobre cualquier referencia anterior a que seguían retenidos. El respaldo nuevo corresponde a producción, no a ese staging.

13. [Revalidación posterior del GO](11-revalidacion-go-20261205.md): colisión reproducida, estado de volúmenes y comparación de dependencias de una imagen candidata de Strapi Formación. La comparación es parcial y no demuestra identidad con la imagen activa. El NO-GO permanece vigente.
