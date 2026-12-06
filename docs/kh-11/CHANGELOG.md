# Historial de KH-11

## 2026-12-05 — KH-11.0-E, reconciliación del entorno

- Se indexaron los tres rectores v0.2.0 preexistentes sin sobrescribirlos ni aprobar el ADR.
- Se registraron ambos checkouts, contenedores, infraestructura, metadatos de las dos bases y estado de migraciones visibles; se distinguieron revisiones de checkout e imágenes efectivas.
- Se contrastaron H-01–H-15, se reprodujo sintéticamente la colisión de identidad y se documentaron los nuevos riesgos de inbox, durabilidad, trazabilidad, aislamiento, catálogo y capacidad.
- Se ejecutaron pruebas aisladas y una carrera en PostgreSQL temporal; se registraron omisiones y estado de los recorridos del piloto.
- Se prepararon el gate, el plan de migración/rollback y una adenda propuesta. No se implementó KH-11.1, no se modificaron esquemas productivos ni ofertas y no se desplegó a producción.
- Se registraron volúmenes de staging retenidos, nulabilidad física de identificadores y la dependencia documental del protocolo de operaciones; se validaron enlaces locales y hashes de los rectores.

## 2026-12-05 — Preparación de diseño, regresión y recuperación para GO

- Se prepararon diseño detallado, matriz de decisiones y borrador de acta de solicitud; las aprobaciones y roles personales permanecen pendientes.
- Tras autorización expresa limitada a bases sintéticas efímeras, se ejecutaron los dos casos pendientes con Strapi/PostgreSQL y un recorrido de Formación con Reservas simulado. Se registraron aislamiento, alcance y límites.
- Se midieron agregados de integridad sin datos personales; se documentaron riesgos de duplicados, piloto e imágenes.
- Se creó un respaldo local protegido de ambas bases y archivos y se restauró en laboratorio sin red; se registraron los límites de consistencia, permisos, RPO/RTO y copia externa.
- Pasó una regresión bilateral sintética con las dos aplicaciones reales, reserva y check-in; SSO, sincronización y revocación fueron disparados por el conductor y no se probó pago.
- Se compararon lockfiles y metadatos/manifiestos instalados; no se encontraron diferencias en los tres árboles examinados. La integridad real de archivos y una instalación limpia quedan pendientes.
- Se probó un ciclo acotado del worker en la imagen web disponible, se registró como candidato sin afirmar equivalencia y se preparó el guion de simulacro de recuperación integral.
- Se consolidó el informe de cierre obligatorio en doce apartados y se enlazó desde el índice, manteniendo NO-GO para implementación y venta.
- En la comprobación final se detectó que los cinco volúmenes de staging previamente inventariados no aparecen en Docker. Se rectificó su estado en los documentos mediante actualizaciones posteriores y se registró que la causa es desconocida.
- Se guardó una consulta agregada reproducible del estado editorial y se actualizaron los conteos e infraestructura, sin afirmar equivalencia con fichas históricas.

## 2026-12-05 — Revalidación posterior del GO

- Se reconfirmaron las revisiones locales, la colisión sintética de identificadores, la ausencia de los cinco volúmenes históricos y la imposibilidad de inspeccionar las dos imágenes activas citadas en recuperación.
- Se amplió la comparación de metadatos al árbol de dependencias de una imagen candidata de Strapi Formación, en un contenedor efímero sin red ni montajes. Su lockfile coincide con el checkout; no se acreditaron integridad del contenido, procedencia completa ni equivalencia con producción.
- Se documentaron alcance, comandos y pendientes en [11-revalidacion-go-20261205.md](11-revalidacion-go-20261205.md). El NO-GO de implementación y venta no cambia.

## 2026-12-05 — Aclaración del usuario y línea base actual

- El usuario informó que el administrador retiró los volúmenes al compilar main para liberar espacio ocupado por 24 contenedores con avances parciales; indicó que los productos estaban validados.
- Se registró como referencia el main local y la situación actual de producción. No se condiciona el análisis local a recuperar los volúmenes perdidos ni se crearán automáticamente nuevos entornos parciales. La comunicación del usuario no sustituye la evidencia técnica de los recorridos pendientes.
- Se inspeccionaron los consumidores principales de `tipo_recurso` y se reprodujo localmente la clasificación, readiness y agenda de un `acompanamiento` hipotético. El resultado y sus límites se consolidaron en el informe de revalidación existente.

## 2026-12-05 — Staging local consolidado

- Se registró la aclaración del usuario: producción y Git contienen la línea final consolidada; la pérdida del staging histórico no implica por sí sola NO-GO.
- Se preparó un único staging local con datos sintéticos en memoria, red `none`, acceso mediante localhost o túnel SSH y sin volúmenes persistentes. La verificación de salud de Formación y el acceso a Reservas respondieron; un origen externo fue rechazado. Once pruebas focalizadas pasaron con Node 26.14.0.
- El compilador de Strapi de Formación reportó dos errores TS18047 preexistentes; se usó su salida emitida y se conserva el aviso. El staging no demuestra Wompi Sandbox ni un GO integral.

## 2026-12-05 — GO de desarrollo KH-11.1

- El usuario aprobó el alcance acotado de taxonomía, recurso y gobernanza, con compatibilidad y pruebas sintéticas en staging. La venta, el despliegue y las migraciones de bases existentes no forman parte de esta autorización.
- Las decisiones comerciales y los mecanismos de compra, derechos consumibles y agenda operativa se difieren a sus respectivos bloques; no se registran como aprobados o terminados.

## 2026-12-05 — Preparación técnica y alcance de la validación

- Se corrigieron los dos diagnósticos de nulabilidad y se comprobó el tipado de Strapi en una copia aislada; el próximo arranque de staging ya no permite excepciones de tipado.
- Se prepararon reglas de publicación y agenda y una identidad de evento v2 probada de forma aislada; su despacho permanece deshabilitado hasta implementar el receptor y la recuperación durable.
- Se registró la conexión accidental de una primera prueba al Redis compartido y su posible invalidación de caché de pagos. Las pruebas se corrigieron para usar un doble en memoria y se repitieron sin red: [detalle](11-revalidacion-go-20261205.md#actualización-tipado-identidad-y-ejecución-de-pruebas).

## 2026-12-05 — Preparación para retomar KH-11

- La suite completa de Formación se ejecutó sin red con Node 26: 211 aprobadas, ninguna fallida u omitida. Reservas se ejecutó sin red con Node 22: 153 aprobadas, ninguna fallida y tres omitidas de 156. Esas tres omisiones ya se habían probado separadamente en laboratorio con PostgreSQL/Strapi en la línea base anterior; no se contabilizan como una nueva ejecución de la suite completa sin omisiones.
- Se mantiene bloqueado el despacho de identidad v2 hasta integrar el receptor y la recuperación durable. La actualización del staging no habilita pagos del nuevo modelo ni acredita Wompi Sandbox.


## 2026-12-06 — KH-11.10-R1, endurecimiento y revalidación posterior al despliegue

- **Trazabilidad bilateral:** se verificaron remotos, ramas e imágenes activas (`5a762f1` en Formación; `e376a07` sincronizado y endurecido en `e4164a4` en Reservas) y se documentó en [18-auditoria-independiente-kh11.md](18-auditoria-independiente-kh11.md).
- **Autorización de expedientes y privacidad (R1-02, R1-07):** `src/pages/api/operacion/recursos/expedientes.ts` resuelve reserva, derecho, servicio y especialista desde Reservas + Strapi sin confiar en valores del cliente, valida titularidad real de `proyecto_usuario`, `hito_proyecto` y evidencias en preparación/cierre, y mantiene bloqueo de grabación en piloto (`recording_disabled_in_pilot`).
- **Agenda, política de cancelación y saga (R1-03, R1-04, R1-06):** `src/pages/api/mi-aprendizaje/acompanamiento.ts` valida vigencia del derecho, habilitación activa/modalidad/bloques del especialista, duración contratada y pertenencia del `codigo`/`operacionId` al derecho; `cancelar` calcula horas de anticipación solo contra la reserva persistida y reloj del servidor, y retorna `202 pending_reconciliation` ante fallos del ledger. En Reservas (`e4164a4`), `reserva-acompanamiento.ts` valida titularidad en `consultarOperacion`, `reprogramar`, `cancelar` y `registrarPrestacion`, exige duración contratada y hace idempotente la cancelación repetida.
- **Integridad de ledger y extensibilidad (R1-05, R1-08):** `derecho-acompanamiento.ts` y `kh11-entitlements-core.mjs` exigen correlación específica por retención (`baseOperacionId`) y compromiso (`reserva_ref`), sin afectar unidades ajenas ni hacer fallbacks silenciosos; `kh11-extensibility-contract.mjs` reconcilia `estado: 'activo'` + `expira_at` y reconocimiento cuantitativo sin doble asignación de unidades ni orquestador Fase 2.
- **Pruebas reales y dictamen (R1-09, R1-10):** `166` aprobadas (`0` fallos, `3` omitidas PG) en `app_reservas` (`13/13` KH-11); `323/323` aprobadas (`0` fallos, `0` omitidas) en `app_formacion` (incluyendo pruebas HTTP reales `kh11-r1-hardening-endpoints.test.mjs` y Playwright). Recomendación **GO condicionado** registrada en [20-acta-revalidacion-bilateral.md](20-acta-revalidacion-bilateral.md) con solicitud separada para desplegar en producción.


## 2026-12-06 — Adenda KH-11.10-R1, reconciliación bilateral complementaria (R1-11 a R1-14)

- **Disponibilidad efectiva y conflictos (R1-11):** `reserva-acompanamiento.ts` elimina el tope de 500 registros mediante consulta temporal paginada manteniendo `pg_advisory_xact_lock`; `acompanamiento.ts` valida bloqueos explícitos, excepciones por fecha, bloques semanales IANA, duración contratada y vigencia; documentado alcance frente a verticales legacy y frontera futura sin implementar de Iwagé Conecta.
- **Eventos durables transaccionales (R1-12):** `reserva-acompanamiento` incorpora `eventos_outbox_json` en las 7 transiciones (`confirmada`, `reprogramada`, `cancelada_*`, `no_show`, `prestada`, `sustituida`), despachador idempotente `kh11-booking-events-dispatcher.mjs` en `app_reservas` (`3f3feda`) y receptor HMAC idempotente/monotónico `/api/integrations/reservas/booking-event` en Formación con proyección en ledger y expedientes.
- **Persistencia y recuperación entre vistas (R1-13):** `kh11-sessions-projection.ts` unifica reservas activas, acuerdos compartidos, enlace Jitsi de versión vigente, reservas asignadas sin expediente previo en `/operacion/acompanamientos` y alertas recuperables visibles ante fallo remoto.
- **Reconciliación financiera persistente (R1-14):** esquema aditivo de trazabilidad comercial/atribución en `reserva-acompanamiento` y endurecimiento de `kh11-reconciliacion.ts` (fallo explícito `502`, liquidación incremental sin mutar cierres pagados y distinción explícita entre simulación, autorización, ejecución y conciliación de devoluciones).
- **Verificación y cierre (V-01..V-13 y Gate G4):** `168` aprobadas (`0` fallos, `3` omitidas PG) en `app_reservas` (`15/15` KH-11); `326/326` aprobadas (`0` fallos, `0` omitidas) en `app_formacion` (incluyendo reinicio real del servidor y Playwright en Chromium con 2 identidades + aislamiento). Dictamen: **GO condicionado** sujeto a autorización separada para desplegar en producción.
