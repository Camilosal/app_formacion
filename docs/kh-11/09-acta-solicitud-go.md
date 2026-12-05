# 09 — Borrador de solicitud de GO para implementar KH-11.1

> **GO de desarrollo KH-11.1 registrado:** el usuario aprobó el 5 de diciembre de 2026 el alcance acotado presentado en la conversación: representación canónica, modalidad y agendamiento como dimensiones separadas, gobernanza y controles de publicación, compatibilidad con recursos existentes y validación sintética en staging. Se difieren compra, pagos, ledger y agenda operativa; la venta nueva permanece deshabilitada. No se atribuye con esta aprobación un GO para migrar bases existentes, desplegar o vender.

> **Aclaración vigente:** el usuario confirma que el contenido final está consolidado en producción y sincronizado con Git. La ausencia de los contenedores o volúmenes históricos no constituye por sí sola un motivo de NO-GO; las condiciones restantes deben vincularse a riesgos y evidencias concretas de KH-11.

> **Actualización posterior:** el usuario informó que el administrador retiró los volúmenes históricos al compilar main para liberar espacio, y que los productos estaban validados. Se trabajará con main y producción actuales sin repetir la acumulación de contenedores. [Registro y límites](evidencias/volumenes-staging-ausentes.txt); esta actualización prevalece sobre el texto histórico de causa desconocida.

> **Actualización prioritaria:** los cinco volúmenes de staging inventariados antes no aparecen en la comprobación final. Su causa se desconoce; esta observación prevalece sobre afirmaciones anteriores de que seguían retenidos. [Evidencia y límites](evidencias/volumenes-staging-ausentes.txt).

**Corte:** 2026-12-05, hora de Colombia. **Estado:** preparación en curso; no presentada ni aprobada. **Recomendación actual:** NO-GO de implementación y NO-GO de venta real. Esta acta reúne las pruebas disponibles y lo que debe firmarse; no cambia el ADR ni sustituye la decisión del responsable.

## Decisión que se solicita preparar

Autorizar, cuando se satisfaga el gate, exclusivamente la implementación de KH-11.1 sobre las revisiones acordadas, con cambios revisables, flags de servidor apagados por defecto y sin vender ni desplegar. La aprobación de ADR/adenda, una migración sobre cualquier base no sintética, el despliegue y la venta tienen autorizaciones separadas. La aprobación para inicializar Strapi en bases sintéticas no constituye ninguna de ellas.

| Alcance | Estado | Responsable que debe decidir |
|---|---|---|
| Diseño técnico | [Propuesta detallada](05-diseno-detallado-propuesto.md), [adenda](04-propuesta-adenda-adr-009.md) y [decisiones](06-decisiones-para-aprobacion.md) preparadas; pendiente revisión, ajustes y aprobación. | Responsable de arquitectura y titulares de Formación y Reservas; propietario del proyecto firma el ADR. |
| KH-11.1 con venta apagada | **NO-GO:** faltan condiciones de esta acta y aprobación expresa. | Propietario del proyecto, con conformidad técnica y de Operaciones. |
| Venta real | **NO-GO:** faltan desarrollo posterior, pruebas, operación y aprobaciones comerciales. | Propietario comercial y operativo, además de responsables técnicos y los que correspondan a privacidad y finanzas. |

Los roles son propuestas: no se han asignado personas ni aceptado riesgos. Cuando exista una designación debe quedar registrada con fecha y alcance.

## Evidencia reunida

- **Línea base:** Formación `4339c5cc294634fbfbd919c6afb366d87c07b448`; Reservas `663a82d453acd92f88fde7f4ae9ace4a480b5ad7`. Las suites originales dieron 211 aprobadas en Formación y 150 aprobadas con tres omitidas en Reservas. Los tres escenarios omitidos se ejecutaron después, cada uno en su entorno sintético correspondiente: uno con PostgreSQL y dos con Strapi/PostgreSQL reales; [resultados](03-linea-base-regresion.md#3-actualización-de-regresión-sintética).
- **Formación sintética:** adquisición gratuita, SSO, archivo íntegro autorizado, denegación anónima y tras revocación firmada pasaron con Reservas simulado. [Evidencia](evidencias/tests-formacion-staging-sintetico.txt). Esto no prueba una compra pagada.
- **Aislamiento:** infraestructura de PostgreSQL/Redis con red `none` y pruebas negativas contra servicios productivos; las inicializaciones de Strapi y migraciones automáticas se hicieron únicamente en DB nuevas y efímeras, de acuerdo con la autorización expresa recibida. [Plan](laboratorio/PLAN-STRAPI-Y-REGRESION.md) y [aislamiento](evidencias/aislamiento-infra-kh11.txt).
- **Integridad observada:** en el corte leído no hubo IDs de inbox duplicados o nulos; falta unicidad física y la lectura no demuestra seguridad bajo carrera. Se detectaron 15 grupos de origen/slug duplicados de Espacios Plus, 14 con más de un documento activo publicado, sin los marcadores de Formación consultados; esto pide revisión propia y no demuestra compras de Formación afectadas. [Agregados](evidencias/preflight-integridad-agregados.txt).
- **Recuperación parcial:** se guardaron y verificaron dumps de ambas bases y copia de archivos privados/públicos. En restauración aislada se obtuvieron 127 y 65 tablas, más 16 archivos privados íntegros. No se demostraron un punto conjunto consistente, propietarios/permisos, recuperación fuera del servidor ni RPO/RTO. [Informe](08-recuperacion-y-rollback.md).
- **Piloto anterior:** 34 fichas actuales frente a 42 históricas; en el corte hay 34 recursos publicados y ocho retirados, pero la suma no prueba que sean los ocho desaparecidos ni el motivo. Las cinco ofertas piloto observadas siguen adquiribles. Café y Naturaleza presentan diferencias de horario/aforo que requieren aceptación de producto y operación antes de modificar ofertas. [Detalle](03-linea-base-regresion.md#2-estado-del-piloto-anterior).

## Pendientes para solicitar el GO de implementación

| Pendiente | Evidencia de cierre exigida | Responsable propuesto |
|---|---|---|
| Aprobaciones de diseño | ADR-009 y adenda revisados, D-KH11-01–14 y DP-001–014 resueltas o diferidas con justificación, alcance KH-11.1 y responsables firmados. | Propietario + arquitectura + ambos equipos. |
| Artefactos y compatibilidad | Identificar/recuperar o reconstruir y ensayar artefactos compatibles para Strapi de Formación y worker de Reservas; vincular commit, dependencias y digest sin atribuciones supuestas. Las imágenes ejecutadas de ambos no aparecen en el almacén local; no se probó que puedan recrearse. | Formación + Reservas + infraestructura. |
| Staging bilateral integral | Evidencia nueva de ambas aplicaciones aisladas, autenticación, archivos, correo sink, reservas/check-in, reintentos y control de acceso; acceso a Wompi Sandbox únicamente por salida segregada y negativa hacia producción. Acordar credenciales de prueba y verificar dependencias con lockfiles. | Ambos equipos + infraestructura/QA. |
| Inbox/outbox y carreras | Constraint o control compensatorio probado y aceptado para unicidad/no nulidad, duplicados y carrera; plan y pruebas de entrega durable y recuperación cuando falla enqueue. Mantener venta bloqueada. | Ambos equipos + propietario del riesgo. |
| Piloto | Resolver Café y Naturaleza, aceptar o corregir las diferencias bajo autorización separada; investigar ocho fichas y revisar duplicados de Espacios Plus sin atribuirlos a Formación. | Producto + Operaciones + dueño de Espacios Plus. |
| Recuperación | Acordar RPO/RTO, frecuencia, retención, cifrado, copia externa, responsables, punto de consistencia o reconciliación entre ambas DB y archivos; ensayar propietarios/permisos y rollback con obligaciones preservadas. | Infraestructura + Operaciones + responsables de pagos y datos. |
| Plan de cambio | PRs y fronteras revisables; flags de servidor, compatibilidad y migraciones aditivas futuras documentados y autorizados por separado; criterios de prueba y rollback. | Ambos equipos + arquitectura. |

Los cinco volúmenes de staging preexistentes permanecen retenidos; antes de reutilizarlos deben conocerse propiedad, contenido e aislamiento. El protocolo `Centro_Mando_IA.md` referido por `AGENTS.md` no apareció en la ruta indicada: localizarlo o resolver formalmente esa dependencia antes de operaciones sujetas al protocolo.

## Condiciones adicionales antes de venta real

Sin limitar el gate de implementación: snapshot bilateral autenticado y persistido antes del pago; precios y sumas verificados; idempotencia y entrega durable; ledger y agenda con garantías transaccionales; reserva prepagada sin doble cobro; recuperación de estados ambiguos; conciliación de pagos, derechos, reservas y liquidación; pruebas de fallos y de Wompi Sandbox. Producto, Operaciones, finanzas y privacidad deben aprobar las condiciones de servicio, habilitación, vigencia, cambios, cancelación, no-show, devoluciones, datos y soporte. La verificación de un respaldo o una compra gratuita sintética no equivalen a ninguna de estas aprobaciones.

## Casillas de firma — sin completar

- [ ] ADR/adenda, decisiones y excepciones revisados y aprobados: responsable, fecha y enlace.
- [ ] Condiciones de implementación satisfechas y riesgos aceptados: responsables, evidencia y fecha.
- [ ] GO separado para implementar KH-11.1, con alcance, flags y ramas autorizadas: responsable y fecha.
- [ ] GO separado para migración o despliegue futuro, cuando proceda: responsable y fecha.
- [ ] GO separado para venta real, cuando se completen sus requisitos: responsables y fecha.

## Actualización: resultado bilateral sintético

La [prueba bilateral sintética](evidencias/tests-bilateral-sintetico.txt) posterior pasó con ambas aplicaciones y CMS reales: adquisición gratuita, descarga, disponibilidad, reserva presencial y check-in idempotente. La sincronización, el SSO y la revocación se dispararon mediante el conductor de prueba; por tanto sigue pendiente acreditar emisión automática/outbox y su recuperación, además de Wompi Sandbox, reconciliación de pagos, dependencias verificadas y aceptación del piloto. La fila de staging requiere completar estos aspectos, no repetir sin motivo los casos ya superados. **La recomendación sigue siendo NO-GO.**

## Actualización: comparación parcial de dependencias

Los metadatos de lockfiles y manifiestos instalados de Formación Astro, Reservas Astro y Reservas Strapi coinciden; las ausencias corresponden a opcionales. [Resultado](evidencias/dependencias-metadatos.txt). No se verificó el contenido de los paquetes ni una instalación limpia y aún falta cubrir las dependencias de Strapi de Formación. La fila de staging conserva ese pendiente acotado.

## Actualización: candidato de worker y simulacro de recuperación

Un ciclo del worker de reintentos se ejecutó desde la imagen web disponible de Reservas contra un endpoint sintético de loopback y rechazó credenciales ausentes o inválidas: [evidencia](evidencias/worker-candidato-sintetico.txt). Se trata de un candidato, no de identidad comprobada con la imagen activa ni de prueba de recuperación del outbox; permanecen pendientes artefactos compatibles y simulacro integral. [Guion de recuperación](08-recuperacion-y-rollback.md#6-guion-de-simulacro-pendiente-para-recuperación-completa).

## Actualización prioritaria: volúmenes de staging no localizados

Los cinco volúmenes que se inventariaron previamente ya no aparecen en Docker ni en sus directorios de datos. La causa no quedó establecida y no puede descartarse una relación con acciones del entorno. La [evidencia](evidencias/volumenes-staging-ausentes.txt) y la revisión por Infraestructura prevalecen sobre la afirmación anterior de que permanecían retenidos. Determinar si contenían información necesaria, localizar una copia y acordar recuperación sin recrearlos vacíos es un pendiente del gate. La copia nueva de producción no demuestra recuperar el staging antiguo.

## Actualización: información del usuario y trabajo sobre main

El usuario indicó que el administrador eliminó los volúmenes al compilar main para resolver la saturación del disco causada por 24 contenedores con avances parciales, y que los productos estaban validados. Las comprobaciones técnicas anteriores no identificaron el comando concreto. Se trabajará sobre la línea base actual de main y producción; la recuperación de esos volúmenes no es necesaria para continuar la validación local sin efectos externos. No se recrearán automáticamente los entornos perdidos ni se acumularán nuevos contenedores. Los requisitos para validar cambios y mantener seguras las obligaciones existentes siguen aplicando, sin atribuir una aprobación de KH-11.1 que aún no consta.
