# Informe de cierre — KH-11.0-E y preparación del GO

> **Actualización posterior:** el usuario informó que el administrador retiró los volúmenes históricos al compilar main para liberar espacio. [Registro](evidencias/volumenes-staging-ausentes.txt). Esta comunicación actualiza el estado histórico de causa desconocida.

> **Actualización prioritaria:** los cinco volúmenes de staging inventariados antes no aparecen en la comprobación final. Su causa se desconoce; esta observación prevalece sobre afirmaciones anteriores de que seguían retenidos. [Evidencia y límites](evidencias/volumenes-staging-ausentes.txt).

**Fecha de corte:** 2026-12-05, Colombia. Este informe consolida las mediciones y actualizaciones posteriores de la carpeta; los documentos y evidencias enlazados contienen métodos y límites. No constituye aprobación del ADR ni autorización de implementación.

## 1. Resumen ejecutivo

Se reconciliaron los repositorios y el entorno efectivo, se prepararon diseño y decisiones, se ejecutó una regresión bilateral en laboratorio sintético sin red a producción y se creó y restauró un respaldo local de ambas bases y archivos. Se identificaron riesgos de integridad, outbox, trazabilidad de imágenes, aislamiento previo de staging y discrepancias del piloto.

**Recomendación: NO-GO para implementar KH-11.1 y NO-GO para venta real.** Puede revisarse y completarse el diseño documental. Faltan aprobación del ADR, cumplimiento de condiciones técnicas y operativas, y una autorización expresa y separada para iniciar KH-11.1; la venta tiene un gate adicional.

## 2. Estado efectivo de repositorios

| Repositorio | Estado local y alcance |
|---|---|
| Formación | `main` en `4339c5cc294634fbfbd919c6afb366d87c07b448`, tres commits después de la base auditada `176b7f327b0906fd0a9d72d39b9876f53d987b95`. Los tres rectores y los entregables KH-11 están sin seguimiento; no hay cambios versionados de código. |
| Reservas | `main` en `663a82d453acd92f88fde7f4ae9ace4a480b5ad7`, coincide con la base auditada y sin cambios locales observados. |

No se consultaron remotos en vivo ni se creó rama o commit. El estado de los archivos debe preservarse e incorporarse al control de versiones mediante el proceso autorizado. [Detalle](02-reconciliacion-entorno-efectivo.md#1-fuentes-y-repositorios).

## 3. Estado de infraestructura

En el corte se observaron ejecutándose Formación, Reservas, PostgreSQL, Redis y los workers descritos en el [inventario](02-reconciliacion-entorno-efectivo.md#2-infraestructura-observada). La identidad Git completa del despliegue no está probada: el ID de la imagen de Strapi de Formación en ejecución y el del worker de reintentos no son inspeccionables en el almacén local. Un archivo del worker coincide con el checkout e imagen web y un candidato pasó un ciclo sintético, sin demostrar equivalencia integral. No se reiniciaron servicios productivos.

El Compose anterior de staging conectaría Formación a la red compartida con producción; no se utilizó. El laboratorio nuevo se ejecutó con red `none` y bases/Redis efímeros, y fue destruido al terminar. Se preservaron los cinco volúmenes antiguos de staging. La medición de capacidad del servidor es puntual y debe repetirse antes del próximo ensayo o despliegue.

## 4. Diferencias frente a la auditoría bilateral

Los tres commits posteriores de Formación movieron la lógica de ficha, pero no eliminaron la decisión de oferta principal ni la condición por acceso anterior. En el código inspeccionado, Formación envía `formacion_snapshot`, pero no se encontró su persistencia receptora en los endpoints de Reservas examinados. La identidad de evento sintética colisionó para dos líneas del mismo target, y la DB de Formación carece del único físico esperado para inbox. La [matriz ADR y H-01–H-15](02-reconciliacion-entorno-efectivo.md#7-matriz-explícita-adr-009-v020-frente-al-entorno) indica alcance y evidencia de cada diferencia. Ninguna prueba aislada identifica por sí sola un incidente de cliente.

## 5. Hallazgos confirmados y nuevos

- **Comercial y derechos:** falta acreditar validación completa de órdenes compuestas, snapshot inmutable bilateral, ledger de unidades, agenda transversal por prestador y cobertura prepagada sin segundo cobro. Las reglas de cancelación y liquidación por prestación requieren diseño, decisión y pruebas.
- **Integridad:** `eventos_inbox.event_id` es nullable y no tiene único físico en el catálogo capturado, pese al esquema declarado. El preflight encontró cero IDs nulos o duplicados en ese corte, pero no prueba concurrencia segura.
- **Durabilidad:** el flujo inspeccionado puede intentar envío directo cuando falla el enqueue; si ambas vías fallan no está demostrada la recuperación durable. La prueba sintética de identidad confirma una colisión posible, no una pérdida real.
- **Riesgos adicionales:** 15 grupos de origen/slug duplicados en Espacios Plus, 14 con más de un recurso activo publicado; no se encontró en esos grupos el marcador de Formación examinado. Requieren revisión del propietario de ese dominio, sin atribuir automáticamente impacto a Formación. La configuración previa de staging y las imágenes no trazables afectan la seguridad del ensayo y rollback.

La clasificación completa, fuentes y limitaciones están en [reconciliación](02-reconciliacion-entorno-efectivo.md) y [preflight](evidencias/preflight-integridad-agregados.txt).

## 6. Estado de regresión

| Comprobación | Resultado y límites |
|---|---|
| Suite Formación | 211 aprobadas, ninguna fallida u omitida. |
| Suite Reservas | 150 aprobadas y tres omitidas; los tres escenarios se ejecutaron posteriormente por separado, uno con PostgreSQL y dos con Strapi/PostgreSQL, todos aprobados. No se repitió la suite completa sin omisiones. |
| Aplicaciones bilaterales sintéticas | Ambas aplicaciones y CMS reales: identidad, adquisición gratuita, descarga autorizada y denegada, disponibilidad, reserva y check-in repetido aprobados. El conductor originó sync, SSO y revocación firmados; no prueba su emisión automática ni el outbox completo. |
| Dependencias | Coinciden los metadatos de los tres árboles inspeccionados con sus lockfiles; falta integridad del contenido, instalación limpia y el árbol de Strapi de Formación. |
| Pago y obligaciones | Wompi Sandbox, pago, devolución, recuperación de outbox, carreras KH-11 y aceptación integral del piloto siguen pendientes. |

[Resultados y scripts](03-linea-base-regresion.md); [bilateral sintética](evidencias/tests-bilateral-sintetico.txt). La autorización recibida cubrió exclusivamente inicialización y migraciones existentes en bases sintéticas efímeras sin red hacia producción.

## 7. Estado del piloto anterior

El GET público actual mostró 34 fichas y cinco ofertas piloto adquiribles, frente a 42 fichas históricas. En la DB se contaron 34 recursos publicados y ocho retirados; la coincidencia aritmética no identifica los ocho del corte previo ni explica el motivo. La ficha de Café indicaba 09:00–13:00 frente a una franja reservable 09:00–12:00. Naturaleza indicaba 08:00–15:00 y cupo 12, pero se observaron dos franjas de hasta 12 cada una. Horas de Colombia. No se alteraron ofertas ni cupos; producto y Operaciones deben confirmar la intención y revisión del catálogo. La navegación y descarga autenticadas de Escuela BioCorral no se revalidaron.

## 8. Riesgos pendientes

1. **Implementación:** ADR y responsables sin aprobar, artefactos efectivos sin trazabilidad completa, staging integral/Wompi Sandbox incompletos y recuperación aún sin objetivos y simulacro funcional.
2. **Integridad:** ausencia de unicidad física en inbox, semántica de eventos por línea y tratamiento durable del fallo de enqueue; una consulta sin duplicados no sustituye constraints o mitigaciones de carrera.
3. **Piloto:** discrepancias de horario, capacidad y catálogo; duplicados de Espacios Plus como riesgo separado.
4. **Recuperación:** el backup nuevo comprobado no establece un punto común entre DB y archivos, ni incluye recuperación probada de propiedad/privilegios, copia externa cifrada, retención y objetivos RPO/RTO. Restaurar una base antigua después de ventas puede perder obligaciones y no es rollback ordinario.
5. **Gobierno:** `Centro_Mando_IA.md`, referenciado por `AGENTS.md` para operaciones sujetas al protocolo, no fue localizado en la ruta indicada; debe localizarse o resolverse su aplicación antes de esas operaciones.

## 9. Decisiones que requieren aprobación

Revisar el [diseño](05-diseno-detallado-propuesto.md), la [adenda](04-propuesta-adenda-adr-009.md) y las [decisiones D-KH11-01–14 y DP-001–014](06-decisiones-para-aprobacion.md); registrar aceptación o excepción, responsables y alcance. Producto/Operaciones deben resolver Café, Naturaleza, catálogo y responsables del piloto. Infraestructura y negocio deben acordar RPO/RTO, retención, cifrado y recuperación. Para venta se suman vigencia, cambios, no-show, devoluciones, prestación elegible, liquidación, impuestos, privacidad y soporte aplicables. No se han atribuido aprobaciones ni personas responsables sin confirmación.

## 10. Documentos y evidencias

El [índice KH-11](README.md) enlaza los tres rectores preservados, reconciliación, línea de pruebas, gate, adenda propuesta, diseño, decisiones, staging, recuperación y [borrador de acta](09-acta-solicitud-go.md). [Registro de evidencia](GATE-KH-11-EVIDENCIAS.md) y [historial](CHANGELOG.md) incluyen SQL de solo lectura y scripts de laboratorio. El respaldo local protegido se describe en [recuperación](08-recuperacion-y-rollback.md); no se añadieron dumps ni archivos de clientes al repositorio.

## 11. Recomendación

**NO-GO de implementación y NO-GO de venta.** El diseño documental puede seguir revisándose. Los resultados sintéticos, el respaldo local y la autorización limitada de laboratorio no aprueban el ADR, KH-11.1, migraciones productivas, despliegue o venta.

## 12. Condiciones exactas para iniciar KH-11.1

1. Aprobación del ADR/adenda, decisiones aplicables, alcance KH-11.1 y responsables; autorización de implementación distinta de la del laboratorio.
2. SHAs y artefactos compatibles e identificados, con dependencias verificadas y estrategia de compatibilidad/rollback; resolver la imposibilidad actual de inspeccionar las dos imágenes activas o justificar y ensayar candidatos.
3. Staging bilateral aislado, sin camino a producción, con pruebas adicionales de emisores/outbox, pagos en Wompi Sandbox y dependencias; la regresión gratuita ya aprobada se conserva como evidencia parcial.
4. Restricción o control compensatorio probado y riesgo aceptado para inbox; tratamiento y pruebas de durabilidad, duplicados y reintentos de outbox, manteniendo venta bloqueada.
5. Discrepancias de Café, Naturaleza, catálogo y riesgo de Espacios Plus resueltos o con mitigaciones aprobadas por sus titulares, sin cambios unilaterales de ofertas.
6. Respaldo y restauración con roles/archivos, consistencia o reconciliación de obligaciones, objetivos RPO/RTO, copia externa y cifrado acordados; simulacro de rollback con artefactos compatibles y plan de reparación hacia adelante.
7. Plan de PRs y flags desactivados por defecto, criterios de aceptación y migraciones futuras aditivas, cada migración o despliegue sujeto a autorización separada; preservar operación de derechos y reservas anteriores.

Las condiciones de venta real incluyen además el diseño implementado y probado con pagos, derechos, agenda, fallos y políticas aprobadas. El [gate](GATE-ENTRADA-KH11.md) y el [acta](09-acta-solicitud-go.md) son la lista revisable para las firmas futuras.

## 13. Corrección prioritaria posterior: volúmenes de staging

En la revisión final, los cinco volúmenes antiguos inventariados previamente **no aparecen** en Docker y sus directorios tampoco se localizaron. La causa y el impacto no están determinados; no existe evidencia suficiente para descartar una relación con acciones del entorno. La afirmación de la sección 3 de que se preservaron queda rectificada. No se recrearon ni se ha demostrado que el respaldo nuevo de producción contenga el estado previo de staging. [Evidencia y acciones pendientes](evidencias/volumenes-staging-ausentes.txt). Infraestructura y el propietario de esos datos deben determinar su contenido, la causa y la disponibilidad de copias antes de reconstruir staging. Este hallazgo se añade a los bloqueos de la sección 12.

El resultado de `docker volume ls` de las 18:59:12 UTC enumeró los cinco nombres; la comprobación de las 20:04 UTC no los encontró. Los eventos disponibles y la consulta privilegiada del journal no identificaron una eliminación en ese intervalo. Se desconoce la causa.

El detalle del conteo de la sección 7 corresponde al campo `estado_editorial`: 34 documentos en `publicado`, ocho en `retirado` y uno en `archivado`, según la [consulta agregada](evidencias/preflight-catalogo.txt). No se verificó correspondencia uno a uno entre esos documentos y los resultados públicos presentes o históricos.
