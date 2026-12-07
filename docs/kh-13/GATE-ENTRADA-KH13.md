# Gate de entrada a construcción — KH-13

**Estado al 2026-12-06: NO-GO para iniciar KH-13.1.** La reconciliación 13.0-E y este plan preparan la decisión; no cierran automáticamente KH-13.0. Se admite continuar el análisis no destructivo y los borradores. La aprobación expresa de Dirección es necesaria antes de implementar y no reemplaza las condiciones técnicas y de responsables abajo. Ningún elemento de este gate habilita publicación, pagos ni despliegue.

## 1. Condiciones de entrada por alcance

| Condición | Estado y evidencia requerida | Responsable propuesto |
|---|---|---|
| Autorizar alcance inicial, ADR-011 y decisiones arquitectónicas aplicables | **Pendiente.** DIR acepta específicamente qué incluye KH-13.1, DA-02–08 relevantes, dominios, contrato, riesgos y diferimientos; no se infiere del nombre KH-13. DA-01 adopta nomenclatura y ruta, no aprueba todo el ADR. | DIR/TEC/JUR |
| Responsables y clasificación del alcance | **Pendiente.** Designar titulares y suplentes de producto/editorial, técnico/seguridad, pedagogía, datos, jurídico, soporte y finanzas; resolver DN-01/03/06/12/13 pertinentes y registrar por qué otras DN se difieren. No exigir la habilitación comercial completa para redactar o diseñar el alcance informativo. | DIR/JUR/PED/DAT/SOP |
| Autonomía de dominios y diseño mínimo | **Propuesto, sin firma.** Aprobar [09](09-diseno-tecnico-minimo.md), inventario de entradas (directa, gratuita, individual, paquete, presencial y externa), ACL, versiones, PQR y compatibilidad entre autoridades; contratos bilaterales deben ser aprobados antes de implementar sus integraciones. | TEC, responsables de Formación y Reservas |
| Línea base y laboratorio seguro | **Parcial.** [10](10-linea-base-regresion.md) aporta builds y pruebas aisladas; faltan navegador y los escenarios Strapi/PostgreSQL bilaterales que quedaron bloqueados/omitidos. Preparar plan que impida acceso a la red compartida, Qdrant y proveedores activos, con datos sintéticos. Registrar defectos aceptados por responsables antes de tocar un flujo afectado. | QA/TEC |
| Procedencia de imágenes y continuidad KH-11/KH-12 | **Pendiente.** Establecer commit→build→imagen; aclarar alcance de V-01–V-13, fuentes históricas contradictorias y enum residual; ejecutar regresión proporcional antes de modificar el flujo correspondiente. No retirar ni migrar tipos como parte de este gate. | TEC, dueños KH-11/KH-12 |
| Riesgo de checkout Sandbox | **Decidida por Dirección 2026-12-07 (opción A).** Se conserva el interruptor como está: con credencial `pub_test_` el checkout enruta a `sandbox.wompi.co` (`app_reservas/src/lib/wompi.ts:71-77`) y `isWompiOnlineEnabled()` sigue activo por defecto (`:93-95`), así que probar el flujo no ejecuta una transacción económica real — es la naturaleza del sandbox. Verificación read-only hecha, sin compra: `metodo_pago === 'online'` se filtra en `src/pages/api/ordenes/index.ts:214,253`, `src/pages/api/pagos/intentos.ts:80` y `src/pages/api/reservas/index.ts:58`. **Límite que queda escrito:** si alguien publica credencial `pub_prod_` sin fijar `WOMPI_ONLINE_ENABLED=false`, el cobro real queda habilitado por omisión; por eso ese flag es autorización expresa de GN-4 y no se toca en este gate. | COM/FIN/TEC (firma: Director, [15-acta](15-acta-designacion-titulares-kh13.md)) |
| Respaldo, restauración y rollback | **Decidida por Dirección 2026-12-07 (opción A, tema cerrado).** Revertir KH-13.1 = dejar el flag off o revertir el commit; las colecciones nuevas pueden quedar vacías sin afectar nada ajeno, y el drop de esquema solo se hace si se autoriza. Los datos nuevos son borradores editoriales de baja criticidad, con RPO/RTO laxos declarados. El procedimiento bilateral Formación+Reservas con RPO/RTO formales, responsables y prueba que preserve compras, casos, evidencias y ledger se exige en **GN-4**, no en el desarrollo del núcleo aditivo. | TEC/FIN/SOP (firma: Director) |
| Controles por fase | **Decidida por Dirección 2026-12-07 (opción A, tema cerrado).** A este ciclo aplica solo el subconjunto técnico ya cubierto por el diseño: ACL default-deny, `no-store` en lo privado, saneamiento de contenido, auditoría append-only, minimización y no-indexación de borradores. El dictamen de los [64 controles](08-reconciliacion-controles-normativos.md) y de las DN comerciales se **difiere a GN-3 y GN-4** con motivo expreso: el entorno de pruebas debe operar como el real y los protocolos estrictos se aplican en producción real. Diferir no es conformidad: el código existe, el núcleo no publica ni cobra mientras el flag esté off, y la competencia habilitada de JUR/DAT/FIN sigue pendiente ([15-acta §5](15-acta-designacion-titulares-kh13.md)). | JUR/DAT/FIN/PED (firma: Director) |

**Decisión requerida:** una vez cerradas o diferidas explícitamente las condiciones pertinentes y revisado el alcance concreto, el responsable del proyecto puede aprobar o rechazar KH-13.1 de forma expresa. La solicitud de esta orden no constituye esa aprobación.

## 2. Gates de lanzamiento — independientes del permiso de desarrollo

| Gate | Condición y evidencia | Estado |
|---|---|---|
| GN-0 | Identificar operador/vendedores, clasificación de oferta, responsables y tratamientos por alcance; decisiones DN firmadas. | Pendiente. |
| GN-1 | ADR/diseño, permisos, contratos y políticas/procedimientos del ámbito aprobados; plan de pruebas y rollback. | Pendiente. |
| GN-2 | Controles técnicos y operativos aplicables demostrados con resultados T/NC/TEC13, seguridad y regresión KH-11/12; responsables aceptan excepciones justificables. | Pendiente. |
| GN-3 | Publicación **informativa** aprobada: veracidad, privacidad, accesibilidad, navegación, contacto y atención aplicables; subset correspondiente de GN-2, sin prometer comercio no habilitado. | NO-GO hasta evidencia y autorización de publicación. |
| GN-4 | Comercialización independiente: GN-0/1/2 aplicables más oferta/condiciones, aceptación, pasarela autorizada, entrega, PQR, factura, devoluciones y conciliación demostradas y responsables disponibles. | NO-GO. GN-3 no autoriza GN-4. |
| GN-5 | Evaluar individualmente nuevos actores, rutas, tratamientos e integraciones; Conecta no forma parte de esta implementación. | Pendiente por ampliación. |

Un P0 aplicable sin resolver bloquea el alcance afectado; P1 requiere responsable y seguimiento, sin diferir derechos exigibles mediante una etiqueta. Ver [evidencias](GATE-KH-13-EVIDENCIAS.md).

## 3. Estrategia de ejecución reconciliada (propuesta; no iniciada)

| Bloque / épicas originales | Predecesores y trabajo | Criterio de aceptación |
|---|---|---|
| Preparación KH-13.0 | Completar condiciones anteriores y autorización. | Responsables, línea base, alcance y riesgos aceptados. |
| Núcleo KH-13.1 + KH-13.7 | Diseño/aprobación; esquema editorial mínimo y workflow con seguridad. Studio se trabaja en paralelo, pero su control de publicación debe existir antes de publicar. | IDs estables, borradores privados, ACL, concurrencia y auditoría probados. |
| Ayuda KH-13.2–13.3 | Núcleo, inventario de claves y taxonomía. | Búsqueda de publicados, enlaces por rol y fallback; AY verificados contra flujo efectivo. |
| Confianza KH-13.4 | Núcleo, decisiones de autoridad y políticas por ámbito. | Versiones inmutables recuperables, alcance determinista y controles trazados. |
| Institucional KH-13.6 y contenidos KH-13.10 | WP y fuentes verificadas; borradores pueden prepararse en paralelo a tecnología. | Piezas de lotes A–H, revisión de capacidad real, autoría, plazos de actualización y aprobación por competencia. |
| Navegación KH-13.8 | Proyección pública, ayuda, confianza, institucional y Studio. | Canonical/sitemap restringidos, ACL/no-store, tareas accesibles y navegación móvil. |
| Atención KH-13.9 | Autoridad de caso, DN-12, privacidad y reloj. **Ajuste propuesto:** diseñar y preparar el canal informativo en paralelo con 13.5 para no hacer depender GN-3 de compra; cualquier integración con contratación sí depende de 13.5. | Radicado, acuse, seguimiento privado, plazos y contingencia humana demostrados por tipo. |
| Contratación KH-13.5 | 13.4, DN comerciales y contrato bilateral acordado; no bloquea el trabajo editorial informativo. | Aceptación explícita, autorizaciones distintas, snapshots compatibles, no bypass/doble cobro y preservación de históricos. |
| Liberación KH-13.11 | GN-2 por alcance y bloques anteriores pertinentes. | Actas separadas GN-3 y GN-4; pruebas, operación, monitoreo y rollback ensayados. |
| Asistente KH-13.12 | Publicación y gobierno de corpus aprobados más evaluación específica. | Diferido; fuentes públicas, citas, abstención, privacidad y escalamiento. Nunca camino crítico. |

**Camino crítico informativo:** aprobación/alcance → núcleo y workflow → proyección de ayuda/confianza/identidad → navegación/accesibilidad + soporte aplicable → pruebas GN-2 parciales → GN-3. **Camino crítico comercial:** lo anterior cuando aplique + decisiones de operador/oferta/fiscalidad → políticas y contrato bilateral → aceptaciones/checkout y atención/remedios → pruebas financieras y restauración → GN-4. Los frentes editorial, jurídico, soporte, accesibilidad y laboratorio pueden avanzar en paralelo después de la autorización pertinente. La secuencia es de dependencias, no una estimación de duración.

## 4. Plan de pruebas y recuperación

Mantener los 54 IDs: 12 T, 3 T-F2, 1 T-TAX, 24 NC y 14 TEC13. Por cada caso registrar SHA de ambos repos, imagen, entorno, roles, fixture, precondiciones, pasos, esperado/observado, evidencia sin datos personales, estado y dueño. Unitarias no reemplazan BD transaccional real sintética, pruebas de dos sujetos, navegador, verificación manual de accesibilidad o simulacro operativo. Sin dependencia aislada el resultado es BLOCKED, no PASS.

Previo a un eventual despliegue autorizado: respaldo consistente y prueba de restauración en laboratorio, inventario de colas y obligaciones, compatibilidad hacia atrás, despliegue gradual y monitoreo; al revertir, detener solo nuevas operaciones afectadas y preservar contratos, aceptaciones, expedientes, PQR, devoluciones y ledger. Si no puede garantizarse recuperación, detener la liberación. No se prescribe restaurar producción durante esta orden.
