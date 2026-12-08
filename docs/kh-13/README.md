# KH-13 — Plan maestro, épicas, backlog y estrategia de implementación editorial


> **Nota de centralización documental (2026-12-06):** copia de la versión de origen 0.1.0, con ajuste de referencias editoriales y ubicación para KH-13. ADR-010/KH-12 conservan su significado de rutas aplicadas; ADR-011/KH-13 corresponden a la capa editorial. Esta edición de organización no aprueba decisiones técnicas, políticas ni gates. Véase [CHANGELOG.md](CHANGELOG.md).

## 0. Control documental

| Campo | Valor |
|---|---|
| ID | KH-13 |
| Versión | 0.1.0 |
| Fecha de corte | 2026-12-06 |
| ADR rector | ADR-011 v0.1.0 — propuesta |
| Diagnóstico | KH-13.0 v0.1.0 |
| Estado | **Estado al 2026-12-08:** KH-13.0 a KH-13.8 con ejecución y evidencia registrada fase por fase en [GATE-KH-13-EVIDENCIAS](GATE-KH-13-EVIDENCIAS.md) (E-13E-01 a E-13E-52); KH-13.9 con núcleo funcionando (`src/lib/kh13-pqr-core.mjs` y sus rutas) y aceptación .01–.06 abierta; KH-13.10 **CERRADA con tres huecos nombrados** en [25-acta](25-acta-cierre-kh13-10.md): 169 piezas sin contradicción entre repositorio y núcleo (119 PASS íntegro, 50 PARCIAL, 0 FALLA en [attest/attest-piezas.json](attest/attest-piezas.json)), enlaces internos y `og:image` verificados sobre producción. **Restan por construir KH-13.11 (gate integral y liberación progresiva) y KH-13.12 (asistente de ayuda fundamentado)**. Advertencia de lenguaje: decir "KH-13 está completo / listo" sin nombrar la fase es ambiguo y no describe este programa; quien reporte estado debe decir la fase |
| Gate actual | GN-1 y GN-2 firmadas **con límite** para el núcleo ([18-acta](18-acta-go-produccion-kh13-1.md)); despliegue aditivo de esquema verificado en base. El lector público está desplegado y sirviendo las 169 piezas publicada+vigente con sello `kh13.digest.v1` (`KH13_EDITORIAL_PUBLIC_ENABLED=true`, E-13E-50). **GN-3 (publicar) y GN-4 (comercializar) sin firmar**; cobro en línea encendido en Reservas desde 2026-12-08 18:53Z con claves de prueba, es decir entorno sandbox (E-13E-30 queda superado por este dato) |
| Repositorios de evidencia | Formación `ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1`; Reservas `10b181579f579980d75f821c4cc15683b5dd364d` |
| Ubicación propuesta | `docs/kh-13/README.md` (plan maestro) |

El usuario adoptó KH-13 como nombre del programa editorial en su solicitud. La incorporación en Git y la aprobación formal de ADR, políticas, diseño y gates siguen pendientes. ADR-010/KH-12 son exclusivamente rutas; ADR-009/KH-11 acompañamiento. No cambiar IDs D-KH12 ni sobrescribir documentos de rutas. El alias histórico KH-12 editorial se conserva únicamente en registro de equivalencias. La evidencia de esta versión proviene de los seis entregables anteriores, no de una nueva auditoría de servidor o legislación.

## Índice documental — lectura y entrega

- [WP-IC-001 — Identidad](01-white-paper-identidad-iwage-conocimiento.md)
- [BM-IC-001 — Benchmark](02-benchmark-ayuda-confianza-comunicacion-institucional.md)
- [MMC-IC-001 — Contenidos](03-matriz-maestra-contenidos.md)
- [MCN-IC-001 — Cumplimiento](04-matriz-cumplimiento-normativo.md)
- [ADR-011 — Arquitectura editorial](ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md)
- [KH-13.0 — Reconciliación](05-informe-reconciliacion-kh-13-0.md)
- [Registro de centralización y equivalencias](CHANGELOG.md)

**Convención de numeración (documentada porque sorprende):** el prefijo numérico es la posición del
documento dentro de su propia serie, no un identificador global del directorio. De ahí las tres
coincidencias existentes — `20-acta` / `20-plan`, `21-acta` / `21-informe`, `22-acta` /
`22-correcciones` —, resueltas siempre por el tipo que declara el H1 de cada fichero (`# 21-acta —`,
`# 21-informe —). Los documentos firmados o citados por evidencias (actas, informe de auditoría) no se
renumera: su identidad incluye el número que firmó el titular del gate. Para una pieza nueva sin serie
propia, continuar desde `25-`.

## 1. Propósito y resultado

Implementar dentro del Hub existente tres centros públicos —Ayuda, Confianza y Nosotros— sobre un núcleo editorial compartido, con mecanismos privados de aceptación, autorización, atención y trazabilidad de cumplimiento. El resultado no es un nuevo LMS, ni un marketplace, ni un centro jurídico paralelo. Debe permitir al visitante comprender el portal, resolver necesidades, conocer condiciones y derechos y escalar a atención humana; al operador publicar información verificable y ejecutar los procedimientos que comunica.

**Alcance L0:** núcleo editorial, 35 AY iniciales, 12 CF candidatos, 10 INS y 15 GLO; contacto efectivo y otras unidades críticas adicionales según aplicabilidad. Taxonomía curso/guía/plantilla y ruta agregadora por objetivo/proyecto. Rutas F2 documentadas según capacidad realmente liberada; no introducir nuevas funciones de rutas. **Diferido:** asistente IA, motor de búsqueda externo, automatización avanzada de soporte, GRC completo, nuevo microservicio y migración de actores a Iwagé Conecta. P1 no bloquea L0. P0 se aplica por alcance del gate; no se puede diferir una obligación legal aplicable por conveniencia.

## 2. Autoridad y principios no negociables

| Dominio | Autoridad propuesta |
|---|---|
| Formación | Contenido editorial de su ámbito, recursos, aprendizaje, derechos, proyectos, rutas y expediente pedagógico |
| Reservas | Orden, pago, devolución efectiva, agenda, prestación operativa y liquidación |
| Operador jurídico competente | Aprobación y alcance de políticas, responsabilidad contractual y tratamiento de datos; no inferir de la aplicación |
| Registro privado de aceptación y PQR | Una autoridad por registro; ubicación física y canales aprobados en DA-03/04/05, no duplicar datos |
| Iwagé Conecta | Futuro dominio relacional; integración por referencia y finalidad, no implementar aquí |

Principios: separar contenido editorial de recurso pedagógico; política publicada inmutable; evidencia de aceptación y autorización independiente por finalidad; no confiar en valores del navegador ni en HMAC como autorización individual; conservar condiciones históricas; no indexar información privada; PQR y remedio económico son distintos; no certificar competencia por consumo; no anunciar capacidades no verificadas; no destruir obligaciones con rollback. Resolver los contratos entre Formación y Reservas de forma bilateral antes de cambiar emisores o receptores. Mantener `politicas_ref` y marcadores de paquete de ADR-010; no introducir un esquema nuevo incompatible sin transición aprobada.

## 3. Organización y responsabilidades

| Rol | Responsabilidad |
|---|---|
| DIR | Titular de alcance, identidad, aprobación y decisión de gate |
| ED | Planificación, redacción, edición y actualización |
| PED | Rigor pedagógico, taxonomía, naturaleza de reconocimientos y actividades |
| JUR | Aplicabilidad jurídica y aprobación de políticas/procedimientos |
| DAT | Inventario de tratamientos, autorizaciones, derechos de titulares y privacidad |
| COM / FIN | Ofertas, contratos, cobros, facturación, remedios y conciliación |
| OP / COMU | Operación, especialistas, autores y comunidad |
| SOP | Atención, radicación, plazos y escalamiento |
| TEC / QA | Diseño, implementación, seguridad, pruebas, migración y evidencia |

Roles lógicos propuestos, no personas asignadas ni permisos existentes. DIR designará titulares y suplentes; la designación vigente está en [15-acta](15-acta-designacion-titulares-kh13.md), que cierra DA-08 con denominaciones funcionales y acumulación declarada en Dirección. Aprobación por competencia separada de redacción; acceso de soporte limitado a caso; financiero no accede al expediente pedagógico. QA verifica evidencia independiente de autoría. Si una persona acumula roles, documentar segregación o revisión compensatoria. Ningún agente se autoautoriza a publicar políticas o desplegar. La aceptación del alcance inicial de KH-13.1 y la firma del diseño mínimo (doc 09) quedaron en [17-acta](17-acta-aceptacion-alcance-kh13-1.md) (2026-12-07); los actos que aún esperan firma —condiciones de entrada, gates GN-0…GN-5, DN-01…14 y autorizaciones operacionales— están habilitados para firmar en [16-registro-firmas](16-registro-firmas-kh13.md).

## 4. Epicas y dependencias

```mermaid
flowchart TD
 A[13.0 Reconciliacion efectiva] --> B[13.1 Nucleo editorial]
 B --> C[13.2 Ayuda y busqueda]
 C --> D[13.3 Ayuda contextual]
 B --> E[13.4 Confianza]
 E --> F[13.5 Contratacion y autorizaciones]
 B --> G[13.6 Identidad]
 B --> H[13.7 Studio editorial]
 C --> I[13.8 SEO y accesibilidad]
 E --> I
 G --> I
 H --> I
 F --> J[13.9 PQR y soporte]
 A --> K[13.10 Produccion de contenidos]
 D --> L[13.11 Gates por alcance]
 I --> L
 J --> L
 K --> L
 L --> M[13.12 IA opcional]
```

Las flechas indican dependencias de cierre, no orden serial de inicio. Diseño legal, PQR, seguridad y producción editorial comienzan en paralelo a 13.0. Studio es transversal; ninguna pieza se publica sin su workflow. Se puede preparar GN-3 con el subconjunto aplicable de controles de GN-2 sin activar ventas. La liberación GN-4 exige todos los controles de comercio aplicables; GN-5 exige clasificación y evaluación de ampliaciones. No se estima plazo ni presupuesto sin capacidad y responsables.

## 5. Backlog atómico por épica

Todos los ítems se encuentran pendientes de ejecución y verificación; la reconciliación estática previa ya existe, pero no equivale al cierre 13.0 efectivo. Cada fila es una unidad de trabajo con criterio de salida. Los responsables son roles propuestos. P0 se evalúa por alcance.

### KH-13.0 — Reconciliación efectiva y autorización de entrada

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P0 | Ninguna | DIR/TEC/JUR | REQ-01; HE-01,13–15; D-ADR011-17 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.0.01 — Incorporación documental | Depositar los siete documentos con control de versión, registrar alias KH-12 editorial→KH-13; corregir referencias por significado, no reemplazo global. Preservar KH-12 de rutas. | Mapa de referencias, diffs y ADR-011 aprobada por alcance. |
| KH-13.0.02 — Inventario efectivo | Registrar SHA/ramas de ambos repositorios, cambios locales, imagen y digest desplegados, recursos, BD/índices, permisos granulares, flags y endpoints; verificar sitio raíz y canales de ayuda/legal. | Matriz Git/imagen/BD/contratos sin secretos y discrepancias clasificadas. |
| KH-13.0.03 — Línea base funcional | Contrastar KH-11.10-R1 y KH-12A/B/C con actas, recorridos, taxonomía y flags efectivos; revisar enum residual, recursos/rutas vendibles y pasarela. Ejecutar regresión aislada autorizada. | Matriz capacidad/estado/evidencia, fallos previos, no certificar por actas. |
| KH-13.0.04 — Aplicabilidad y responsables | Resolver DN y DA bloqueantes por alcance; identificar operador y vendedor por oferta, roles de datos, soporte y clasificación; asignar titulares y suplentes. | Registro de decisiones firmado; ningún dato jurídico inventado. |
| KH-13.0.05 — Diseño y preflight | Aprobar esquemas físicos, autoridad de aceptación/PQR, contratos bilaterales, plan de migración, restauración y flags; inventariar tratamientos, pasarela y facturación. | GN-0/GN-1 de entrada al alcance autorizado; respaldo/rollback ensayable. |

**Gate de épica:** Informe efectivo y gate de entrada firmado. Sin autorización, solo diagnóstico y borradores; no migrar ni desplegar.

### KH-13.1 — Arquitectura de información y núcleo editorial

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P0 | 13.0 | TEC/ED | REQ-02; HE-03,13; D-ADR011-01,02,11,17 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.1.01 — Taxonomía y URLs | Definir familias ayuda/institucional/glosario/novedad, tipos, audiencias, categorías, claves estables y URLs canónicas; separar de recurso-conocimiento y ruta-conocimiento. | Diccionario y mapeo AY/INS/GLO/CF sin duplicar IDs; TAX-01 validada. |
| KH-13.1.02 — Persistencia mínima | Evaluar reutilización de Strapi; modelar contenido/revisión, relaciones, metadatos, estado y restricciones; registrar decisión física DA-02. | Esquemas aditivos, índices/unicidad, migración staging y fixtures sintéticos. |
| KH-13.1.03 — Proyección pública | Implementar lector exclusivamente de revisiones aprobadas; paginación, errores, validación de slugs, saneamiento HTML/Markdown y resolución de enlaces. | Pruebas HTTP: borradores/privados no accesibles por ID, filtro o búsqueda. |
| KH-13.1.04 — Componentes compartidos | Reusar layout, tipografía, tarjetas, breadcrumbs y bloques; definir contratos de presentación y estados vacíos/error. | Componentes accesibles y consistentes sin nuevas apps. |
| KH-13.1.05 — Semillas y migración | Importador idempotente por ID editorial, dry-run, informe conflictos, no publicar automáticamente; retener histórico y redirecciones. | Repetición sin duplicados, preserva cambios manuales y estados. |

**Gate de épica:** Núcleo editorial probado y listo para poblar; sin habilitar publicación automática.

### KH-13.2 — Centro de Ayuda y búsqueda

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P0 | 13.1; 13.7 para publicación | ED/TEC/SOP | REQ-03; HE-02,03; D-ADR011-03 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.2.01 — Mapa de tareas | Organizar categorías por necesidad y audiencia, no por menú; distinguir procedimientos operativos privados de ayuda pública. | Matriz de 95 AY y prioridades; rutas y taxonomía reconciliadas. |
| KH-13.2.02 — Páginas y artículos | Implementar /ayuda, categorías y detalle con pasos, precondiciones, versiones, artículos/políticas relacionadas y escalamiento. | Navegación anónima y por rol; artículo muestra revisión y alcance. |
| KH-13.2.03 — Búsqueda L0 | Elegir búsqueda de publicados por título, resumen, términos/alias y contenido; filtro rol, acentos y sinónimos; medir consultas antes de motor nuevo. | Pruebas de consultas frecuentes, sin resultado, indisponibilidad y no fuga. |
| KH-13.2.04 — Enlaces y resolución | Vincular procedimientos con rutas y políticas efectivas; evitar URL de entorno o acceso a pantallas no autorizadas. | Crawler local y pruebas de enlaces profundos, estados y redirecciones. |

**Gate de épica:** Centro de Ayuda funcional, indexación selectiva y soporte visible.

### KH-13.3 — Ayuda contextual y reconciliación de procedimientos

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P0 | 13.1,13.2 | TEC/OP/ED | REQ-04; HE-02; D-ADR011-03 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.3.01 — Inventario de claves | Extraer SECTION_HELP/FIELD_HELP, InlineHelp y HelpSectionCard de Formación y ayudas de Reservas; asociar tarea/rol a AY y versión. | Tabla clave→artículo→pantalla→revisión; discrepancias registradas. |
| KH-13.3.02 — Actualizar textos | Contrastar Studio guiado, aula, checkout, Mi Acompañamiento, rutas, portafolio y roles; retirar descripciones obsoletas sin romper claves. | Capturas y pasos verificados; no ruta/kit como tipo activo salvo nota legacy. |
| KH-13.3.03 — Resolver ayuda | Añadir resolver de contexto con extracto aprobado y URL canónica; fallback local de mínimo seguro ante fallo CMS. | Pruebas por rol y versiones; fallback no contradice política vigente. |
| KH-13.3.04 — Integración bilateral | Enlazar desde Reservas al destino legal/ayuda autorizado; mantener navegación y redirecciones previas. | Prueba desde checkout, mi cuenta y operación; no duplicar fuentes. |

**Gate de épica:** Una única fuente editorial, ayuda contextual coherente y accesible.

### KH-13.4 — Centro de Confianza y políticas versionadas

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P0 | 13.1; DN de diseño aprobadas | JUR/ED/TEC | REQ-05/06; HE-05,10,12,15; D-ADR011-04,05 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.4.01 — Mapa de políticas | Consolidar CF-01–12 y POL-01–25; asignar alcance, responsable, jurisdicción, versión y reglas; resolver relación con iwage.co y terceros. | Matriz sin contradicciones, responsables jurídicos reales. |
| KH-13.4.02 — Versionamiento inmutable | Separar identidad y versión; hash de contenido íntegro y anexos, aprobación, vigencia, precedencia y reemplazo; impedir editar/borrar versión publicada. | Pruebas API/BD de solapamiento, manipulación, histórico y recuperación. |
| KH-13.4.03 — Resolver aplicabilidad | Diseñar resolución determinística por operador/vendedor, oferta, modalidad, línea, componente, fecha y contexto; ambigüedad bloquea nueva contratación. | Casos de oferta individual, paquete y servicio externo, sin fallback silencioso. |
| KH-13.4.04 — Interfaz de confianza | Publicar resumen comprensible y texto completo con fechas, historial y canales; distinguir documentos informativos y contractuales. | Recuperación de versión anterior y navegación sin cuenta; no borradores. |
| KH-13.4.05 — Trazabilidad de controles | Vincular cada cláusula material a MCN, control, procedimiento, responsable y evidencia. No prometer cumplimiento no demostrado. | Matriz de 64 controles revisada por responsables; inaplicabilidad motivada. |
| KH-13.4.06 — Cambios y contingencia | Publicación programada, invalidación de caché, historial, comunicación y reaceptación solo cuando corresponda; no retroactividad indebida. | Prueba de cambio de política con compra anterior intacta. |

**Gate de épica:** Políticas aprobadas por competencia y verificables; sin declarar conformidad jurídica automática.

### KH-13.5 — Aceptaciones, autorizaciones y contrato comercial

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P0 | 13.4; contratos y DA-03/05 aprobados | TEC/DAT/COM/JUR | REQ-07; HE-06/07/08; D-ADR011-06,07,14 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.5.01 — Mapa de recorridos | Inventariar POST de checkout individual, paquete, reserva presencial, gratuito, acceso existente y tiendas; decidir exigencia por modalidad. | Matriz de entradas/salidas y casos negativos; no bypass por API. |
| KH-13.5.02 — Registro contractual | Registrar acción explícita, sujeto derivado de sesión o mecanismo de comprador verificado, documento/version/hash, cotización, servidor, finalidad y correlación. | Evidencia append-only, idempotencia y recuperación por titular; no inventar históricos. |
| KH-13.5.03 — Contrato bilateral | Extender politicas_ref preservando flags de paquete y compatibilidad de kh11.quote.v1; decidir versión con Reservas; validar referencias y aceptación antes de crear orden/reserva o cobro. | Contract tests ambos lados, firma, emisor, expiración, pertenencia, importes y rechazo de omisiones. |
| KH-13.5.04 — Acuses y compras históricas | Guardar snapshot en autoridad comercial, referencia durable a aceptación, acuse íntegro accesible y entregable según reglas; renovar quote/aceptación si cambian condiciones aplicables. | Recuperación tras actualización, reinicio y cambio de versión; no alterar históricos. |
| KH-13.5.05 — Autorizaciones por finalidad | Separar datos necesarios, publicación de evidencias, comunicaciones, cookies y otros opcionales; conservar consentimiento de portafolio, registrar otorgamiento/revocación y propagación. | No aceptar casillas preseleccionadas; rechazo opcional no impide compra indebidamente. |
| KH-13.5.06 — Seguridad y datos | Inventario real de tratamientos, proveedores, países, retención, menores, sensibles, acceso y supresión; prevenir fuga en logs, caché, búsqueda, RAG y backups. | Pruebas de dos titulares, revocación, baja y retención; DN aprobadas. |
| KH-13.5.07 — Regresión KH-11/12 | Probar derechos previos, paquetes, componentes gratuitos, outbox, agenda, liquidación y rutas sin doble cobro; no modificar ledger ni progreso. | Pruebas de contratos, PostgreSQL y E2E, con versiones de ambos sistemas. |

**Gate de épica:** Contratación y autorizaciones verificadas en todos los recorridos habilitados.

### KH-13.6 — Portal institucional y glosario

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P0 | 13.1; aprobación WP por alcance | DIR/ED/PED | REQ-08; HE-03,14; D-ADR011-09 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.6.01 — Narrativa y mapa | Reconciliar White Paper, equivalencias INS y GLO, origen verificable, seis negocios y tres recursos transversales; validar nombre/identidad. | Acta institucional y fuentes de hechos, sin cifras o historia inventadas. |
| KH-13.6.02 — Páginas públicas | Construir /nosotros y subpáginas canónicas, contacto independiente y CTA por capacidad real; incluir diagramas accesibles y referencias. | INS-01–10 revisadas; INS-16 contacto P0 aunque fuera de conteo L0. |
| KH-13.6.03 — Glosario contextual | Publicar GLO-01–15 y priorizar GLO-16–20 con TAX-01/F2; alias históricos para búsqueda, no duplicar definiciones. | Términos y referencias coherentes con catálogo, oferta, rutas y políticas. |
| KH-13.6.04 — Presente y futuro | Distinguir implementado en código, desplegado reportado, verificado y en preparación; no presentar Conecta ni impacto no probado como servicio vigente. | Revisión factual y de CTA por función; responsables de actualización. |

**Gate de épica:** Identidad pública aprobada y contacto real comprobado.

### KH-13.7 — Studio editorial y gobernanza

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P0 transversal | 13.1; inicia antes de publicación 13.2–6 | TEC/ED/JUR/PED | REQ-09; HE-04; D-ADR011-10,11 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.7.01 — Permisos | Definir redactor, revisor técnico/pedagógico/jurídico, aprobador, publicador y soporte; mínimos por ámbito, no heredar rol de autor de curso. | Matriz ACL con denegación por defecto y pruebas de escalamiento. |
| KH-13.7.02 — Experiencia editorial | Extender Studio con listado, filtros, editor, previsualización autenticada y revisión de enlaces/metadatos. | Recorrido borrador→revisión→aprobación→publicación; no exposición de preview. |
| KH-13.7.03 — Workflow y auditoría | Registrar transición, revisión, hash, autor, revisor/aprobador, fechas y motivo; bloqueo optimista de edición concurrente; impedir autoaprobación indebida. | Pruebas HTTP/BD de transición inválida, conflicto y trazabilidad. |
| KH-13.7.04 — Revisión periódica | Asignar dueño y fecha por pieza, detectar cambio de versión funcional o política y abrir tarea de revisión; revisión urgente de errores críticos. | Tablero de pendientes; publicación y retirada con historial. |
| KH-13.7.05 — Control de importación | Revisar permisos de tokens, sanitización, attachments, SSR/cache e invalidación; no guardar evidencia privada en Git. | Pruebas de archivo/HTML malicioso, IDOR, token mínimo y no indexación. |

**Gate de épica:** Gestión autónoma y auditable, con revisión especializada.

### KH-13.8 — Navegación, SEO, accesibilidad y privacidad

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P0 | 13.2,13.4,13.6,13.7 | TEC/ED/DAT | REQ-10/11; HE-11/12; D-ADR011-11,12 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.8.01 — Shell y navegación | Agregar ayuda, confianza, nosotros, contacto y enlaces contextuales al layout/footer; preservar rutas/SSO y destino raíz autorizado. | Prueba móvil, teclado, breadcrumbs y enlaces en ambos portales. |
| KH-13.8.02 — Metadatos e indexación | Canonical absoluto, title/description, OG y schema.org pertinente; sitemap allowlist de publicados; noindex staging y privados, errores HTTP correctos. | Crawler valida no duplicados; sitemap sin expedientes, borradores ni sesiones. |
| KH-13.8.03 — Privacidad técnica | Asegurar ACL, no-store de datos privados, caché por ámbito/usuario, cabeceras y eliminación de proyecciones revocadas; robots no es seguridad. | Pruebas de caché cruzada y de acceso directo con 2 usuarios y anónimo. |
| KH-13.8.04 — Accesibilidad y conectividad | Validar teclado, foco, contraste, etiquetas, lector, errores, zoom, móvil y peso; HTML alternativo para documentos; offline no almacena PII indebida. | Tareas críticas probadas, barreras registradas y alternativa real; no afirmar WCAG sin auditoría. |
| KH-13.8.05 — Medición SEO | Verificar Search Console/Bing, sitemap, indexación y métricas de rendimiento; analítica solo tras decisión de privacidad. | Informe técnico con evidencias y sin prometer posiciones. |

**Gate de épica:** Navegación transversal, descubrimiento público y separación de privados probados.

### KH-13.9 — Atención, PQR, reloj y mejora editorial

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P0 | 13.4/5 para cierre; diseño desde 13.0 | SOP/JUR/COM/TEC | REQ-12/13; HE-09/10/16; D-ADR011-08,13 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.9.01 — Autoridad y canal | Evaluar Chatwoot y revisión de pagos existentes; decidir registro canónico de caso; no duplicar radicados ni asumir capacidad. | DA-04/DN-12 aprobadas, dueño, suplente y contingencia documentados. |
| KH-13.9.02 — Radicación y seguimiento | Formulario accesible incluso sin cuenta cuando corresponda, antispam, idempotencia, radicado único, sello temporal, acuse durable y acceso verificado. | Pruebas de doble envío, fallo de acuse, enumeración e identidad cruzada. |
| KH-13.9.03 — Clasificación y plazos | Separar PQR, retracto, reversión, devolución contractual, queja de calidad, consulta/reclamo de datos; calendario versionado, prórrogas motivadas y alertas. | Pruebas en límites, festivos y reasignación sin reiniciar reloj; aprobación jurídica. |
| KH-13.9.04 — Gestión de remedios | Vincular caso a orden, pago, reserva, derecho y revisión financiera; registrar decisión, ejecución, conciliación y notificación; no simular devolución parcial con void. | Pruebas de remedio total/parcial cuando aplicable, no revocar componente ajeno. |
| KH-13.9.05 — Consola y contingencia | Cola por vencimiento, permisos por caso, eventos append-only, comunicación verificable y respaldo de canal alterno; cierre con motivo. | Simulacro con operador y titular, interrupción/reinicio y recuperación. |
| KH-13.9.06 — Feedback y métricas | Voto de utilidad por AY/revisión, antispam y agregación; búsquedas sin resultados anonimizadas y problemas recurrentes; sin datos sensibles en analítica. | Flujo de feedback→tarea→corrección revisada; métricas reproducibles. |

**Gate de épica:** Atención operativa con radicado y plazos, sin depender de IA.

### KH-13.10 — Producción y validación editorial

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P0 | Paralela; publicación según cada dependencia | ED/PED/JUR/OP/COM | REQ-14; HE-02,13,14,15; D-ADR011-03,05,09,10 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.10.01 — Congelar inventario | Importar MMC con IDs, fases y equivalencias, clasificar cada unidad por alcance; separar 72 L0, fase 2 y reserva. | Sin duplicados ni cambio de identidad; cada ID tiene responsable y estado. |
| KH-13.10.02 — Lotes de redacción | Producir por lotes A–H según MMC, con fuentes, plantillas, lenguaje claro, enlaces y versión funcional; diferenciar borrador y publicado. | Lista de entregables por lote, revisión por competencia y bloqueos explícitos. |
| KH-13.10.03 — Validación de recorridos | Contrastar ayuda y políticas con UI/HTTP reales, capturas sintéticas y condiciones efectivas; incluir actores y casos de fallo. | 16 casos T y adicionales de accesibilidad; procedimientos no liberados no publicados como operativos. |
| KH-13.10.04 — Revisión institucional y jurídica | Aprobar narrativas, licencias, reglas y obligaciones, sin invención de datos ni certificaciones; completar contacto y trámites aunque fuera de L0. | Actas de revisión y referencias de evidencia, control de versiones. |
| KH-13.10.05 — Publicación y mantenimiento | Importar solo revisiones aprobadas, ejecutar prueba de enlaces y búsqueda; caducidad editorial y revalidación por release. | Cobertura de todas las piezas aplicables críticas; diferidos motivados y sin CTA falsa. |

**Gate de épica:** Contenido publicable por alcance, sin convertir número de piezas en sustituto de calidad.

### KH-13.11 — Gate integral y liberación progresiva

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P0 | 13.1–10 aplicables; GN según alcance | DIR/QA/TEC/JUR/FIN/SOP | REQ-15; HE-14,15; D-ADR011-15,17 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.11.01 — Revalidación técnica | Ejecutar suites existentes KH-11/12, build, pruebas nuevas de contrato, API, PostgreSQL, Playwright y seguridad; registrar fallos/omitidas. | 40 casos de referencia y pruebas adicionales con SHA, evidencia y responsables. |
| KH-13.11.02 — Ensayo de migración y rollback | Backup y restauración, migraciones aditivas, backfill, flags independientes y compatibilidad; simular fallos de proveedor y despliegue. | No pérdida de derechos, aceptaciones, documentos, PQR o registros financieros. |
| KH-13.11.03 — Gate GN-3 | Validar identidad, privacidad, contacto, navegación, contenido, accesibilidad y no comercialización indebida; autorización expresa de divulgación. | Acta GO/NO-GO de publicación informativa, CTA de venta controlados. |
| KH-13.11.04 — Gate GN-4 | Verificar vendedor, factura, pasarela productiva autorizada, soporte, devoluciones, R1 efectivo, compra/acuse/entrega y conciliación. | Acta separada; prueba real solo autorizada, no usar Sandbox para venta pública. |
| KH-13.11.05 — Gate GN-5 y operación | Evaluar ampliaciones por ruta, actor, oferta y tratamiento; no autorizar Conecta implícitamente. Monitorizar errores, vencimientos y obligaciones. | Registro de alcance, supervisión, responsables y rollback; no cerrar P0 sin pruebas. |

**Gate de épica:** Liberación autorizada por alcance, no aprobación automática por build o por documento.

### KH-13.12 — Asistente de ayuda fundamentado

| Prioridad | Dependencia de cierre | Responsable propuesto | Trazabilidad |
|---|---|---|---|
| P1 | 13.11; evaluación DAT/JUR/TEC | TEC/ED/DAT/SOP | REQ-16; HE-16; D-ADR011-16,18 |

| ID / tarea | Trabajo requerido | Evidencia de aceptación |
|---|---|---|
| KH-13.12.01 — Corpus público | Indexar solo revisiones vigentes aprobadas; referencias a versión y política aplicable, retiro/invalidez e aislamiento de datos. | Pruebas de no recuperar expedientes, PQR, borradores ni consentimientos. |
| KH-13.12.02 — Respuesta y escalamiento | Respuestas con fuente y límites, abstenerse si no hay evidencia o hay ambigüedad; derivar a soporte, nunca decidir retracto o devolución. | Pruebas de preguntas difíciles, contradicciones, inyección y escalamiento. |
| KH-13.12.03 — Evaluación y liberación | Revisar proveedor, privacidad, costo, precisión, seguridad y auditoría; flags y fallback a búsqueda. | Gate P1 independiente y autorización; no bloquea lanzamiento L0. |

**Gate de épica:** Asistente opcional, solo si aporta valor medido y no debilita privacidad.

## 6. Contratos lógicos y diseño físico

No prescribir una colección por cada concepto. La decisión física deberá justificarse por ciclo de vida, ACL, integridad e inmutabilidad. Reutilizar Strapi, PostgreSQL, Astro, Redis y componentes actuales donde se compruebe su pertinencia; no agregar dependencias externas como requisito sin análisis.

| Entidad lógica | Atributos mínimos | Invariante / implementación candidata |
|---|---|---|
| `contenido-editorial` | ID AY/INS/GLO, familia, slug, título, resumen, cuerpo estructurado, tipo documental, audiencia, referencias, etiquetas | Una identidad y URL canónica; puede ser colección común con discriminador o tipos separados si permisos lo exigen |
| `revision-editorial` | contenido, número, versión funcional, hash, autor, revisor, aprobador, fechas, estado, evidencia | Publicar solo revisión aprobada; conservar historia suficiente para auditoría y reversión |
| `categoria-editorial` | clave, título, descripción, orden, padre, audiencia | Clasificación no sustituye ACL; evitar jerarquías cíclicas |
| `contexto-ayuda` | pantalla/tarea estable, rol, ID AY, fragmento o ancla, prioridad, versión aplicable | Reutiliza artículo; no crea una segunda fuente de verdad |
| `documento-politica` | CF, conceptos POL, jurisdicción, ámbito, responsable, slug | Identidad estable; versión vigente derivada, no campo mutable independiente sin validación |
| `version-politica` | CF, versión, cuerpo íntegro, hash, aprobación, vigencia, alcance, reemplazo, motivos | Inmutable tras publicar; fechas no solapadas para mismo ámbito/condición sin regla explícita |
| `aceptacion-contractual` | sujeto, versión/hash, contexto, orden/componente cuando aplique, fecha, acción, prueba | Evento privado append-only; no equivale a autorización de datos |
| `autorizacion-datos` | sujeto, responsable, finalidad, versión aviso, categoría, otorgamiento/revocación, prueba | Estado por finalidad y responsable; historial de revocación, no booleano universal |
| `caso-atencion` | radicado, tipo, canal, actor o contacto mínimo, hora, estado, responsable, vencimientos y referencias | Radicado durable, acceso restringido, no casos públicos |
| `evento-caso` | caso, evento, instante, actor, resolución/notificación, evidencia | Historial; reasignación no reinicia plazo |
| `decision-aplicabilidad` | MCN-ID, alcance, supuesto, decisión, fundamento, aprobador, vigencia | Condicionado no equivale a no aplicable; reevaluar ante cambio |
| `evidencia-control` | requisito/test, referencia a artefacto seguro, entorno, SHA, fecha, revisor, resultado | No almacenar secretos o PII en Git; evidencia verificable |
| `inventario-tratamientos` | responsable/encargado, finalidad, datos, destinatarios, país, retención, base, medidas | Privado, propietario y revisiones definidos |
| `clasificacion-oferta` | oferta/version, vendedor, tipo, intensidad, reconocimiento, régimen y aprobación | Impide publicación de oferta cuya clasificación requerida no se haya validado |
| `feedback-ayuda` | AY, versión, voto, motivo opcional limitado, fecha, agregación | Minimización, antispam y no indexación; nunca notas de expediente |

### 6.1. Contratos mínimos a especificar y probar

| Capacidad | Entrada mínima | Salida / garantía |
|---|---|---|
| Listar contenido público | Familia, categoría, consulta, audiencia opcional | Revisiones publicadas e indexables según ámbito; paginación; no PII |
| Resolver contexto de ayuda | Clave pantalla/tarea y audiencia | AY, fragmento aprobado, URL y versión funcional; fallback seguro |
| Consultar documento CF | ID y ámbito; versión opcional | Contenido aprobado, vigencia, hash, estado e histórico autorizado |
| Resolver políticas para oferta | Contexto autenticado de servidor, operador y oferta/version | Conjunto determinístico de referencias; error si ambiguo/incompleto |
| Registrar aceptación contractual | Sujeto derivado de sesión, snapshot, acción explícita, versión y correlación | ID de prueba durable, fecha de servidor, idempotencia; no aceptar identidad arbitraria |
| Registrar/revocar autorización | Sujeto, finalidad, responsable, aviso, decisión | Estado efectivo y evidencia histórica; propagación verificable |
| Radicar caso | Categoría, descripción mínima, canal, contacto verificado según necesidad | Radicado y acuse; protección antiabuso; no revelar detalles a terceros |
| Consultar caso | Identidad y prueba de acceso autorizadas | Estado, próximos pasos y comunicaciones visibles para el titular |
| Registrar ejecución de remedio | Caso, autorización, operación en dominio, correlación | Resultado verificable, estado conciliado o pendiente explícito |
| Publicar revisión editorial | Identidad de revisión, aprobaciones y dependencias | Versión publicada, auditoría e invalidación de índices/caché |

### 6.2. Contratación bilateral: secuencia de referencia

```mermaid
sequenceDiagram
 participant U as Usuario
 participant F as Formacion
 participant P as Registro autorizado
 participant R as Reservas
 U->>F: Solicita oferta o paquete
 F->>P: Resuelve versiones aplicables
 P-->>F: Documentos aprobados y referencias
 F-->>U: Resumen total y condiciones
 U->>F: Aceptacion explicita
 F->>P: Registra evidencia idempotente
 P-->>F: Referencia durable
 F->>R: Snapshot firmado y referencias
 R->>R: Valida sujeto alcance importe y contrato
 R-->>U: Orden y acuse segun modalidad
 Note over F,R: Error o ambiguedad bloquea nuevo cobro; historicos intactos
```

Diseñar el esquema versionado de `politicas_ref` con identidad CF/version/digest/alcance, vendedor y evidencia de aceptación. No sobrescribir campos utilizados por `es_paquete_ruta`, descuentos o reconocimiento de derechos. No emitir orden/reserva ni activar acceso gratuito sujeto a aceptación sin evidencia válida. El flujo de reserva directa requiere reconciliación específica (no asumir que el mismo mecanismo de órdenes cubre todo). Pruebas de acceso previo, compra anónima cuando permitida, cotización expirada, firma, repetición, cambio de versión y caída de dependencias. HMAC verifica el emisor; la titularidad y autorización se comprueban además en cada operación. Consumir contratos existentes de outbox y eventos de prestación sin duplicar el ledger.

### 6.3. Atención y reloj jurídico

```mermaid
flowchart TD
 A[Solicitud recibida] --> B[Radicado y acuse durable]
 B --> C[Clasificacion por tipo]
 C --> D[Asignacion y vencimiento aplicable]
 D --> E[Revision humana y respuesta]
 E --> F{Remedio economico procede}
 F -->|Si| G[Operacion autorizada en Reservas]
 G --> H[Conciliacion y notificacion]
 F -->|No| I[Respuesta motivada y notificacion]
 H --> J[Cierre con evidencia]
 I --> J
```

Separar fecha/hora recepción, inicio jurídico del término, calendario, vencimiento, prórroga motivada, ejecución y comunicación. Una falla de email no borra radicado; mantener cola de reintento y alerta. Reasignación no reinicia reloj. No confundir solicitud de reversión con devolución por retracto; consultar MCN §§4–4.2 y aprobación JUR. No introducir una regla universal de 15 días para todos los casos. Si corresponde devolución parcial manual, registrar autorización, prueba de ejecución efectiva y conciliación; no simular mediante void total. No persistir secretos o datos de pago completos en caso. Estado de consulta accesible únicamente con prueba de titularidad/token no enumerable. Probar contingencia de canal y recuperación.

## 7. Matriz de producción editorial

El inventario fuente MMC-IC-001 conserva 158 unidades objetivo (95 AY, 12 CF, 16 INS, 35 GLO), 72 L0 (35/12/10/15), y 12 AY opcionales de reserva fuera de objetivo. AY-36–41 y GLO-16–20 se priorizan para F2 y están dentro del inventario de 158, no sumarlos de nuevo. INS-16 contacto es P0 operativo adicional a las 10 páginas institucionales de L0; se puede presentar como página o ruta canónica enlazada según diseño. Cobertura se mide por obligaciones y recorridos aplicables, no por porcentaje bruto de artículos.

### 7.1. Lotes reconciliados

| Lote | Alcance | Condición de publicación |
|---|---|---|
| A — Fundamentos | INS-01–08, INS-10, AY-01–03, GLO-09/10/17–19 | WP aprobado; taxonomía reconciliada; datos y CTA reales |
| B — Identidad, acceso y soporte | AY-04–06, AY-13–15, AY-35, INS-16, CF-01–03 | SSO, soporte, identificación jurídica y privacidad probados |
| C — Compra y confianza | AY-07–12, CF-04/05/09, GLO-02–05 | Política aprobada, pasarela autorizada, reclamos y devoluciones comprobados |
| D — Aprendizaje y comunidad | AY-16–18, AY-25–29, CF-07/08/10/12, INS-09 | Recorridos y permisos verificados, reconocimientos revisados |
| E — Acompañamiento y operación | AY-19–24, AY-30–34, CF-06/11, GLO-06–08 | R1 cerrado para flujo comercial; Studio y expedientes autorizados |
| F — Fase 2 | AY-36–41, GLO-16–20, INS-05/10 actualizados, CF-04/06/07/08 si se afectan | Conceptos aprobados pueden publicarse antes; procedimientos y ofertas solo tras gate F2 |
| G — Ampliación | AY-42–95, INS-11–15, GLO-21–35 | Demanda, cobertura de funciones reales, evidencia y mantenimiento disponible |
| H — Reserva | AY-96–107 | Justificación de demanda y funcionalidad; no duplicar |

Complemento: registrar todos los GLO-01–15 aunque no estén enumerados individualmente en los lotes. GLO-16–20 son F2 prioritarios, no parte de los 15 L0. No interpretar L0 como obligación de publicar material incorrecto; estado bloqueado y responsable para cada pieza que aún no puede salir. Ajustar INS-10/AY-36–41 y glosario al estado comprobado de rutas; el acta reporta 2A/B/C desplegadas pero no certifica venta pública. No afirmar eliminación definitiva del enum hasta comprobar código y BD; TAX-01 conserva alias históricos y tipos reales, incluida distinción formato/plantilla según validación. No publicar Conecta como capacidad disponible.

### 7.2. Inventario maestro de ejecución

El siguiente índice deriva directamente de MMC (títulos, no sustitución de su estructura, audiencia, referencias o aceptación). El agente debe usar la fila completa del documento maestro para redacción y validación. Todos los estados iniciales son pendientes. No se crean nuevas identidades por publicación multicanal.

| ID | Título | Lote/fase de referencia | Estado inicial |
|---|---|---|---|
| AY-01 | Qué es el portal y cómo empezar | L0 | Pendiente |
| AY-02 | Tipos de recursos y cómo elegir | L0 | Pendiente |
| AY-03 | Recursos gratuitos y de pago | L0 | Pendiente |
| AY-04 | Crear cuenta e iniciar sesión | L0 | Pendiente |
| AY-05 | Recuperar acceso | L0 | Pendiente |
| AY-06 | Actualizar perfil y preferencias | L0 | Pendiente |
| AY-07 | Consultar precio, alcance y condiciones | L0 | Pendiente |
| AY-08 | Realizar una adquisición | L0 | Pendiente |
| AY-09 | Pago pendiente, fallido o duplicado | L0 | Pendiente |
| AY-10 | Pago aprobado sin recurso visible | L0 | Pendiente |
| AY-11 | Facturación y comprobantes | L0 | Pendiente |
| AY-12 | Solicitar retracto, devolución o reversión según corresponda | L0 | Pendiente |
| AY-13 | Encontrar recursos en Mi Aprendizaje | L0 | Pendiente |
| AY-14 | Descargar, acceder y actualizar un recurso | L0 | Pendiente |
| AY-15 | Comprender vigencia y licencias | L0 | Pendiente |
| AY-16 | Utilizar el aula y consultar progreso | L0 | Pendiente |
| AY-17 | Actividades y entregas | L0 | Pendiente |
| AY-18 | Uso offline y límites de acceso | L0 | Pendiente |
| AY-19 | Qué es el acompañamiento y cómo adquirirlo | L0 | Pendiente |
| AY-20 | Consultar sesiones disponibles y vencimiento | L0 | Pendiente |
| AY-21 | Agendar y seleccionar especialista | L0 | Pendiente |
| AY-22 | Reprogramar, cancelar e inasistencia | L0 | Pendiente |
| AY-23 | Ingresar a un encuentro y resolver problemas | L0 | Pendiente |
| AY-24 | Consultar acuerdos y seguimiento | L0 | Pendiente |
| AY-25 | Crear proyecto y gestionar hitos | L0 | Pendiente |
| AY-26 | Registrar evidencias y proteger su visibilidad | L0 | Pendiente |
| AY-27 | Insignias, constancias y competencias | L0 | Pendiente |
| AY-28 | Participar en la comunidad y directorio | L0 | Pendiente |
| AY-29 | Reportar contenido o conducta inadecuada | L0 | Pendiente |
| AY-30 | Crear un recurso en Studio | L0 | Pendiente |
| AY-31 | Revisar, publicar y versionar | L0 | Pendiente |
| AY-32 | Gestión de talleres y asistencia | L0 | Pendiente |
| AY-33 | Preparación, agenda y expediente | L0 | Pendiente |
| AY-34 | Cómo participar como autor, especialista o aliado | L0 | Pendiente |
| AY-35 | Contactar soporte y seguir una solicitud | L0 | Pendiente |
| AY-36 | Qué es una ruta de conocimiento aplicado | F2 | Pendiente |
| AY-37 | Elegir una ruta según un objetivo o proyecto | F2 | Pendiente |
| AY-38 | Iniciar y recorrer una ruta aplicada | F2 | Pendiente |
| AY-39 | Reconocer recursos y sesiones ya adquiridos | F2 | Pendiente |
| AY-40 | Crear o revisar una ruta en Studio | F2 | Pendiente |
| AY-41 | Evaluar resultados de una ruta y evidencias del proyecto | F2 | Pendiente |
| AY-42 | Qué puedo hacer sin registrarme | L1 | Pendiente |
| AY-43 | Elegir según experiencia, necesidad y tiempo | L1 | Pendiente |
| AY-44 | Buscar y filtrar recursos | L1 | Pendiente |
| AY-45 | Cerrar sesión y proteger mi cuenta | L1 | Pendiente |
| AY-46 | Solicitar acceso, actualización o eliminación de datos | L1 | Pendiente |
| AY-47 | Gestionar preferencias de comunicaciones | L1 | Pendiente |
| AY-48 | Resolver problemas de inicio de sesión | L1 | Pendiente |
| AY-49 | Comparar variantes de una oferta | L1 | Pendiente |
| AY-50 | Consultar el estado de una orden | L1 | Pendiente |
| AY-51 | Diferenciar compra, reserva y matrícula | L1 | Pendiente |
| AY-52 | Consultar una solicitud de devolución | L1 | Pendiente |
| AY-53 | Abrir una guía y usarla en contexto | L1 | Pendiente |
| AY-54 | Descargar y completar una plantilla | L1 | Pendiente |
| AY-55 | Interpretar formatos y protocolos | L1 | Pendiente |
| AY-56 | Utilizar una calculadora o herramienta | L1 | Pendiente |
| AY-57 | Resolver descarga o archivo incompatible | L1 | Pendiente |
| AY-58 | Reanudar una lección o actividad | L1 | Pendiente |
| AY-59 | Entender las estaciones pedagógicas | L1 | Pendiente |
| AY-60 | Consultar evaluaciones y retroalimentación | L1 | Pendiente |
| AY-61 | Participar en talleres presenciales | L1 | Pendiente |
| AY-62 | Preparar materiales para una actividad práctica | L1 | Pendiente |
| AY-63 | Resolver problemas de sincronización del progreso | L1 | Pendiente |
| AY-64 | Elegir modalidad y especialista de acompañamiento | L1 | Pendiente |
| AY-65 | Prepararse para una sesión de acompañamiento | L1 | Pendiente |
| AY-66 | Qué sucede si el especialista cancela | L1 | Pendiente |
| AY-67 | Qué hacer si no encuentro disponibilidad | L1 | Pendiente |
| AY-68 | Sesión ausente o enlace desactualizado | L1 | Pendiente |
| AY-69 | Comprar sesiones adicionales | L1 | Pendiente |
| AY-70 | Definir objetivos de un proyecto aplicado | L1 | Pendiente |
| AY-71 | Registrar línea base y avances del proyecto | L1 | Pendiente |
| AY-72 | Construir mi portafolio de aplicación | L1 | Pendiente |
| AY-73 | Compartir una evidencia con un especialista | L1 | Pendiente |
| AY-74 | Interpretar resultados y límites de un proyecto | L1 | Pendiente |
| AY-75 | Configurar visibilidad en el directorio territorial | L1 | Pendiente |
| AY-76 | Publicar una contribución en comunidad | L1 | Pendiente |
| AY-77 | Retirar una publicación o solicitar moderación | L1 | Pendiente |
| AY-78 | Consultar y verificar una insignia | L1 | Pendiente |
| AY-79 | Preparar evidencias de una competencia | L1 | Pendiente |
| AY-80 | Organizar lecciones y estaciones en un curso | L1 | Pendiente |
| AY-81 | Crear guías y plantillas en Studio | L1 | Pendiente |
| AY-82 | Definir objetivos y criterios de evaluación | L1 | Pendiente |
| AY-83 | Documentar fuentes y referencias de un recurso | L1 | Pendiente |
| AY-84 | Configurar licencias y atribución | L1 | Pendiente |
| AY-85 | Configurar una oferta y sus condiciones | L1 | Pendiente |
| AY-86 | Solicitar revisión y resolver observaciones | L1 | Pendiente |
| AY-87 | Retirar o corregir un recurso publicado | L1 | Pendiente |
| AY-88 | Gestionar calendario y asignaciones del facilitador | L1 | Pendiente |
| AY-89 | Registrar asistencia y gestionar incidencias | L1 | Pendiente |
| AY-90 | Gestionar mi habilitación y disponibilidad | L1 | Pendiente |
| AY-91 | Registrar cierre y acuerdos de un encuentro | L1 | Pendiente |
| AY-92 | Consultar liquidación y resolver diferencias | L1 | Pendiente |
| AY-93 | Vincular una organización o aliado | L1 | Pendiente |
| AY-94 | Reportar un problema técnico o de seguridad | L1 | Pendiente |
| AY-95 | Solicitar alternativa de accesibilidad | L1 | Pendiente |
| AY-96 | Compartir un recurso o enlace público | Reserva L2 | Pendiente |
| AY-97 | Cambiar idioma o formatos disponibles | Reserva L2 | Pendiente |
| AY-98 | Solicitar cambio o corrección de perfil | Reserva L2 | Pendiente |
| AY-99 | Aplicar descuentos o promociones disponibles | Reserva L2 | Pendiente |
| AY-100 | Comprar para otra persona, si se habilita | Reserva L2 | Pendiente |
| AY-101 | Actualizar datos de facturación | Reserva L2 | Pendiente |
| AY-102 | Consultar cambios de versión | Reserva L2 | Pendiente |
| AY-103 | Participar en conversaciones y grupos | Reserva L2 | Pendiente |
| AY-104 | Encontrar personas con intereses afines | Reserva L2 | Pendiente |
| AY-105 | Solicitar corrección de una constancia | Reserva L2 | Pendiente |
| AY-106 | Proponer un espacio de práctica o actividad de campo | Reserva L2 | Pendiente |
| AY-107 | Consultar estado del servicio y novedades | Reserva L2 | Pendiente |
| CF-01 | Términos generales y condiciones de uso | L0 según aplicabilidad | Pendiente |
| CF-02 | Política de tratamiento de datos y aviso de privacidad | L0 según aplicabilidad | Pendiente |
| CF-03 | Cookies, almacenamiento y preferencias | L0 según aplicabilidad | Pendiente |
| CF-04 | Condiciones de compra y acceso | L0 según aplicabilidad | Pendiente |
| CF-05 | Retracto, devoluciones, reversión y reclamaciones | L0 según aplicabilidad | Pendiente |
| CF-06 | Acompañamientos, cancelación y reprogramación | L0 según aplicabilidad | Pendiente |
| CF-07 | Calidad, evaluación y reconocimientos | L0 según aplicabilidad | Pendiente |
| CF-08 | Evidencias, proyectos y portafolio | L0 según aplicabilidad | Pendiente |
| CF-09 | Autoría, propiedad intelectual y licencias | L0 según aplicabilidad | Pendiente |
| CF-10 | Comunidad, moderación y prestadores | L0 según aplicabilidad | Pendiente |
| CF-11 | Seguridad, IA e interoperabilidad | L0 según aplicabilidad | Pendiente |
| CF-12 | Accesibilidad, inclusión y participación | L0 según aplicabilidad | Pendiente |
| INS-01 | Qué es Iwagé Conocimiento | L0 | Pendiente |
| INS-02 | Nuestro origen | L0 | Pendiente |
| INS-03 | Filosofía y manifiesto | L0 | Pendiente |
| INS-04 | Modelo pedagógico | L0 | Pendiente |
| INS-05 | Metodología y tipos de recursos | L0 | Pendiente |
| INS-06 | Calidad, curaduría y validación | L0 | Pendiente |
| INS-07 | Laboratorio vivo | L0 | Pendiente |
| INS-08 | Ecosistema Iwagé | L0 | Pendiente |
| INS-09 | Comunidad, autores y especialistas | L0 | Pendiente |
| INS-10 | Nuestro futuro y contacto institucional | L0 | Pendiente |
| INS-11 | Arquitectura del conocimiento | L1 | Pendiente |
| INS-12 | Tipos de conocimiento | L1 | Pendiente |
| INS-13 | Manifiesto ampliado | L1 | Pendiente |
| INS-14 | Autores y especialistas | L1 | Pendiente |
| INS-15 | Impacto y aprendizajes | L1 | Pendiente |
| INS-16 | Contacto institucional | P0 operativo | Pendiente |
| GLO-01 | Recurso de conocimiento | L0 | Pendiente |
| GLO-02 | Versión | L0 | Pendiente |
| GLO-03 | Licencia | L0 | Pendiente |
| GLO-04 | Concesión de acceso | L0 | Pendiente |
| GLO-05 | Oferta comercial | L0 | Pendiente |
| GLO-06 | Derecho de acompañamiento | L0 | Pendiente |
| GLO-07 | Sesión | L0 | Pendiente |
| GLO-08 | Especialista habilitado | L0 | Pendiente |
| GLO-09 | Conocimiento adquirido | L0 | Pendiente |
| GLO-10 | Conocimiento aplicado | L0 | Pendiente |
| GLO-11 | Proyecto | L0 | Pendiente |
| GLO-12 | Hito | L0 | Pendiente |
| GLO-13 | Evidencia | L0 | Pendiente |
| GLO-14 | Insignia | L0 | Pendiente |
| GLO-15 | Constancia | L0 | Pendiente |
| GLO-16 | Ruta de conocimiento aplicado | F2 | Pendiente |
| GLO-17 | Curso | F2 | Pendiente |
| GLO-18 | Guía | F2 | Pendiente |
| GLO-19 | Plantilla | F2 | Pendiente |
| GLO-20 | Objetivo | F2 | Pendiente |
| GLO-21 | Formato | L1 | Pendiente |
| GLO-22 | Protocolo | L1 | Pendiente |
| GLO-23 | Curaduría | L1 | Pendiente |
| GLO-24 | Competencia | L1 | Pendiente |
| GLO-25 | Misión Viva | L1 | Pendiente |
| GLO-26 | Laboratorio vivo | L1 | Pendiente |
| GLO-27 | Acompañamiento especializado | L1 | Pendiente |
| GLO-28 | Mentoría | L1 | Pendiente |
| GLO-29 | Asesoría técnica | L1 | Pendiente |
| GLO-30 | Prestador | L1 | Pendiente |
| GLO-31 | Aliado | L1 | Pendiente |
| GLO-32 | Portafolio | L1 | Pendiente |
| GLO-33 | Retracto | L1 | Pendiente |
| GLO-34 | Reversión del pago | L1 | Pendiente |
| GLO-35 | Iwagé Conecta | L1 | Pendiente |

### 7.3. Definición de listo editorial (DoR) y terminado (DoD)

DoR: ID, fuente, audiencia, propósito, dependencia, responsable, tipo y política vinculada; confirmar qué capacidad existe y si es comunicable. DoD: texto aprobado por competencia, referencias verificadas, versiones, revisión técnica del procedimiento, privacidad, metadatos, accesibilidad, enlaces válidos, prueba de aceptación, responsable de mantenimiento y estado publicado solo si gate permite. Un artículo desactualizado se corrige o retira con redirección/fallback; una política cambia mediante nueva versión, no por edición de versión aceptada. El texto jurídico no debe redactarse a partir de una inferencia de código. Producción asistida por IA solo con fuentes aprobadas, revisión humana y prohibición de inventar canales, operadores, plazos o resultados.

## 8. Matrices de trazabilidad

### 8.1. Requisitos (16)

| ID | Requisito | Bloque propuesto | Brecha principal |
|---|---|---|---|
| REQ-01 | Inventario de ayuda, políticas, rutas y actores | 13.0 | HE-01/13/14 |
| REQ-02 | Tipos documentales y taxonomía compartida | 13.1 | HE-03/13 |
| REQ-03 | Búsqueda por términos, preguntas y rol | 13.2 | HE-02/03 |
| REQ-04 | Ayuda contextual enlazada | 13.3 | HE-02 |
| REQ-05 | Política canónica, versiones e historial | 13.4 | HE-05 |
| REQ-06 | Relación política–regla–control–evidencia | 13.4 | HE-05/15 |
| REQ-07 | Aceptaciones y autorizaciones diferenciadas | 13.5 | HE-06/07/08 |
| REQ-08 | Portal institucional basado en White Paper | 13.6 | HE-03/14 |
| REQ-09 | Workflow editorial y versiones | 13.7 | HE-04 |
| REQ-10 | Navegación, SEO e indexación selectiva | 13.8 | HE-11/12 |
| REQ-11 | Accesibilidad y baja conectividad | 13.8 | HE-11 |
| REQ-12 | Atención humana, escalamiento y seguimiento | 13.9 | HE-09/10 |
| REQ-13 | Utilidad y mejora editorial | 13.9 | HE-09/16 |
| REQ-14 | Inventario MVP y validación de procedimientos | 13.10 | HE-02/13/14 |
| REQ-15 | Gate integral de lanzamiento | 13.11 | HE-14/15 |
| REQ-16 | Asistente fundamentado en ayuda pública | 13.12 (P1) | HE-16 |

### 8.2. Decisiones (18)

| ID | Decisión ADR | Disposición propuesta |
|---|---|---|
| D-ADR011-01 | Tres centros públicos en el portal existente, no tres aplicaciones | Confirmar arquitectura modular; HE-03 |
| D-ADR011-02 | Identidad editorial estable y taxonomía separada de recursos pedagógicos | Confirmar separación; HE-13 |
| D-ADR011-03 | Ayuda por tarea, audiencia, contexto y versión, con contenido canónico reutilizado | Extender base F06; HE-02 |
| D-ADR011-04 | Política canónica y versiones publicadas inmutables, vigencia y alcance explícitos | Nuevo registro; HE-05 |
| D-ADR011-05 | Política vinculada a regla, control, procedimiento y evidencia | Nuevo mapa control/evidencia; HE-15 |
| D-ADR011-06 | Separar aceptación contractual, autorización de datos, consentimientos opcionales y preferencias | Reusar F11 sin mezclar finalidades; HE-08 |
| D-ADR011-07 | Congelar condiciones y referencias de políticas por orden/línea/componente en Reservas | Extender snapshot y ambos checkout; HE-06/07 |
| D-ADR011-08 | Radicación accesible sin cuenta cuando corresponda, seguimiento privado y reloj de trámite | Nuevo caso formal; HE-09/10 |
| D-ADR011-09 | Identidad institucional trazada a WP y evidencia factual | Derivar WP con verificación; HE-03/14 |
| D-ADR011-10 | Workflow editorial con revisión por competencia y aprobación separada | Reusar patrón F09; HE-04 |
| D-ADR011-11 | Proyección de lectura pública separada de borradores y registros privados | ACL y proyección pública; HE-08/11 |
| D-ADR011-12 | SEO técnico, accesibilidad y navegación como criterios de liberación | Extender layout y navegación; HE-11/12 |
| D-ADR011-13 | Soporte humano, retroalimentación y métricas minimizadas | Reusar revisión financiera y evaluar soporte; HE-09 |
| D-ADR011-14 | Integración por contratos versionados, sin duplicar autoridad de dominio | Contratos bilaterales; HE-06/07/12 |
| D-ADR011-15 | Gates independientes para publicación informativa, comercio y fase 2 | Separar GN; HE-14/15 |
| D-ADR011-16 | Asistente IA posterior, corpus aprobado, citas, abstención y escalamiento | Diferir IA; HE-16 |
| D-ADR011-17 | Modelo evolutivo mínimo, reconciliación previa, migración aditiva y rollback seguro | Diseño mínimo aditivo; HE-01/03/04 |
| D-ADR011-18 | Relación con Iwagé Conecta por referencia y finalidad autorizada, no fusión de perfiles | Futuro, sin migrar actores ni compartir datos por defecto; HE-15/16 |

### 8.3. Hallazgos (16)

| ID | Prioridad | Hallazgo y alcance | Resolución / evidencia requerida |
|---|---|---|---|
| HE-01 | P0 | Colisión KH-12 (E, F01–04) | Aprobar KH-13 y mapeo de referencias, conservar historial |
| HE-02 | P0 | Ayuda de Studio anterior en código (E, F06/F08) | Inventario clave→artículo, revisión por tarea/rol, enlaces profundos, fallback seguro |
| HE-03 | P0 | No se localizó CMS público dedicado ni taxonomía editorial (B) | Esquema de contenido no comercial, búsqueda pública, publicación por rol |
| HE-04 | P0 | `registro-editorial` específico de recursos (E, F09) | Reusar patrón sin debilitar ACL ni acoplar política a curso; auditoría de transición |
| HE-05 | P0 | No se encontró registro canónico de políticas vigentes/históricas (B) | Documento/versiones inmutables, scope, aprobación, hash y referencia recuperable |
| HE-06 | P0 | Snapshot firmado admite campo libre de política; ruta usa banderas de paquete (E, F15/F16/R04) | Mantener compatibilidad y añadir referencias de versión aplicable y prueba de aceptación; verificar emisor, sujeto, oferta, vencimiento, persistencia |
| HE-07 | P0 | Checkout por orden, reserva directa, ruta gratis y paquete son recorridos distintos (E, F13/F14/R03) | Inventariar ingreso gratuito/pago/presencial/externo y aplicar reglas según modalidad, evitar bypass |
| HE-08 | P0 | Consentimiento de portafolio ya existe pero no prueba autorización general (E, F11/F12) | Separar aceptación, autorización y preferencias; enlazar revocación y purga de proyecciones |
| HE-09 | P0 | No se localizó radicación general con seguimiento/reloj (B, R08 solo revisión financiera) | Diseñar registro único PQR y derechos de datos, autenticación de seguimiento, SLA, contingencia humana |
| HE-10 | P0 | Void y cancelación no demuestran retracto/reversión ni devolución parcial (E, R05/R06) | Procedimientos distintos, responsable, trazabilidad de ejecución y nota crédito cuando aplique |
| HE-11 | P0 | Shell solo evidencia meta básica y noindex staging; no sitemap/canonical editorial localizado (E/B, F07/F18) | Indexación por allowlist de publicados; noindex y no-store de privados, ACL no reemplazable por robots |
| HE-12 | P0 | Enlaces a ayuda/legal del sitio raíz en Reservas (E, R07) | Verificar destino, propietario, contrato de vigencia y redirecciones; no crear duplicado legal |
| HE-13 | P0 | Enums antiguos aún en código; acta de BD reporta cero (E/A, F17/F03/F04) | Validar con ADR-010 y mantener taxonomía pública reconciliada |
| HE-14 | P0 | Actas de R1 y rutas no sustituyen validación de build efectivo y venta real (A, F03/F05) | Evidencia SHA/imagen, gates, sandbox, prueba real solo autorizada |
| HE-15 | P0 | Operador, facturación, clasificación educativa y tratamientos no verificados | Resolver DN-01–14 y preparar políticas sin datos inventados |
| HE-16 | P1 | Asistente y analítica futuros deben aislar corpus público y datos de soporte | Diferir IA; pruebas de minimización, abstención y escalamiento |

### 8.4. Controles normativos (64)

| Control | Referencia MCN | Clase | Disposición preliminar | Evidencia de cierre |
|---|---|---|---|---|
| MCN-COM-01 | N01 art. 50(a), N03 | L/P0 | NL | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-02 | N01 arts. 23,50(b,c); N02 art. 4 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-03 | N01 arts. 26,50; N02 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-04 | N01 arts. 29–33 | L/P0 | V | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-05 | N01 arts. 37,42–44,50 | L/P0 | V | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-06 | N01 art. 50(d,e); N05 arts. 6–12 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-07 | N01 art. 50(e,f); N05 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-08 | N01 art. 50(h), N02 art. 4 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-09 | N01 art. 50 parágrafo | L/P0 | NL | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-10 | N01 art. 53 | C/P0 | V | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-11 | N01 arts. 5,7–11,23 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-12 | N01 arts. 23,50; N05 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-REC-01 | N01 art. 47, N02 art. 3, N04 | C/P0 | V | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-02 | N01 art. 47 excepciones | C/P0 | V | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-03 | N02 art. 3; N04 | C/P0 | V | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-04 | N01 art. 50(h), N02 art. 4 | C/P0 | P | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-05 | N01 art. 51; N06 | C/P0 | V | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-06 | N02 art. 4(g); N01 art. 50(g) | L/P0 | NL | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-07 | N01 art. 58 num. 5 | C/P0 | NL | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-08 | N01 arts. 23,42,47,50 | L/P0 | P | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-09 | N01 arts. 23,50; N02; N05 | L/P0 | P | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-10 | N01 arts. 23,50; N02 | V/P1 | V | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-DAT-01 | N07 arts. 3,4,17,18; N08 cap. 25 | L/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-02 | N07 arts. 9,10,12,17; N08 cap. 25 | L/P0 | NL | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-03 | N07 arts. 8,12,17; N08 cap. 25 | L/P0 | NL | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-04 | N07 arts. 4,5,6,7,12; N08 | L/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-05 | N07 arts. 8,14; N08 | L/P0 | NL | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-06 | N07 arts. 8,15,16; N08 | L/P0 | NL | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-07 | N07 arts. 4,8,17; N08 cap. 25 | L/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-08 | N07 arts. 4,17,18 | L/P0 | P | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-09 | N07 arts. 17,18; N09 instrucciones SIC | L/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-10 | N07 art. 25; N08 cap. 26; N10 | C/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-11 | N07 arts. 17,18,26; N08 cap. 25 | C/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-12 | N07 arts. 4,9,12; N08 | L/P0 | NL | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-13 | N07 arts. 4,9,12; N11 | C/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-14 | N07 arts. 4,9,17; N08 | L/P0 | P | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-15 | N07 arts. 4,5,6,9,17 | L/P0 | P | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-16 | N07; N12 lineamientos SIC IA | C/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-17 | N07 arts. 4,9,17,18,26; N08 | C/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-EDU-01 | N13 art. 2.6.6.8; N14 | C/P0 | V | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-02 | N13 art. 2.6.6.8 y parte 6 | C/P0 | V | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-03 | N13; N01 arts. 23,29 | C/P0 | V | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-04 | N01 arts. 23,29; N13 | L/P0 | P | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-05 | N01 arts. 23,7; normativa profesional específica por verificar | C/P0 | P | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-06 | N01 arts. 23,50; ADR-009 (interno) | L/P0 | P | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-07 | N01 arts. 6,7,23; normativa sectorial por verificar | C/P0 | V | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-08 | WP-IC-001; N01 art. 23 | V/P1 | P | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-09 | WP-IC-001; N07 | V/P1 | P | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-PI-01 | N15 arts. 30,183 y modificaciones; N16 | L/P0 | V | NC-19; titularidad/licencia, contrato y reclamación; cumplir criterio específico de MCN. |
| MCN-PI-02 | N15 art. 183 modificado; N17 | C/P0 | V | NC-19; titularidad/licencia, contrato y reclamación; cumplir criterio específico de MCN. |
| MCN-PI-03 | N15, N16; N01 art. 23 | L/P0 | P | NC-19; titularidad/licencia, contrato y reclamación; cumplir criterio específico de MCN. |
| MCN-PI-04 | N15,N16; N07 | L/P0 | V | NC-19; titularidad/licencia, contrato y reclamación; cumplir criterio específico de MCN. |
| MCN-PI-05 | N15,N16; N01 art. 23 | C/P0 | V | NC-19; titularidad/licencia, contrato y reclamación; cumplir criterio específico de MCN. |
| MCN-COMU-01 | N01 arts. 37,42; N07; compromiso interno | V/P0 | P | NC-19; moderación y debido proceso; cumplir criterio específico de MCN. |
| MCN-ACC-01 | N18 arts. 14,16; N01 art. 23 | C/P0 | V | NC-20; tareas accesibles y revisión de aplicabilidad; cumplir criterio específico de MCN. |
| MCN-ACC-02 | N19 WCAG 2.2 | V/P1 | V | NC-20; tareas accesibles y revisión de aplicabilidad; cumplir criterio específico de MCN. |
| MCN-FIN-01 | N20; Código de Comercio y RUT según régimen | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-02 | N20 ET arts. 615,616-1,616-2; N21 | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-03 | N20 art. 616-1; N21 Decreto 442/2023 | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-04 | N20; Estatuto Tributario según operación | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-05 | N01 arts. 50,51; N05; N20 | L/P0 | P | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-06 | N22; estatuto rentas municipal vigente | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-07 | Contrato civil/comercial, laboral y seguridad social según hechos; N01 art. 23 | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-08 | N01 arts. 23,50,53; normativa financiera según modelo | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |

Los estados P/NL/V son preliminares de KH-13.0, no PASS. La matriz MCN conserva fuentes, interpretación, clase, reglas, responsables y pruebas de cada requisito. No se ha actualizado la legislación ni se declara cumplimiento. Las 64 filas deben verificarse individualmente con su fuente y alcance; cualquier N/A necesita decisión motivada, aprobada y revisable.

## 9. Pruebas de aceptación y regresión

### 9.1. 16 pruebas de tarea, F2 y taxonomía

| ID | Tarea y piezas | Evidencia de aceptación |
|---|---|---|
| T-01 | AY-02, AY-27, INS-05 y GLO-16–19 | Visitante distingue curso, guía, plantilla, ruta aplicada y reconocimientos; sin asistencia del moderador |
| T-02 | AY-09–10, AY-35 | Pago pendiente: usuario encuentra ayuda, evita repetir cobro y puede escalar |
| T-03 | AY-05, AY-35 | Recuperación accesible sin sesión, con alternativa segura |
| T-04 | AY-19–23, CF-06 | Agenda/cancelación coincide con fechas y política autorizada; saldo, reserva y derechos reconciliados |
| T-05 | AY-33, CF-08 | Especialista ve solo encuentros asignados; entiende obligaciones de expediente |
| T-06 | AY-30–31, CF-09 | Autor crea y versiona curso/guía/plantilla con taxonomía vigente |
| T-07 | CF-02, contacto y ayuda de derechos de datos | Titular encuentra canal y recibe radicado; trazabilidad |
| T-08 | AY-12, CF-05 | Diferencia retracto, devolución y reversión; canal de reclamación probado |
| T-09 | INS-01, INS-08–10 | Visitante identifica negocios y recursos transversales, presente y futuro |
| T-10 | AY-18, CF-12 | Recorridos críticos utilizables con teclado y móvil; barreras documentadas |
| T-11 | CF-01, CF-04, CF-06 | Cambio de política no modifica adquisición previa; versión recuperable |
| T-12 | AY-35, workflow editorial | Feedback/escalamiento llega a responsable; corrección publicada con historial |
| T-F2-01 | AY-36–38 | Distingue curso autónomo y ruta; elige ruta por objetivo/proyecto; si la función no está liberada, solo explicación conceptual |
| T-F2-02 | AY-39, CF-04/06 | Reconoce derechos previos válidos sin doble cobro o doble asignación de sesiones |
| T-F2-03 | AY-40–41 | Curador compone ruta sin clonar; proyecto/evidencia y progreso se gestionan por rol, sin confundir consumo con logro |
| T-TAX-01 | AY-02, AY-30, INS-05, GLO-16–19 | Filtros, ficha, ayuda, Studio y búsqueda usan tipos vigentes; referencias legacy preservadas mediante mapeo validado |

### 9.2. 24 pruebas normativas y operativas

| Test | Controles principales | Caso y criterio de aceptación |
|---|---|---|
| NC-01 | COM-01,10; FIN-01 | Identidad legal visible, vendedor por SKU, tercero no habilitado bloqueado |
| NC-02 | COM-02–06,12 | Ficha/checkout coinciden; total completo; editar/cancelar; aceptación explícita, sin extras ni doble cobro |
| NC-03 | COM-06,07 | Recuperar orden, términos, licencia y acuse aun tras actualización/reinicio; conservar integridad |
| NC-04 | COM-08,11; REC-04 | Recurso no entregado o prestación incumplida; remedio procedente y reembolso trazado |
| NC-05 | REC-01–03 | Ejercicio oportuno de retracto; contrato iniciado con/sin acuerdo; revisión de excepción y 15 días calendario |
| NC-06 | REC-05 | Reversión por causal; instrucciones de aviso al emisor y trámite diferenciado |
| NC-07 | REC-06,07; COM-09 | PQR sin cuenta, radicado/fecha/hora, seguimiento privado, respuesta legal y enlace SIC |
| NC-08 | REC-08,09; EDU-06; FIN-05 | Cancelación por usuario/prestador, reprogramación, política congelada, saldo correcto, devolución parcial real autorizada |
| NC-09 | DAT-01–03 | Consentimiento granular y recuperable; rechazo de marketing sin afectar cuenta; avisos y contacto real |
| NC-10 | DAT-04,14,15 | Menores/sensibles según política; perfil privado; visibilidad y retiro; grabación bloqueada |
| NC-11 | DAT-05,06 | Consulta y reclamo con calendario hábil, prórroga motivada, rectificación y revocación |
| NC-12 | DAT-07 | Retención, supresión, caché, índices, backups y excepción de conservación verificables |
| NC-13 | DAT-08,15,17 | IDOR en reserva, expediente y portafolio; HMAC no sustituye autorización individual; ámbito separado |
| NC-14 | DAT-09,10,11 | Simulacro de incidente; decisión RNBD; contratos y países del proveedor revisados |
| NC-15 | DAT-12,13 | Rastreadores opcionales no operan sin permiso aplicable; baja comercial y no envío posterior |
| NC-16 | DAT-16,17 | IA no extrae expediente ni datos ajenos; control de fuentes y supervisión; integración sin autorización rechazada |
| NC-17 | EDU-01–04 | Ficha y publicidad educativa correcta, constancia, insignia privada y ruta compuesta clasificada |
| NC-18 | EDU-05,07 | Prestador no habilitado y actividad de campo sin control de riesgo bloqueados |
| NC-19 | PI-01–05; COMU-01 | Recurso sin licencia bloqueado; reclamación y moderación; retiro autorizado; conservación limitada |
| NC-20 | ACC-01,02 | Tareas críticas por teclado/lector y móvil; documentos y PQR accesibles, alternativa y reporte de barreras |
| NC-21 | FIN-02–04,06–08 | Facturación/nota crédito según sujeto; revisión tributaria, contractual y territorial; flujo de fondos aprobado |
| NC-22 | FIN-05; REC-09 | Liquidación solo de partidas elegibles; reintento no duplica; consulta fallida no aparenta éxito |
| NC-23 | EDU-08,09 | Fuente y revisión pedagógica; evaluación no equivale a asistencia; evidencia voluntaria |
| NC-24 | Todas | Actualización de política con nueva versión; enlaces vigentes, aceptación cuando proceda y contratos históricos preservados |

### 9.3. Pruebas técnicas complementarias propuestas

| ID | Escenario | Resultado exigido |
|---|---|---|
| TEC13-01 | Publicar borrador sin rol o revisión, acceder a preview de otro ámbito | Denegado por backend; sin fuga en búsqueda ni sitemap |
| TEC13-02 | Dos editores actualizan misma revisión | Conflicto explícito, no perder cambios |
| TEC13-03 | Editar versión CF ya aceptada o publicar vigencias incompatibles | Rechazo de modificación y solapamiento; histórico íntegro |
| TEC13-04 | Checkout directo omite prueba de aceptación o manipula sujeto/digest | Rechazo antes de orden/cobro; no side effects |
| TEC13-05 | Snapshot expira, cambia política o integración caída | Revalidación y estado explícito; no cobro duplicado |
| TEC13-06 | Consentimiento opcional rechazado, revocado o pertenece a otro titular | Finalidad separada; propagación verificada; ACL efectiva |
| TEC13-07 | PQR duplicada, consulta ajena, acuse fallido o reinicio | Un radicado, no fuga, acuse recuperable y reloj intacto |
| TEC13-08 | Plazos con festivos, prórrogas y reasignación | Cómputo aprobado por JUR; historial sin reinicio arbitrario |
| TEC13-09 | Falla de consulta financiera o devolución parcial | Estado pendiente/error explícito y conciliación autorizada |
| TEC13-10 | Borrador, expediente, datos privados y caché con dos usuarios | No indexación, no acceso ni caché cruzada |
| TEC13-11 | Importación repetida, migración y rollback con compras/PQR abiertas | Sin duplicados ni pérdida de obligaciones |
| TEC13-12 | Regresión KH-11/12, SSO, checkout gratis/pago, rutas y ledger | Contratos y derechos preservados; no doble cobro |
| TEC13-13 | Navegación móvil, teclado, lector y conectividad limitada | Tareas críticas operables y alternativa accesible |
| TEC13-14 | Desactivar nuevas ventas/publicaciones | Compras anteriores, atención, consentimientos y prestaciones continúan |

Registrar por prueba ID, SHA de ambos sistemas, imagen y entorno, actor, precondición, fixture sintético, pasos, esperado, observado, evidencia sanitizada, estado PASS/FAIL/BLOCKED o N/A motivado, defecto y responsable. Ejecutar endpoints reales y DB staging para integridad, Playwright para recorrido y seguridad, y simulacros operativos con personas responsables. No sumar pruebas reportadas de KH-11/12 como aprobación de KH-13. No ejecutar pagos reales sin autorización. Las 40 pruebas del ADR se mantienen; los 14 escenarios adicionales complementan, no sustituyen, sus criterios. Ninguna prueba nueva se ha ejecutado en este plan.

## 10. Decisiones pendientes y gates

### 10.1. Decisiones normativas

| ID | Decisión | Responsable | Bloqueo |
|---|---|---|---|
| DN-01 | Identidad jurídica de operador y vendedores por SKU, contratos de intermediación | DIR/JUR | GN-0, CF-01/04 |
| DN-02 | Régimen tributario, factura, IVA, retenciones, ICA, cuentas y flujo de fondos | FIN/JUR | GN-0/4 |
| DN-03 | Clasificación educativa de cursos y rutas, intensidad y constancias | PED/JUR | GN-0/5, CF-07 |
| DN-04 | Aplicabilidad retracto por modalidad/paquete y consentimiento de inicio | JUR/COM | GN-1/4, CF-05 |
| DN-05 | Mecanismo real de reversión y devolución total/parcial, calendario y conciliación | FIN/JUR | GN-2/4 |
| DN-06 | Inventario de datos, responsables/encargados, países, contratos y RNBD | DAT/JUR/FIN | GN-0/2 |
| DN-07 | Edad mínima/población y tratamiento especial de menores y sensibles | DAT/JUR/PED | GN-2 |
| DN-08 | Tabla de retención por clase documental, expediente, financiero, backups y legal hold | DAT/FIN/JUR | GN-2 |
| DN-09 | Roles de especialista y profesiones, contratos, seguridad en campo | PED/JUR/COM | Oferta afectada |
| DN-10 | Derechos de autor, licencias y acuerdos de productores | ED/JUR | Publicación afectada |
| DN-11 | Alcance IA, proveedores, cookies y notificaciones comerciales | DAT/TEC/JUR | Función afectada |
| DN-12 | Canales efectivos de PQR, SLA, responsables y contingencia | SOP/DIR | GN-3/4 |
| DN-13 | Accesibilidad aplicable y objetivo WCAG, alternativas | ED/TEC/JUR | GN-3/4 |
| DN-14 | Integración Conecta y rutas: fines, roles, visibilidad y contratos | DIR/DAT/PED | GN-5 |

DN-01, DN-02, DN-04 y DN-05 quedaron cerradas el 2026-12-07 **por acotación** en [19-acta §2](19-acta-cierre-da05-y-dn-01-02-04-05.md): fija la regla de operación, el bloqueo técnico y el trabajo pendiente, y nombra sin disolver el dictamen de profesional habilitado que sigue haciendo falta. La firma se consigna en [16-registro §4](16-registro-firmas-kh13.md), donde la columna *Requiere externo* sigue diciendo **sí**.

### 10.2. Decisiones arquitectónicas

| ID | Propuesta | Estado |
|---|---|---|
| DA-01 | KH-13 editorial, ADR-011; aprobar alias y rutas documentales | Colisión comprobada, aprobación pendiente |
| DA-02 | CMS mínimo, política/version separada y auditoría editorial por sujeto | **Resuelta para KH-13.1 como Opción A** (dos colecciones aditivas + extensión de `registro-editorial`): diseño físico y permisos de ese alcance aceptados en [17-acta](17-acta-aceptacion-alcance-kh13-1.md); sigue pendiente el diseño físico del resto del epic |
| DA-03 | Reusar subjectKey y autoridad existente, separar finalidad y evidencia | Ubicación definitiva de registros pendiente |
| DA-04 | Registro de caso único, Chatwoot como canal si satisface requisitos | Verificación operacional pendiente |
| DA-05 | Extender snapshot compatible con referencias de versiones y aceptaciones | **Cerrada como contrato 2026-12-07** en [19-acta §1](19-acta-cierre-da05-y-dn-01-02-04-05.md): se extiende dentro de `kh11.quote.v1` por `politicas_ref.normativo`, con referencia a la revisión editorial vigente y sus tres defectos asignados. **No está implementada** — U-09 sigue abierto como trabajo |
| DA-06 | Búsqueda simple de publicados, índices y fallback | Diseñar y medir en staging |
| DA-07 | TAX residual en código; R1 y rutas con actas pero entorno no verificado | Reconciliación de servidor pendiente |
| DA-08 | Nombrar ED/JUR/PED/DAT/SOP/FIN/TEC y titular de gate | Designado y firmado en [15-acta](15-acta-designacion-titulares-kh13.md) §8 (2026-12-07): denominaciones funcionales acumuladas en Dirección; la competencia habilitada de JUR/DAT/FIN sigue pendiente |

DA-01: nomenclatura KH-13 adoptada en la solicitud, queda incorporar y aprobar el mapa de referencias en el repositorio; no significa aprobación integral del ADR. Las demás DA y DN se resuelven por alcance y fase. No se firma política ni diseño físico en este documento.

### 10.3. Gates

| Gate | Condiciones de salida | Evidencia mínima | Estado |
|---|---|---|---|
| G0 documental | Siete insumos, nomenclatura y diagnóstico coherentes | Plan y referencias versionadas | Elaborado; incorporación pendiente |
| GN-0 | Operador, vendedor, régimen, tratamientos, naturaleza de oferta y alcance identificados | DN aprobadas por responsables, inventarios | Pendiente |
| GN-1 | ADR-011, diseño físico, permisos, contratos y políticas/procedimientos del alcance aprobados | Actas, matrices, plan staging y rollback | **Aprobada con límite para el núcleo aditivo** ([18-acta](18-acta-go-produccion-kh13-1.md), 2026-12-07); el resto del epic y la producción siguen sujetos a sus actos |
| GN-2 | Controles técnicos/operativos aplicables verificados | Resultados T/NC/TEC13 y MCN por alcance; KH-11/12 efectivos | **Aprobada con límite para el núcleo aditivo**; los 64 controles MCN/DN sin dictamen, diferidos a GN-3/GN-4 |
| GN-3 | Publicación informativa: contenido, privacidad, accesibilidad, contacto y atención aplicables | Acta de divulgación, ventas desactivadas si no autorizadas | Pendiente |
| GN-4 | Comercialización: oferta legal, aceptación, pago real autorizado, entrega, soporte, factura, devolución y conciliación | Pruebas completas y aprobación independiente de operación comercial | NO-GO hasta evidencia |
| GN-5 | Nuevas rutas, actores, tratamientos e integraciones validados individualmente | Clasificación y contratos; aprobación de cada alcance | Pendiente según ampliación |

Los GN conservan IDs de MCN y ADR-011. Un subconjunto de GN-2 aplicable a divulgación puede cerrar GN-3 antes de GN-4; no se publican garantías comerciales no implementadas. GN-5 no afirma que rutas no existan; regula ampliaciones. Un fallo P0 aplicable al alcance bloquea liberación. Riesgos P1 requieren registro, responsable y revisión; no aplazar obligación legal bajo etiqueta P1. Gate de entrada a construcción exige aprobación expresa del alcance técnico; el actual GO condicionado permite solo diseño detallado y borradores.

## 11. Migración, rollout y rollback

1. Incorporar documentación, verificar estado efectivo de repositorios/infraestructura, permisos y bases. No sobrescribir cambios locales ni ejecutar `git reset` destructivo. Identificar SHA de imágenes, versiones y espacio libre.
2. Preparar rama de trabajo en ambos repositorios según contrato, migraciones aditivas y preflight. Ensayar backup/restauración con datos protegidos; no copiar producción con PII a entornos no autorizados. Dry-run e informe de colisiones, no reclasificar recursos de ADR-010 desde este bloque.
3. Desplegar primero consumidores compatibles cuando sea preciso; conservar versiones anteriores de contrato, migrar sin romper órdenes históricas. Asegurar unicidad, constraints, idempotencia y permisos reales de BD. No reconstruir aceptaciones inexistentes.
4. Separar flags de CMS público, ayuda, confianza, aceptación, venta, PQR y asistente; no usar flags para desactivar derechos o atención obligatoria de usuarios existentes. Default seguro; si falta política aplicable, bloquear nueva oferta afectada y ofrecer soporte.
5. Probar staging aislado con pasarela Sandbox, roles sintéticos, navegador y base real; revisar rollback y recuperación. Registrar diferencias respecto al servidor. Revalidar R1 y rutas para cualquier flujo habilitado.
6. Publicar informativo solo tras GN-3 y autorización explícita; observar enlaces, errores, privacidad, atención y SEO. Mantener compra deshabilitada por alcance hasta GN-4. Ninguna venta pública con Sandbox.
7. Activar comercio únicamente tras GN-4 y autorización separada de producción; transacción controlada real solo si autorizada y conforme a procedimiento. Monitorizar acuses, PQR, vencimientos, devoluciones, conciliación y entrega. Ampliar por GN-5, no por defecto.
8. Ante incidente: detener nuevas operaciones afectadas mediante flags, restaurar lectura compatible y conservar registros/obligaciones; reconciliar antes de reactivar. No revertir destructivamente políticas aceptadas, PQR, derechos, pagos o eventos. Si rollback de esquema no es seguro, forward-fix aditivo con autorización y contingencia.

## 12. Observabilidad y mantenimiento

| Indicador | Definición / acción | Dueño |
|---|---|---|
| Cobertura editorial crítica | Piezas aplicables aprobadas / piezas críticas aplicables; backlog de brechas | ED |
| Recorridos documentados | Tareas verificadas / tareas efectivamente habilitadas | OP/QA |
| Utilidad y búsqueda | Votos válidos, consultas sin resultado agregadas; revisar dudas recurrentes | ED/SOP |
| PQR y derechos de datos | Casos abiertos, vencimientos próximos, vencidos y acuses fallidos; acción inmediata según SLA aprobado | SOP/DAT |
| Contratación | Rechazos de snapshot, referencias faltantes, órdenes sin acuse; investigar sin exposición de PII | TEC/COM |
| Remedios | Solicitudes aprobadas sin ejecución/conciliación, diferencias y duplicados | FIN |
| Privacidad | Acceso indebido, revocaciones sin propagación, fugas a índice/caché; incidente y contención | DAT/TEC |
| Vigencia editorial | Revisiones vencidas, políticas en conflicto, enlaces rotos | ED/JUR |
| SEO y accesibilidad | Páginas públicas válidas, indexación, errores, rendimiento y barreras | ED/TEC |

Definir umbrales y periodicidad con responsables en 13.0. No usar métricas personales de soporte para marketing ni recopilar consultas sensibles innecesarias. Integrar cambio de código/contrato con mapa de artículos y políticas afectados en el perfil editorial de validación existente (previa comprobación de `validation-policy.yaml`). Cada PR debe indicar si cambia conducta visible, términos, tratamiento de datos, accesibilidad, SEO o soporte; si aplica, actualización de documentación y prueba. Revisión periódica y extraordinaria por cambio normativo, incidente o cambio funcional.

## 13. Estructura documental y evidencias

```text
docs/
  kh-13/
    ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md
    README.md
    01-white-paper-identidad-iwage-conocimiento.md
    02-benchmark-ayuda-confianza-comunicacion-institucional.md
    03-matriz-maestra-contenidos.md
    04-matriz-cumplimiento-normativo.md
    05-informe-reconciliacion-kh-13-0.md
    06-reconciliacion-entorno-efectivo.md
    07-diseno-fisico-contratos-y-acl.md
    08-plan-produccion-editorial-y-registro-de-versiones.md
    09-procedimientos-atencion-y-cumplimiento.md
    10-plan-pruebas-migracion-rollout.md
    GATE-ENTRADA-KH13.md
    GATE-KH-13-EVIDENCIAS.md
    CHANGELOG.md
```

Nombres de nuevos derivados propuestos; no afirman existencia en repositorio. README es este plan si se aprueba la ubicación. Conservar los originales y registrar equivalencias; no copiar datos privados o evidencias con PII a repos. Los documentos 06–10 y gates se producen por el agente durante diseño/ejecución, no se consideran completados por este plan. Gate de evidencias append-only con referencia segura a artefactos. Cada cierre de bloque: ID, alcance, cambios, commits, migraciones, pruebas reales, fallos/omitidas, control normativo aplicable, riesgo residual, estado de contenidos, rollback y recomendación. No avanzar automáticamente si un gate depende de aprobación externa.

## 14. Orden inmediata para el agente del servidor

**Ejecutar únicamente KH-13.0 efectivo.** Leer los siete documentos y ADR/contratos vigentes; incorporar documentación sin alterar KH-12 de rutas. Inventariar ambas líneas base y entorno efectivo, comparar con SHA auditados, resolver alias, verificar TAX/R1/rutas, confirmar operador y responsables, revisar sitio raíz, Chatwoot/soporte, datos, facturación y pasarela sin exponer secretos. Elaborar diseño mínimo no destructivo, matriz de diferencias, contratos de referencia, registro DN/DA, propuesta de presupuesto editorial por lote, plan de pruebas y rollback. Ejecutar solo regresión aislada autorizada. Entregar GO/GO condicionado/NO-GO para GN-0/GN-1 por alcance y detenerse.

No ejecutar migraciones, modificar esquemas productivos, alterar políticas o contratos reales, habilitar ventas, desplegar, cambiar ledger, implementar Conecta, o activar IA desde esta orden. Borradores editoriales pueden prepararse paralelamente, sin publicarlos ni aprobarlos. Tras revisión humana, se autorizará el bloque y alcance siguiente de manera explícita.

## 15. Referencias y control de versión

- WP-IC-001 — White Paper de identidad v0.1.0.
- BM-IC-001 — Benchmark internacional, colombiano y local v0.1.0.
- MMC-IC-001 — Matriz Maestra de Contenidos v0.1.0.
- MCN-IC-001 — Matriz de Cumplimiento Normativo v0.1.0.
- ADR-011 v0.1.0 — Arquitectura editorial, orientación al usuario, confianza y transparencia institucional.
- KH-13.0 v0.1.0 — Informe de reconciliación; fuentes de código por SHA en su §11.
- [Formación, revisión auditada](https://github.com/Camilosal/app_formacion/tree/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1) y [Reservas, revisión auditada](https://github.com/Camilosal/Portal-Reservas/tree/10b181579f579980d75f821c4cc15683b5dd364d).
- ADR-009 v0.2, KH-11.10-R1, ADR-010 v0.4 y KH-12 de rutas según evidencia en KH-13.0.

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1.0 | 2026-12-06 | Plan maestro inicial KH-13, alineación ADR-011, backlog, inventario, pruebas y gates; renumeración editorial sin interferir con KH-12 |

**Limitación:** no se ha revalidado código o servidor después de KH-13.0, no se ha verificado legislación nueva ni se han asignado personas, plazos o costos. No se afirma cumplimiento, aprobación de política o readiness productivo. No se modificaron repositorios. Toda implementación está condicionada a diseño y autorización por alcance.

## 16. Actualización aditiva — KH-13.0-E (2026-12-06)

El texto y los estados anteriores conservan el corte histórico de 0.1.0. La orden KH-13.0-E incorporó al árbol de trabajo la reconciliación efectiva, inspección sin secretos y regresión aislada indicadas abajo; no modificó el informe 05 ni aprobó ADR-011. **Estado actual: GO condicionado para completar análisis y borradores; NO-GO para iniciar KH-13.1, GN-3 y GN-4 hasta cerrar sus condiciones y obtener las autorizaciones pertinentes.** Los ocho archivos originales y los nuevos están sin seguimiento de Git al corte de esta orden.

- [06 — Reconciliación del entorno efectivo](06-reconciliacion-entorno-efectivo.md).
- [07 — Matriz de reutilización y brechas](07-matriz-reutilizacion-y-brechas.md).
- [08 — Reconciliación de 64 controles normativos](08-reconciliacion-controles-normativos.md).
- [09 — Diseño técnico mínimo propuesto](09-diseno-tecnico-minimo.md).
- [10 — Línea base de regresión y resultados](10-linea-base-regresion.md).
- [Gate de entrada y estrategia reconciliada](GATE-ENTRADA-KH13.md).
- [Registro de evidencias KH-13](GATE-KH-13-EVIDENCIAS.md).

Los nombres de archivos de la §13 y del CHANGELOG inicial eran propuestas para un corte anterior; los anteriores son los entregables definidos por la orden KH-13.0-E. No duplicar ADR-011 ni renombrar ADR-009/KH-11 o ADR-010/KH-12. El siguiente bloque requiere aprobación expresa; los gates informativo y comercial permanecen separados y la IA queda fuera del camino crítico.
