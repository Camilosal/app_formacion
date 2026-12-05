# Gate de entrada KH-11.1

> **GO de desarrollo KH-11.1:** el 5 de diciembre de 2026, el usuario aprobó el alcance acotado propuesto en la conversación: taxonomía, recurso y gobernanza compatibles, pruebas sintéticas en staging y venta nueva deshabilitada. Esta aprobación prevalece sobre los NO-GO históricos para comenzar ese desarrollo; no aprueba despliegue, migraciones en bases existentes ni venta real. Las decisiones comerciales y operativas posteriores se difieren a sus fases, sin considerarlas resueltas.

> **Aclaración vigente:** el usuario confirma que el contenido final está consolidado en producción y sincronizado con Git. La pérdida de los contenedores o volúmenes históricos no constituye por sí sola un motivo de NO-GO. Las validaciones pendientes deben identificarse por su evidencia concreta sobre KH-11 y la línea base actual.

> **Actualización posterior:** el usuario informó que el administrador retiró los volúmenes históricos al compilar main para liberar espacio, y que los productos estaban validados. Se trabajará con main y producción actuales sin repetir la acumulación de contenedores. [Registro y límites](evidencias/volumenes-staging-ausentes.txt); esta actualización prevalece sobre el texto histórico de causa desconocida.

> **Actualización prioritaria:** los cinco volúmenes de staging inventariados antes no aparecen en la comprobación final. Su causa se desconoce; esta observación prevalece sobre afirmaciones anteriores de que seguían retenidos. [Evidencia y límites](evidencias/volumenes-staging-ausentes.txt).

**Fecha:** 2026-12-05. **Recomendación:** GO condicionado únicamente para diseño documental y preparación del gate; **NO-GO para implementar KH-11.1 y para publicar servicios pagados** hasta cumplir las condiciones de sus respectivas secciones y recibir autorización expresa. El staging bilateral no está en ejecución ni ha sido revalidado. El ADR-009 continúa propuesto. Este documento no es un acta de aprobación.

## 1. Requisitos ya satisfechos y límites

- [x] Ubicados ambos repositorios, rectores v0.2.0 preservados y commits locales documentados; los remotos en vivo no se consultaron.
- [x] Infraestructura principal, workers y metadatos PostgreSQL inventariados en lectura, con imagen y commit distinguidos.
- [x] H-01–H-15 clasificados con nivel de evidencia; identificados nuevos riesgos y adenda propuesta.
- [x] Regresión local aislada de ambos repositorios ejecutada; un caso de carrera PostgreSQL adicional en base temporal pasó. Las omisiones se identifican en la [línea base](03-linea-base-regresion.md).
- [ ] Trazabilidad de imagen completa, staging bilateral seguro, aceptación integral del piloto, recuperación y políticas no están demostradas.

## 2. Condiciones para continuar el diseño detallado

Puede continuarse el diseño sin crear infraestructura ni cambiar esquemas: asignar responsables de Formación, Reservas, Operaciones, producto y validación comercial/jurídica; completar contratos y las decisiones D-KH11-01–14/DP-001–014; fijar semántica de identidades, flags, compensación y pruebas; y registrar la adenda propuesta. No calificar como operativo un entorno de staging hasta probarlo.

## 3. Condiciones acumulativas para solicitar inicio de implementación KH-11.1

1. **Decisión de gobierno:** aprobación explícita del ADR-009 y su adenda o resolución documentada de sus diferencias, alcance/numeración, responsables y riesgos; autorización expresa separada para KH-11.1. La presente orden no equivale a ninguna de esas aprobaciones.
2. **Revisiones e imágenes:** congelar ambos SHAs y hashes de artefactos de web/Strapi/worker; identificar la versión actualmente desplegada, resolver o justificar su compatibilidad y documentar la diferencia entre tag e imagen ejecutada.
3. **Staging bilateral comprobado:** Formación y Reservas con DB, Redis, almacenamiento, sesiones, credenciales, red, correo sink y Wompi Sandbox separados; ejecutar pruebas negativas que acrediten imposibilidad de acceder a producción. El preview que reutiliza secretos o rutas productivas no es aceptable.
4. **Regresión suficiente:** reproducir suites con dependencias verificadas; ejecutar los dos casos pendientes con Strapi/PostgreSQL aislados, tests bilaterales y recorridos de adquisición sandbox, activación, descarga autorizada y denegada, reserva, check-in y revocación. Registrar versión, datos sintéticos y resultados. Cualquier preparación que ejecute migraciones requiere autorización propia posterior.
5. **Integridad y durabilidad:** resolver el desajuste de unicidad de `eventos_inbox.event_id` y probar duplicados/carreras, o documentar un control compensatorio probado y riesgo aceptado por el responsable para el alcance estrictamente no comercial de KH-11.1. Diseñar tratamiento del fallo de enqueue y mecanismo de recuperación; mantener bloqueadas ventas nuevas hasta demostrarlo.
6. **Piloto sin regresiones:** investigar 42 frente a 34 fichas, definir horario de Café y modelo de aforo de Naturaleza; obtener acta de aceptación o mitigaciones verificables aprobadas por producto y operaciones sin cambiar unilateralmente las ofertas.
7. **Respaldo y reversión:** inventariar backups coherentes de ambas bases y archivos, verificar integridad y hacer restauración en entorno aislado; fijar RPO/RTO, margen de disco, responsables, compatibilidad de despliegue y procedimiento de preservación de obligaciones. La sola presencia de dumps no satisface este punto.
8. **Plan de cambio limitado:** PRs revisables, feature flags de servidor desactivados por defecto, migraciones aditivas aprobadas por separado, criterios de seguridad/accesibilidad y pruebas del bloque KH-11.1 sin alterar flujos existentes.

## 4. Condiciones adicionales para publicar servicios reales de pago

Además de la autorización separada de publicación: snapshot inmutable y autenticado antes de pagar; identidades únicas por orden, línea, componente y beneficiario; suma de precios, moneda y descuentos verificada en backend; outbox/inbox durables bajo carreras y reintentos; ledger y límites de saldo transaccionales; agenda por prestador sin solapamientos; cobertura prepagada sin segundo cobro; Saga y recuperación ensayadas. Deben aprobarse elegibilidad y habilitación profesional, vigencia, cancelación, reprogramación, inasistencia, devolución parcial, disputas, privacidad/retención, atribución, impuestos y liquidación por prestación. Deben superar pruebas de fallo, seguridad, carga, conciliación, restauración y aceptación del piloto ampliado en staging; disponer de observabilidad, responsables y rollback probado. Ninguna de estas condiciones se considera satisfecha por los tests unitarios de esta orden.

## 5. Ramas, despliegue y rollback propuestos

- Tras autorización, crear ramas separadas desde SHAs aprobados, por ejemplo `codex/kh-11-1-formacion` y `codex/kh-11-1-reservas` donde corresponda. No se crearon ramas ni se integró trabajo local. Definir contrato bilateral y compatibilidad antes de fusionar; no desplegar Reservas o Formación por suposición de sincronía.
- Orden futuro sujeto a aprobación: (1) catálogo de invariantes, preflight sin datos personales y compatibilidad; (2) cambios aditivos e índices/constraints de idempotencia en cada DB, con `btree_gist` solo si se aprueba y es necesario; (3) productores/consumidores capaces de leer formatos viejo y nuevo; (4) snapshots y ledger; (5) agenda y compensaciones; (6) liquidación. Probar cada migración y reversión en copias sintéticas, sin migraciones en esta orden.
- Flags **propuestos, inexistencia/implementación aún no verificada**: `KH11_ENABLED`, `KH11_CATALOG_ENABLED`, `KH11_CHECKOUT_ENABLED`, `KH11_ENTITLEMENTS_ENABLED`, `KH11_BOOKING_ENABLED`, `KH11_SETTLEMENT_ENABLED`, por defecto `false`. Su diseño debe preservar lectura y operación de obligaciones ya creadas aunque se deshabilite la venta. Registrar versión de flag por evento cuando corresponda.
- En staging verificar identidad de artefactos, aislamiento negativo, health, contratos, duplicados, dos líneas del mismo recurso, pagos y reintentos, carreras de saldo/agenda, compensaciones, cancelaciones, devolución y conciliación. Después someter a aprobación explícita cualquier promoción.
- Rollback: detener nuevas adquisiciones mediante flag; conservar servicios mínimos para cumplir reservas y derechos; capturar estado y posiciones de colas; revertir solo a binarios compatibles con datos/eventos nuevos; reprocesar idempotentemente y conciliar pagos, derechos, agenda y liquidaciones. Reversión insegura si se pierden snapshots/ledger, se han producido pagos o prestaciones no interpretables por el código anterior, hay eventos en vuelo, el esquema no es compatible o el backup no es recuperable. En esos casos usar reparación hacia adelante y conciliación; no restaurar destructivamente producción sin decisión específica.

## 6. Riesgos y responsables pendientes

Son bloqueantes para implementación los puntos no satisfechos del apartado 3; para venta, todos los del apartado 4. Para diseño documental son tolerables temporalmente los entornos apagados y la falta de datos de clientes, siempre que no se interpreten como pruebas superadas. La asignación de responsables, plazos y aceptación de riesgos corresponde al responsable del proyecto; no se ha recibido aprobación.

## 7. Complemento de aislamiento y gobierno

Conservar los cinco volúmenes de staging relacionados en [02](02-reconciliacion-entorno-efectivo.md#9-recursos-de-staging-retenidos-nulabilidad-y-gobierno): existen aunque no haya contenedores ni redes de staging activos. Antes de reutilizarlos, determinar propiedad, contenido, aislamiento y estrategia de recuperación; no presumir que son desechables. Verificar además la nulabilidad física de identificadores críticos y el manejo de nulos en las pruebas de unicidad.

El `AGENTS.md` global remite a `Centro_Mando_IA.md` para operaciones multiagente o de misión crítica; el archivo no se encontró en la ruta declarada. Localizar el protocolo aplicable o resolver esa dependencia de gobierno antes de ejecutar operaciones sujetas a él.

## 8. Actualización posterior de evidencia y autorización

La autorización específica solicitada para inicializar Strapi y ejecutar migraciones existentes **se recibió solo para bases sintéticas nuevas, efímeras y sin conectividad a producción**. Los dos tests de Strapi/PostgreSQL que estaban pendientes pasaron por separado, así como una regresión funcional de Formación con Reservas simulado. La [actualización de regresión](03-linea-base-regresion.md#3-actualización-de-regresión-sintética) distingue resultados y límites; no hubo pago ni prueba Wompi Sandbox.

Se creó un respaldo nuevo de ambas bases y archivos y se restauró en un laboratorio sin red; el detalle y las garantías aún no demostradas están en [recuperación y rollback](08-recuperacion-y-rollback.md). Se prepararon [diseño](05-diseno-detallado-propuesto.md), [decisiones](06-decisiones-para-aprobacion.md) y [borrador de acta](09-acta-solicitud-go.md). Estas evidencias sustituyen únicamente las afirmaciones históricas de que esas pruebas y la restauración aún no se habían realizado; **no cierran** las condiciones acumulativas ni cambian el NO-GO de implementación o venta. El acta contiene el estado vigente y pendientes por responsable.

## 9. Actualización: regresión bilateral sintética

Pasó una [regresión bilateral en red aislada](evidencias/tests-bilateral-sintetico.txt) con las aplicaciones y CMS reales: reserva presencial desde Formación hacia Reservas y check-in idempotente, además de acceso gratuito, SSO y descarga. El emisor de SSO/revocación y la llamada de sincronización fueron el conductor sintético; no se probaron el outbox integral, Wompi Sandbox ni la venta. Esta evidencia reemplaza la falta histórica de prueba bilateral mencionada arriba, pero no cierra el gate integral ni altera el NO-GO de implementación y venta.

## 10. Actualización prioritaria: volúmenes no localizados

Los cinco volúmenes de staging inventariados anteriormente no aparecen en el control final de Docker ni sus directorios existen en el almacén del daemon. La causa es desconocida y no hay evidencia suficiente para atribuirla o descartarla; [ver registro](evidencias/volumenes-staging-ausentes.txt). Esta actualización sustituye el estado histórico de retención del apartado 7. Investigar con Infraestructura y el responsable de los datos antes de reconstruir o recuperar staging; no afirmar que la copia de producción cubre esos volúmenes. El NO-GO se mantiene.

## 11. Actualización: criterio del usuario sobre la línea base

El usuario informó que los volúmenes se perdieron al ser retirados por el administrador durante la compilación de main, para recuperar espacio ocupado por 24 contenedores con avances parciales; también indicó que los productos ya estaban validados. Se registra como información del usuario, sin afirmar que se haya identificado el comando de borrado en el journal o que los resultados concretos de las pruebas de KH-11 se hayan vuelto a ejecutar.

La línea de trabajo será el main local y la situación actual de producción. Recuperar los volúmenes históricos no es requisito para continuar el análisis ni las pruebas puras locales; no se van a recrear por defecto. La pérdida no deshace por sí misma la validación de productos comunicada por el usuario. Se conservan las restricciones pertinentes de separación de datos y de pruebas sin efectos sobre producción. Los demás pendientes técnicos y de decisión documentados en el acta mantienen su estado; esta nota no aprueba KH-11.1 ni la venta.
