# Matriz Maestra de Contenidos — Iwagé Conocimiento


> **Nota de centralización documental (2026-12-06):** copia de la versión de origen 0.1.0, con ajuste de referencias editoriales y ubicación para KH-13. ADR-010/KH-12 conservan su significado de rutas aplicadas; ADR-011/KH-13 corresponden a la capa editorial. Esta edición de organización no aprueba decisiones técnicas, políticas ni gates. Véase [CHANGELOG.md](CHANGELOG.md).

## 0. Control documental

| Campo | Valor |
|---|---|
| ID | MMC-IC-001 |
| Versión | 0.1.0 |
| Fecha de corte | 2026-12-06 |
| Programa | KH-13 — Capa editorial y preparación de lanzamiento |
| Estado | Propuesto; matriz de producción, no contenido aprobado |
| Insumos | WP-IC-001 v0.1.0 y BM-IC-001 v0.1.0 |
| Decisión de actualización | Instrucción del responsable: tipo ruta → curso; tipo kit → plantilla o guía; rutas asociadas a objetivos o proyectos en fase 2 en desarrollo |
| Ruta propuesta | `docs/kh-13/03-matriz-maestra-contenidos.md` |

## 1. Finalidad y alcance

La matriz es el inventario editorial rector del Centro de Ayuda, Centro de Confianza, portal institucional y glosario. Organiza las unidades por necesidad, audiencia, propósito, fuente, dependencia funcional, responsable, relaciones y prueba de aceptación. No sustituye el catálogo pedagógico, ni la matriz normativa, ni el ADR-011. Sirve para que el agente de producción editorial construya piezas verificables sin inventar procedimientos ni obligaciones. No se ha realizado una nueva auditoría de repositorios, servidor o legislación para esta matriz; se parte de los dos documentos anteriores y de la decisión explícita de taxonomía. Ninguna pieza está aprobada por la mera presencia en este inventario.

### 1.1. Reconciliación de taxonomía — TAX-01

| Concepto anterior | Tratamiento a partir de esta matriz | Regla editorial y operativa |
|---|---|---|
| Tipo `ruta` como recurso | `curso` para el recurso formativo autónomo | No usar «ruta» como tipo de contenido activo. Verificar que cada recurso legacy corresponde semánticamente a curso; no realizar una sustitución global que afecte rutas compuestas. |
| Tipo `kit` | `plantilla` o `guía`, según propósito principal | Plantilla cuando organiza o estructura una tarea reutilizable; guía cuando orienta comprensión o ejecución. Si un registro combina ambos, decidir recurso principal y relaciones sin duplicar derechos ni activos. |
| Ruta de conocimiento aplicado | Composición asociada a objetivo o proyecto; fase 2 en desarrollo | Referencia cursos, guías, plantillas y demás recursos pertinentes, actividades, hitos, acompañamientos y evidencias; no es sinónimo de curso ni paquete comercial. |
| Oferta comercial | Condiciones de adquisición | Puede incluir varios recursos o prestaciones; no representa por sí sola una ruta pedagógica. |
| Proyecto/objetivo | Contexto de aplicación y resultado buscado | Las rutas orientan el avance hacia objetivos; el proyecto registra aplicación real, según las funcionalidades aprobadas. |

La instrucción del responsable prevalece sobre ejemplos previos de «kit técnico» en WP §9.1 y sobre descripciones antiguas de ruta como recurso. Actualizar WP, benchmark, glosario, fichas, ayuda contextual, Studio, filtros, búsqueda, datos estructurados y navegación donde corresponda. Confirmar los enums, migraciones, alias, URLs y adquisiciones legacy en KH-13.0/F2 antes de editar código o datos. Preservar identificadores, licencias, derechos históricos y enlaces. No se presupone que toda migración ya esté ejecutada.

```mermaid
flowchart LR
  C[Curso] --> R[Ruta aplicada - fase 2]
  G[Guía] --> R
  T[Plantilla] --> R
  A[Acompañamiento y actividades] --> R
  R --> O[Objetivo o proyecto]
  O --> E[Hitos y evidencias]
  E -. reflexión .-> R
  C --> OF[Oferta comercial]
  T --> OF
  OF -. derechos adquiridos .-> R
```

### 1.2. Presupuesto de producción

| Familia | L0: núcleo benchmark | Ampliación objetivo | Total objetivo | Reserva opcional |
|---|---:|---:|---:|---:|
| Ayuda | 35 | 60 (6 rutas F2 + 54 expansión) | 95 | 12 |
| Confianza | 12 | 0 | 12 documentos consolidados | Separaciones exigidas por revisión jurídica |
| Institucional | 10 | 6 | 16 | Según evidencia |
| Glosario | 15 | 20 | 35 | Según vocabulario |
| Total | 72 | 86 | 158 | 12 candidatos de ayuda |

Los 25 conceptos POL se mantienen cubiertos por 12 documentos candidatos; por eso el objetivo conceptual histórico de 171 unidades se traduce en 158 piezas consolidadas, sin contar 12 candidatos opcionales ni separar avisos/anexos requeridos. L0 conserva los 72 IDs/piezas del benchmark; INS-16/contacto es P0 operativo, aunque pertenezca a la ampliación presupuestaria y se pueda resolver como página compartida enlazada desde INS-10. La explicación de ruta y términos actualizados se vuelve prioritaria por el cambio TAX-01. Los seis artículos F2 tienen prioridad de redacción, no publicación automática. Los términos curso/guía/plantilla pueden publicarse cuando se verifique la taxonomía; ruta y objetivo pueden explicarse conceptualmente sin anunciar operación no validada. No hay obligación de publicar las 158 piezas antes del lanzamiento; se exige cobertura de las funciones efectivamente ofrecidas.

## 2. Convenciones de producción y trazabilidad

| Campo | Significado |
|---|---|
| ID | Estable y no reutilizable: AY ayuda, CF confianza, INS institucional, GLO glosario. Los códigos POL son conceptos de cobertura, no 25 páginas nuevas. |
| L0 / L1 / F2 / L2 | L0 núcleo; L1 ampliación; F2 publicación condicionada a recorrido de fase 2 (o explicación conceptual expresamente aprobada); L2 reserva opcional. |
| P0 / P1 / P2 | P0 necesario para lanzamiento de la capacidad correspondiente; P1 mejora o ampliación; P2 no construir sin demanda/función. |
| Fuente/dependencia | Evidencia que debe consultar el redactor. WP y BM son fuentes documentales; TAX es la decisión de esta revisión; R1 remite al bloque correctivo KH-11.10-R1; F2 al diseño/implementación de rutas. Los nombres de funciones son orientativos hasta reconciliar. |
| Responsable | Rol propuesto, no persona asignada: ED editorial; PED pedagógico; TEC técnico/seguridad; COM comercial/finanzas; OP operación; JUR jurídico/privacidad; COMU comunidad/aliados; SOP soporte; DIR dirección/fundador. |
| Estado | Todas las filas parten de `inventariado`; fuente pendiente de verificar, redacción pendiente, revisión pendiente. No declarar aprobado/publicado por inferencia. |

Fuentes de continuidad: [app_formacion](https://github.com/Camilosal/app_formacion), [Portal-Reservas](https://github.com/Camilosal/Portal-Reservas), ADR-009 v0.2.0, KH-11, KH-11.10-R1, KH-PED-01, WP-IC-001 (secciones citadas), BM-IC-001 (patrones P-01–12, requisitos REQ-01–16, pruebas T-01–12). Registrar SHA efectivo, ruta/archivo, versión de política y prueba antes de publicar; no confundir el informe histórico con el entorno actual. La matriz no asigna fechas ni nombres sin confirmación.

## 3. Centro de Ayuda — inventario operativo

Cada artículo de procedimiento incluye título como pregunta o tarea, resultado, antes de comenzar, pasos verificados por rol, qué ocurre después, errores/alternativas, enlaces a política y soporte, fecha y versión. Para explicaciones: concepto, diferencias, ejemplo y siguiente acción. Para solución de problemas: síntoma, comprobaciones seguras, límites y escalamiento. No solicitar claves, números de tarjeta, datos sensibles o notas de expediente por canales no autorizados. Procedimientos internos con información sensible se mantienen privados; ayuda pública por rol solo con información necesaria.

### 3.1. Núcleo L0 — 35 artículos

| ID | Artículo | Audiencia / tipo | Propósito y estructura mínima | Fuente / dependencia | Responsable | Criterio de aceptación | Enlaces / patrón BM |
|---|---|---|---|---|---|---|---|
| AY-01 | Qué es el portal y cómo empezar | Todos; Guía | Entender qué ofrece el portal; explorar, elegir y empezar | WP §§4–5,8–9; catálogo público y navegación efectiva | ED | Visitante identifica recurso pertinente y siguiente paso | INS-01, AY-02; P-01, P-09 |
| AY-02 | Tipos de recursos y cómo elegir | Visitante; Referencia | Distinguir curso, guía, plantilla y demás tipos vigentes; ruta como composición de fase 2 | TAX; esquema de recurso y catálogo; WP §9 corregido | PED | No clasifica ruta ni kit como tipos activos; ejemplos y CTA coherentes | INS-05, AY-36, GLO-16–19; P-04 |
| AY-03 | Recursos gratuitos y de pago | Visitante; FAQ | Distinguir recursos gratuitos/de pago, requisitos de acceso y condiciones | Catálogo, ofertas y checkout; CF-04 | COM | Precio y acceso coinciden con una oferta de prueba; sin promesas de acceso ilimitado | CF-04, AY-07; P-04 |
| AY-04 | Crear cuenta e iniciar sesión | Todos; Tutorial | Crear cuenta, verificar identidad e ingresar; ruta alternativa de soporte | SSO efectivo y registro; CF-02 | TEC | Recorrido limpio con usuario nuevo y sin duplicar cuenta | CF-02, AY-05; P-01 |
| AY-05 | Recuperar acceso | Todos; Solución | Recuperar cuenta; mensajes seguros, pasos y escalamiento | SSO y recuperación efectiva; soporte | TEC | Recuperación probada sin revelar existencia de cuentas ni secretos | CF-02, AY-35; P-05 |
| AY-06 | Actualizar perfil y preferencias | Todos; Procedimiento | Actualizar perfil, preferencias y privacidad; distinguir finalidades | Perfil y consentimientos reales; CF-02/03 | TEC | Cambio persiste y revocación de preferencia se verifica | CF-02, CF-03; P-07 |
| AY-07 | Consultar precio, alcance y condiciones | Comprador; Referencia | Leer ficha: alcance, precio total, licencia, disponibilidad y vendedor | Catálogo/oferta, snapshot, identidad del operador | COM | Ficha y checkout coinciden en condiciones, precio y versión | CF-04, CF-09; P-06 |
| AY-08 | Realizar una adquisición | Comprador; Tutorial | Elegir oferta, revisar orden, pagar y comprobar confirmación | Checkout, Reservas, Wompi; E2E real autorizado | COM | Compra sandbox completa; no afirma pago real si no habilitado | CF-04, AY-09, AY-13; P-02 |
| AY-09 | Pago pendiente, fallido o duplicado | Comprador; Solución | Identificar estados de pago; evitar repetir cobro; escalar discrepancias | Estados de pago, outbox, soporte | COM | Pruebas pendiente/fallido/duplicado con siguiente acción segura | CF-05, AY-35; P-05 |
| AY-10 | Pago aprobado sin recurso visible | Comprador; Solución | Conciliar pago confirmado y acceso faltante; consultar orden y radicar | Outbox, grants, R1, soporte | COM | No solicita nuevo pago; caso de retraso recuperable y radicado | CF-05, AY-35; P-05 |
| AY-11 | Facturación y comprobantes | Comprador; Procedimiento | Identificar comprobante, factura aplicable y canal de solicitud | Operador fiscal, emisión y atención verificadas | COM | Ejemplo anonimizado y canal probado; no prometer factura inexistente | CF-04, AY-35; P-06 |
| AY-12 | Solicitar retracto, devolución o reversión según corresponda | Comprador; Procedimiento | Diferenciar retracto, devolución, reversión y reclamación; canal y seguimiento | CF-05 aprobada, procedimiento financiero y jurídico | JUR | Usuario identifica trámite aplicable y canal aun sin sesión | CF-05, AY-35; P-06 |
| AY-13 | Encontrar recursos en Mi Aprendizaje | Beneficiario; Tutorial | Localizar adquisiciones, permisos y estados desde Mi Aprendizaje | Biblioteca y concesiones; cuenta de prueba | TEC | Dos usuarios ven solo sus propios recursos; pendiente visible | AY-10, AY-14; P-02 |
| AY-14 | Descargar, acceder y actualizar un recurso | Beneficiario; Procedimiento | Abrir/descargar según formato y licencia; consultar versión | Activos, versiones, ACL, enlaces autorizados | TEC | Recurso adquirido accesible; no adquirido y expirado restringidos | CF-04, CF-09; P-04 |
| AY-15 | Comprender vigencia y licencias | Beneficiario; Referencia | Comprender vigencia, alcance de versión, licencia y restricciones | Grant y snapshot; licencia aprobada | COM | Distingue licencia de acceso y plazo; no generaliza vigencia | CF-04, CF-09; P-04 |
| AY-16 | Utilizar el aula y consultar progreso | Beneficiario; Tutorial | Navegar aula, estaciones y progreso; diferenciar curso y ruta | Aula efectiva, modelo pedagógico y TAX | PED | Completar lección y recuperar progreso en cuenta de prueba | INS-04, AY-36; P-01 |
| AY-17 | Actividades y entregas | Beneficiario; Tutorial | Realizar actividades, entregar y revisar retroalimentación | Actividades, entregas y rúbricas vigentes | PED | Entrega persiste; revisión y estados corresponden al rol | CF-07, AY-26; P-02 |
| AY-18 | Uso offline y límites de acceso | Beneficiario; Solución | Usar modo offline si habilitado; límites, sincronización, privacidad | Pruebas offline, logout, caché por usuario | TEC | Datos no aparecen a otro usuario; límites y recuperación verificados | CF-02, CF-12; P-08 |
| AY-19 | Qué es el acompañamiento y cómo adquirirlo | Beneficiario; Guía | Distinguir mentoría/asesoría y compra incluida, independiente o posterior | ADR-009; KH-11 R1, oferta y checkout | OP | Explica alcance sin confundir sesión con acceso a curso | CF-06, AY-20; P-04 |
| AY-20 | Consultar sesiones disponibles y vencimiento | Beneficiario; Referencia | Consultar saldo por adquisición, vigencia y estados | Ledger, Mi Acompañamiento, R1 | OP | Saldo coincide con movimientos; expiración explicada | CF-06, AY-21; P-02 |
| AY-21 | Agendar y seleccionar especialista | Beneficiario; Tutorial | Elegir derecho, especialista habilitado, franja y confirmar | R1-03/05/06/11/13; disponibilidad efectiva | OP | Reserva prepagada persiste tras reingreso; sin segundo cobro | CF-06, AY-22; P-02 |
| AY-22 | Reprogramar, cancelar e inasistencia | Beneficiario; Procedimiento | Reprogramar/cancelar; distinguir inasistencia y cancelación del prestador | R1-03/04/05/06/11/12; política congelada | OP | Servidor decide según fecha real; saldo y reserva reconciliados | CF-06, CF-05; P-06 |
| AY-23 | Ingresar a un encuentro y resolver problemas | Beneficiario; Solución | Acceder a encuentro autorizado; audio/video, enlace y escalamiento | R1-13; Jitsi vigente; ACL y consentimiento | OP | Enlace vigente solo a participantes; alternativa humana probada | CF-06, AY-35; P-05 |
| AY-24 | Consultar acuerdos y seguimiento | Beneficiario; Tutorial | Consultar acuerdos compartidos, acciones y seguimiento | R1-02/07/12/13; expediente y ACL | PED | Beneficiario ve acuerdos autorizados; no notas privadas ajenas | CF-08, CF-06; P-07 |
| AY-25 | Crear proyecto y gestionar hitos | Beneficiario; Tutorial | Crear proyecto, objetivos e hitos según capacidades efectivas | Proyecto/hitos; TAX y fase 2; interfaz real | PED | Proyecto propio persiste; no atribuye orquestación no habilitada | AY-37, CF-08; P-10 |
| AY-26 | Registrar evidencias y proteger su visibilidad | Beneficiario; Procedimiento | Adjuntar evidencia, elegir visibilidad y retirar publicación | ACL de evidencias, consentimiento y portafolio; R1 | PED | Otro usuario no accede a evidencia privada; revocación efectiva | CF-08, CF-02; P-07 |
| AY-27 | Insignias, constancias y competencias | Beneficiario; Explicación | Distinguir asistencia, insignia, constancia y competencia demostrada | CF-07 aprobada, criterios y naturaleza educativa | PED | Usuario distingue reconocimiento privado de acreditación oficial | CF-07, GLO-14–15; P-04 |
| AY-28 | Participar en la comunidad y directorio | Todos; Tutorial | Participar en comunidad; directorio voluntario y preferencias | Comunidad, moderación, consentimiento territorial | COMU | Opt-in y retiro de visibilidad probados; no implica registro Conecta | CF-10, CF-02; P-07 |
| AY-29 | Reportar contenido o conducta inadecuada | Todos; Procedimiento | Reportar conducta/contenido; canal, estados y confidencialidad | Moderación, PQRS y soporte operativo | COMU | Reporte de prueba radicado y visible solo a autorizados | CF-10, AY-35; P-05 |
| AY-30 | Crear un recurso en Studio | Autor; Tutorial | Crear recurso en Studio: tipo vigente, contenido, metadatos y revisión | Studio guiado, TAX, esquema y roles efectivos | ED | Autor crea curso, guía o plantilla sin ofrecer ruta/kit como tipo nuevo | CF-09, AY-31; P-03 |
| AY-31 | Revisar, publicar y versionar | Autor/curador; Procedimiento | Revisión editorial, publicación, versión y retiro seguro | Workflow Studio, readiness, roles, versiones | ED | Autor no se autoaprueba sin permiso; historial y dependencias visibles | CF-07, CF-09; P-03 |
| AY-32 | Gestión de talleres y asistencia | Facilitador; Tutorial | Gestionar edición/taller, asistencia e incidencias | Sesiones, disponibilidad, check-in y roles | OP | Facilitador autorizado registra asistencia sin certificar automáticamente | CF-07, CF-10; P-01 |
| AY-33 | Preparación, agenda y expediente | Especialista; Procedimiento | Preparar sesión, consultar agenda asignada y cerrar expediente | R1-02/07/12/13; Studio y ACL | OP | Especialista ve reserva propia sin expediente previo; acceso cruzado rechazado | CF-06, CF-08; P-01, P-07 |
| AY-34 | Cómo participar como autor, especialista o aliado | Interesado; Guía | Describir requisitos, roles, solicitud y estado de habilitación | Registro actual, gobernanza y canales; Conecta en diseño | COMU | No promete marketplace ni habilitación automática; canal probado | INS-09, CF-10; P-10 |
| AY-35 | Contactar soporte y seguir una solicitud | Todos; Procedimiento | Elegir canal de atención, radicar, conservar referencia y seguir caso | Soporte operativo, PQRS, identidad jurídica | SOP | Caso anónimo/público cuando proceda y seguimiento de prueba | CF-05, CF-02; P-05 |

### 3.2. Fase 2 — 6 artículos prioritarios (AY-36 a AY-41)

Redactar primero el concepto AY-36 y preparar los demás en borrador. La explicación de AY-36 puede publicarse con etiqueta de desarrollo y sin CTA operativo falso; los tutoriales y procedimientos AY-37–41 requieren evidencia de la función, permisos, reconocimiento de derechos y revisión del flujo F2. Son P0 **si** el portal ofrece esa capacidad; de lo contrario, no bloquean la salida de fase 1 y permanecen no publicados.

| ID | Artículo | Audiencia / tipo | Propósito y estructura mínima | Fuente / dependencia | Responsable | Criterio de aceptación | Enlaces |
|---|---|---|---|---|---|---|---|
| AY-36 | Qué es una ruta de conocimiento aplicado | Todos; Explicación | Distinguir ruta, curso, oferta y proyecto; objetivos y resultados | TAX; WP §§8–9,19; diseño fase 2 | PED | No anuncia ruta como tipo autónomo ni disponibilidad no validada | AY-02, INS-05, GLO-16 |
| AY-37 | Elegir una ruta según un objetivo o proyecto | Beneficiario; Tutorial | Partir de necesidad, comparar objetivos y requisitos; vincular proyecto si existe | F2: catálogo/composición y proyecto efectivo | PED | Elegir ruta pertinente y verificar prerrequisitos con datos de prueba | AY-25, AY-36 |
| AY-38 | Iniciar y recorrer una ruta aplicada | Beneficiario; Tutorial | Secuencia de etapas, recursos, actividades y criterios de avance | F2: orquestación, UI y estados efectivos | PED | Recargar sesión conserva progreso; camino alternativo documentado | AY-37, AY-39 |
| AY-39 | Reconocer recursos y sesiones ya adquiridos | Beneficiario; Referencia | Distinguir acceso, vigencia y unidades; reconocer derechos sin doble cobro | F2: KH-11.11 contrato y prueba de reconocimiento cuantitativo | COM | Compra previa válida reconocida y unidad no asignada doblemente | CF-04, CF-06, AY-15 |
| AY-40 | Crear o revisar una ruta en Studio | Autor/curador; Procedimiento | Componer recursos existentes, objetivos, hitos, criterios y publicación | F2: Studio de rutas, ACL, grafo y versionamiento | ED | Ruta referencia unidades sin clonarlas; revisión y retiro probados | AY-30, AY-31 |
| AY-41 | Evaluar resultados de una ruta y evidencias del proyecto | Beneficiario/facilitador; Guía | Vincular objetivos, hitos, resultados y evidencias; no equiparar consumo a logro | F2: evaluación, proyectos y privacidad | PED | Progreso y evidencia propios; criterios comprensibles y verificables | AY-26, CF-07, CF-08 |

### 3.3. Ampliación L1 — 54 artículos (AY-42 a AY-95)

P1 en general; promover a P0 cualquier pieza necesaria para un trámite legal o recorrido habilitado que no quede cubierto por L0 (p. ej., ejercicio de derechos de datos). Los artículos de acompañamiento permanecen condicionados a R1 y las funciones no habilitadas se difieren. Las categorías se organizan por intención/rol, no por una relación uno a uno con rutas físicas del sitio.

| ID | Artículo | Audiencia / tipo | Propósito y estructura mínima | Fuente / dependencia | Responsable | Criterio de aceptación | Enlaces |
|---|---|---|---|---|---|---|---|
| AY-42 | Qué puedo hacer sin registrarme | Visitante; FAQ | Explorar, leer ayuda, consultar políticas y contactar | Navegación pública y soporte | TEC | Acciones sin cuenta probadas; límites explícitos | AY-01, AY-04 |
| AY-43 | Elegir según experiencia, necesidad y tiempo | Visitante; Guía | Identificar nivel, requisitos y formato apropiado | Metadatos de recursos y catálogo | PED | Tres perfiles eligen recursos compatibles | AY-02, AY-07 |
| AY-44 | Buscar y filtrar recursos | Todos; Tutorial | Buscar por tema, tipo y filtros; resolver cero resultados | Catálogo y buscador reales | TEC | Consultas conocidas encuentran contenido y alternativa | AY-02 |
| AY-45 | Cerrar sesión y proteger mi cuenta | Todos; Procedimiento | Cerrar sesión, dispositivos compartidos y canales de incidentes | SSO, caché y seguridad | TEC | Logout invalida acceso según implementación | AY-04, CF-11 |
| AY-46 | Solicitar acceso, actualización o eliminación de datos | Titular; Procedimiento | Derechos, identificación proporcionada y canal formal | CF-02 aprobada; procedimiento privacidad | JUR | Solicitud de prueba radicada; límites legales explicados | CF-02, AY-35 |
| AY-47 | Gestionar preferencias de comunicaciones | Todos; Tutorial | Distinguir operativas y comerciales; retirar autorización | Preferencias y registros de consentimiento | TEC | Baja probada sin afectar comunicaciones necesarias | CF-02, CF-03 |
| AY-48 | Resolver problemas de inicio de sesión | Todos; Solución | Sesión caducada, navegador, recuperación y soporte | SSO, mensajes y logs sanitizados | SOP | Errores simulados sin divulgar identidad | AY-05 |
| AY-49 | Comparar variantes de una oferta | Comprador; Guía | Acceso, paquetes, acompañamiento y condiciones | SKU, componentes y snapshot | COM | Variantes del mismo recurso no se confunden | AY-07, CF-04 |
| AY-50 | Consultar el estado de una orden | Comprador; Tutorial | Referencia, estados y comprobantes | Reservas y portal de órdenes | COM | Solo órdenes propias; estados coinciden | AY-08, AY-09 |
| AY-51 | Diferenciar compra, reserva y matrícula | Comprador; Explicación | Identidades, estados y derechos distintos | ADR-009; orden, reserva y grant | COM | Usuario diferencia compra de agendamiento | AY-08, AY-19 |
| AY-52 | Consultar una solicitud de devolución | Comprador; Procedimiento | Radicado, decisión, ejecución y conciliación | CF-05 y soporte; R1-14 | COM | Estado real y referencia sin confundir solicitud con reembolso | AY-12, AY-35 |
| AY-53 | Abrir una guía y usarla en contexto | Beneficiario; Tutorial | Leer alcance, materiales, pasos, límites y aplicación | TAX; ficha guía y activo efectivo | PED | Guía accesible y objetivo verificable | AY-14, GLO-18 |
| AY-54 | Descargar y completar una plantilla | Beneficiario; Tutorial | Campos, instrucciones, ejemplo y versión | TAX; plantilla, formato y licencia | PED | Plantilla utilizable sin anunciar tipo kit | AY-14, GLO-19 |
| AY-55 | Interpretar formatos y protocolos | Beneficiario; Guía | Qué registrar, procedimiento, supuestos y revisión | Catálogo vigente y curaduría | PED | Ejemplo reproduce formato/protocolo validado | AY-02, CF-07 |
| AY-56 | Utilizar una calculadora o herramienta | Beneficiario; Tutorial | Entradas, unidades, resultado, supuestos y límites | Herramientas y validación de fórmulas | PED | Caso conocido reproduce resultado; advertencias visibles | CF-07, AY-26 |
| AY-57 | Resolver descarga o archivo incompatible | Beneficiario; Solución | Formato, navegador, permisos y soporte | Activos y ACL | SOP | Error simulado sin sugerir eludir permisos | AY-14, AY-35 |
| AY-58 | Reanudar una lección o actividad | Beneficiario; Tutorial | Recuperar progreso y estado | Aula, sincronización | PED | Progreso persistente tras recarga | AY-16 |
| AY-59 | Entender las estaciones pedagógicas | Beneficiario; Explicación | Propósito de estaciones, actividades y reflexión | Modelo pedagógico y aula efectiva | PED | No confunde estaciones con obligación idéntica para todos | INS-04, AY-16 |
| AY-60 | Consultar evaluaciones y retroalimentación | Beneficiario; Tutorial | Criterios, resultados, revisión y límites | Evaluación y ACL | PED | Resultados propios y criterio visible | AY-17, CF-07 |
| AY-61 | Participar en talleres presenciales | Beneficiario; Guía | Requisitos, reserva, ubicación y asistencia | Ediciones, oferta, check-in y política | OP | Taller de prueba coincide en horario, aforo y condiciones | CF-06, AY-32 |
| AY-62 | Preparar materiales para una actividad práctica | Beneficiario; Guía | Materiales, seguridad, contexto y alternativas | Ficha y protocolo curados | PED | Materiales y riesgos contrastados por especialista | CF-07 |
| AY-63 | Resolver problemas de sincronización del progreso | Beneficiario; Solución | Conectividad, estado y soporte; no pérdida silenciosa | Aula y offline | TEC | Prueba desconexión/reconexión con resultado documentado | AY-18, AY-35 |
| AY-64 | Elegir modalidad y especialista de acompañamiento | Beneficiario; Guía | Alcance, habilitación, duración, modalidad disponible | R1-11; catálogo y habilitaciones | OP | No promete modalidad no habilitada; ficha coincide con agenda | AY-19, AY-21 |
| AY-65 | Prepararse para una sesión de acompañamiento | Beneficiario; Guía | Objetivo, preguntas y materiales autorizados | Expediente y guía metodológica | PED | Preparación útil sin requerir datos sensibles innecesarios | AY-24, CF-08 |
| AY-66 | Qué sucede si el especialista cancela | Beneficiario; FAQ | Restitución, sustitución o solución según política | CF-06; R1-12; operaciones probadas | OP | Cancelación de prestador restituye o resuelve conforme a política | AY-22, CF-06 |
| AY-67 | Qué hacer si no encuentro disponibilidad | Beneficiario; Solución | Horizonte, vigencia, soporte y resolución | Agenda y política aprobada; R1-11 | OP | Caso sin franjas escala sin prometer disponibilidad | AY-21, AY-35 |
| AY-68 | Sesión ausente o enlace desactualizado | Beneficiario; Solución | Recargar, comprobar estado, soporte sin doble reserva | R1-13; proyección y enlace autorizado | OP | Recuperación tras reprogramación probada | AY-23 |
| AY-69 | Comprar sesiones adicionales | Beneficiario; Tutorial | Compra posterior y derechos separados | KH-11 checkout, SKU y ledger | COM | No recompra curso si ya adquirido; derechos independientes | AY-19, AY-20 |
| AY-70 | Definir objetivos de un proyecto aplicado | Beneficiario; Guía | Contexto, resultado esperado e indicadores | Proyecto, modelo pedagógico y WP §8 | PED | Objetivo verificable y no confunde actividad con resultado | AY-25, AY-37 |
| AY-71 | Registrar línea base y avances del proyecto | Beneficiario; Tutorial | Mediciones, hitos y reflexión | Proyecto/hitos, evidencias | PED | Registro persiste y visibilidad controlada | AY-25, AY-26 |
| AY-72 | Construir mi portafolio de aplicación | Beneficiario; Tutorial | Seleccionar evidencia, contexto y publicar voluntariamente | Portafolio, consentimiento y ACL | PED | Retiro de publicación efectivo; sin exponer terceros | CF-08 |
| AY-73 | Compartir una evidencia con un especialista | Beneficiario; Procedimiento | Autorizar alcance y tiempo; retirar permiso | Expediente, ACL y consentimiento | PED | Acceso limitado a asignación y plazo | AY-26, CF-08 |
| AY-74 | Interpretar resultados y límites de un proyecto | Beneficiario; Guía | Contrastar supuestos, resultados y mejoras | WP §§8,18; rúbrica de aplicación | PED | Distingue observación de causalidad y registra límites | INS-06, AY-41 |
| AY-75 | Configurar visibilidad en el directorio territorial | Todos; Tutorial | Opt-in, ubicación aproximada y retiro | Directorio, preferencias y CF-02 | COMU | Retiro probado y datos mínimos visibles | AY-28 |
| AY-76 | Publicar una contribución en comunidad | Todos; Tutorial | Normas, formatos, moderación y privacidad | Comunidad efectiva y CF-10 | COMU | Publicación y reporte probados por rol | AY-29 |
| AY-77 | Retirar una publicación o solicitar moderación | Todos; Procedimiento | Retirar, denunciar y escalar decisiones | Moderación y retención | COMU | Flujo de prueba con registro y visibilidad correctos | AY-29, CF-10 |
| AY-78 | Consultar y verificar una insignia | Beneficiario; Tutorial | Criterio, emisión y enlace verificable si existe | Insignias y verificación efectiva | PED | Ejemplo real verificado sin afirmar acreditación oficial | AY-27, CF-07 |
| AY-79 | Preparar evidencias de una competencia | Beneficiario; Guía | Criterios, demostración y revisión | Modelo de evaluación; CF-07 | PED | Evidencia valorada según criterio, no por mera asistencia | AY-26, AY-27 |
| AY-80 | Organizar lecciones y estaciones en un curso | Autor; Tutorial | Estructura, secuencia, actividades y revisión | TAX; Studio guiado y estaciones | ED | Curso de prueba se estructura sin usar tipo ruta | AY-30, INS-04 |
| AY-81 | Crear guías y plantillas en Studio | Autor; Tutorial | Elegir tipo según propósito, adjuntar activo y versionar | TAX; Studio y activos | ED | Guía/plantilla reproducibles; no nuevo tipo kit | AY-30, CF-09 |
| AY-82 | Definir objetivos y criterios de evaluación | Autor; Guía | Objetivos observables, criterios y actividades | KH-PED-01; curaduría | PED | Revisor contrasta objetivo–actividad–evidencia | CF-07 |
| AY-83 | Documentar fuentes y referencias de un recurso | Autor; Procedimiento | Procedencia, citas, fecha y alcance | Gobernanza editorial y licencia | ED | Fuentes trazables y derechos comprobados | CF-09, INS-06 |
| AY-84 | Configurar licencias y atribución | Autor; Procedimiento | Derechos, permisos y restricciones compatibles | CF-09; esquema licencia | ED | Licencia visible y coincidente con titularidad | AY-15, CF-09 |
| AY-85 | Configurar una oferta y sus condiciones | Autor/operador; Procedimiento | Precio, componentes, vigencia y readiness | Ofertas, SKU, snapshot; roles | COM | Precio no mutable para órdenes previas; rol autorizado | CF-04, AY-31 |
| AY-86 | Solicitar revisión y resolver observaciones | Autor/curador; Procedimiento | Enviar, responder, aprobar según rol | Studio workflow | ED | Revisión separada y auditada | AY-31 |
| AY-87 | Retirar o corregir un recurso publicado | Autor/curador; Procedimiento | Corregir, versionar y preservar obligaciones | Versionado, grants, redirecciones | ED | Retiro no elimina accesos ya adquiridos sin causa | CF-04, CF-09 |
| AY-88 | Gestionar calendario y asignaciones del facilitador | Facilitador; Tutorial | Ediciones, disponibilidad, cambios y roles | Reservas y Studio; agenda | OP | Conflictos y asignación propia verificados | AY-32 |
| AY-89 | Registrar asistencia y gestionar incidencias | Facilitador; Procedimiento | Check-in, ausencia y corrección autorizada | Eventos, check-in y ACL | OP | Asistencia idempotente y auditable | AY-32, CF-07 |
| AY-90 | Gestionar mi habilitación y disponibilidad | Especialista; Procedimiento | Solicitud, competencias, agenda y suspensión | R1-11; habilitaciones y prestador | OP | Habilitación inactiva impide nuevas asignaciones | AY-33, CF-10 |
| AY-91 | Registrar cierre y acuerdos de un encuentro | Especialista; Procedimiento | Resultado, acuerdos, prestación y seguimiento | R1-02/12/13; expediente y ledger | OP | Cierre produce evento durable; sin duplicar consumo | AY-33, CF-08 |
| AY-92 | Consultar liquidación y resolver diferencias | Aliado/prestador; Procedimiento | Partidas, estado, período y reclamación | R1-14; reconciliación económica | COM | Prestación pendiente no liquidada y consulta autorizada | CF-06, CF-10 |
| AY-93 | Vincular una organización o aliado | Organización; Guía | Requisitos, revisión, roles y alcance actual | Modelo vigente de aliado; Conecta en diseño | COMU | Solicitud viable y sin acceso transversal automático | AY-34, INS-09 |
| AY-94 | Reportar un problema técnico o de seguridad | Todos; Procedimiento | Canal adecuado, descripción mínima y datos a evitar | Soporte y CF-11 | SOP | Reporte recibido sin publicar secretos ni datos privados | AY-35, CF-11 |
| AY-95 | Solicitar alternativa de accesibilidad | Todos; Procedimiento | Barreras, formatos alternativos y canal | CF-12, soporte y recursos | SOP | Petición recibida y alternativa razonable documentada | CF-12, AY-35 |

### 3.4. Reserva L2 — 12 candidatos opcionales (AY-96 a AY-107)

P2: revisar demanda, funcionalidades y necesidad de un artículo independiente. Pueden integrarse como secciones de una pieza canónica; no se duplican artículos por SEO ni se habilitan funcionalidades por existir un título.

| ID | Artículo | Audiencia / tipo | Propósito y estructura mínima | Fuente / dependencia | Responsable | Criterio de aceptación | Enlaces |
|---|---|---|---|---|---|---|---|
| AY-96 | Compartir un recurso o enlace público | Todos; Tutorial | Copiar enlace canónico sin compartir activos privados | URLs públicas, ACL y Open Graph | TEC | Enlace válido sin token ni dato privado | CF-02, CF-09 |
| AY-97 | Cambiar idioma o formatos disponibles | Todos; Referencia | Idiomas y formatos realmente ofrecidos; alternativas | Inventario idiomas, accesibilidad y activos | ED | No declara traducción automática o formato no disponible | CF-12 |
| AY-98 | Solicitar cambio o corrección de perfil | Todos; Procedimiento | Datos editables y solicitudes de corrección | Perfil y atención; CF-02 | SOP | Datos correctos y canal alternativo probado | AY-06, AY-46 |
| AY-99 | Aplicar descuentos o promociones disponibles | Comprador; FAQ | Elegibilidad, límites y precio total | Ofertas y promociones habilitadas | COM | Descuento y total reproducibles; si no existe, diferir | CF-04 |
| AY-100 | Comprar para otra persona, si se habilita | Comprador; Referencia | Beneficiario, límites y consentimiento | Reglas de adquisición y subject_key | COM | No promete transferencia o regalo sin contrato probado | CF-04 |
| AY-101 | Actualizar datos de facturación | Comprador; Procedimiento | Datos requeridos y corrección permitida | Operador fiscal y canal verificado | COM | Corrección de prueba con mínima exposición de datos | AY-11 |
| AY-102 | Consultar cambios de versión | Beneficiario; Referencia | Historial, licencia y efecto sobre trabajos anteriores | Versionado y acceso; changelog | ED | Dos versiones distinguibles; derechos previos preservados | AY-14, AY-15 |
| AY-103 | Participar en conversaciones y grupos | Todos; Guía | Interacción respetuosa y límites de funcionalidad | Comunidad, roles y moderación | COMU | Solo describe grupos/funciones activas | CF-10 |
| AY-104 | Encontrar personas con intereses afines | Todos; Guía | Búsqueda voluntaria y contacto autorizado | Directorio; Conecta no asumido | COMU | No publica datos privados ni promete matching futuro | AY-28, INS-09 |
| AY-105 | Solicitar corrección de una constancia | Beneficiario; Procedimiento | Datos mínimos, corrección y canal | Política de reconocimientos y soporte | SOP | Radicado de corrección probado | AY-27, AY-35 |
| AY-106 | Proponer un espacio de práctica o actividad de campo | Aliado; Guía | Propuesta, condiciones, curaduría y seguridad | Operación y canal oficial; no marketplace supuesto | COMU | Canal probado; requisitos técnicos y responsabilidades explícitos | INS-07, CF-10 |
| AY-107 | Consultar estado del servicio y novedades | Todos; Referencia | Incidentes, cambios y alternativas cuando haya fuente oficial | Estado/novedades reales; soporte | TEC | No inventa página de estado; canal alternativo probado | AY-35 |

## 4. Centro de Confianza — matriz de políticas consolidadas

Los doce documentos conservan los CF del benchmark y cubren los 25 conceptos POL. P0 para ámbitos aplicables a capacidades ofrecidas. Las condiciones del piloto no constituyen automáticamente políticas definitivas para ventas públicas. La identidad jurídica, obligaciones, fechas, plazos, tratamientos, responsables, canales y aceptación deben verificarse. La matriz normativa posterior detallará fuentes oficiales vigentes, artículos aplicables, interpretación jurídica, responsables y evidencia; esta matriz no es dictamen legal. Una política se aprueba por responsable competente y se versiona de manera inmutable; se publica el resumen comprensible y el texto íntegro. La aceptación de términos no sustituye autorizaciones de datos, marketing o evidencias.

| ID | Documento público candidato | Cobertura POL | Alcance y estructura | Fuentes / dependencias | Responsable de revisión | Aceptación editorial/operativa | Ayuda relacionada |
|---|---|---|---|---|---|---|---|
| CF-01 | Términos generales y condiciones de uso | POL-01, 25 | Identificar operador y partes; objeto, acceso, obligaciones, límites razonables, contacto, cambios y controversias | Identidad jurídica y roles contractuales; normativa verificada en futura matriz; checkout | JUR | Identidad y contactos reales; sin cláusulas abusivas ni cambios retroactivos; versión aceptable | AY-01, AY-08, CF-04 |
| CF-02 | Política de tratamiento de datos y aviso de privacidad | POL-02, 03, 06 | Finalidades, categorías, bases/autorizaciones, responsables/encargados, derechos, canales, conservación; aviso breve separado cuando corresponda | Inventario de tratamientos, proveedores, SSO, RAG, expedientes, comunidad y transferencias; Ley 1581/Decreto 1074 como referencias a verificar | JUR/TEC | Responsable identificado, canales probados, finalidades diferenciadas y autorizaciones recuperables; retención demostrable | AY-06, AY-26, AY-46 |
| CF-03 | Cookies, almacenamiento y preferencias | POL-04 | Inventariar cookies, localStorage, sesión, analítica, finalidad y duración; preferencias según aplicabilidad | Auditoría real navegador; proveedores y tecnologías; CF-02 | TEC/JUR | Preferencias efectivas; no casillas premarcadas ni lista de cookies inventada | AY-06, AY-18 |
| CF-04 | Condiciones de compra y acceso | POL-07, 09, 11 | Identificar vendedor, precio total, moneda, disponibilidad, pago, factura, acceso, licencia, vigencia, paquetes y derechos previos | Snapshot y condiciones de oferta; Reservas; ADR-009; TAX/F2 cuando habilitado | COM/JUR | Checkout coincide con política y condiciones congeladas; no doble cobro; sin promesas de acceso indefinido | AY-07–15, AY-39 |
| CF-05 | Retracto, devoluciones, reversión y reclamaciones | POL-08 | Distinguir retracto, devolución contractual, reversión y reclamación; requisitos, excepciones legales, radicación, plazos y conciliación | Matriz normativa posterior; CF-04/06; procedimiento real R1-14, pasarela y operador | JUR/COM | Canal accesible aun sin cuenta; devolución autorizada, ejecutada y conciliada; revisión jurídica de plazos y excepciones | AY-12, AY-35 |
| CF-06 | Acompañamientos, cancelación y reprogramación | POL-10, 14 | Alcance de sesión, habilitación, vigencia, disponibilidad, cancelación, no-show, sustitución, reprogramación, confidencialidad y devolución | ADR-009; actas DP-006–11 y R1; condiciones congeladas de cada oferta; validación financiera y jurídica | OP/JUR | No publicar 90 días/24 h como regla universal; casos reales de saldo y fechas, cancelación por prestador y reprogramación probados | AY-19–24, AY-33 |
| CF-07 | Calidad, evaluación y reconocimientos | POL-12, 13 | Procedencia y revisión del contenido, criterios pedagógicos, evaluación, constancia, insignia, competencia y limitaciones | WP §§7–11,15,18; KH-PED-01; régimen de oferta educativa por revisar; F2 cuando habilitada | PED/JUR | Reconocimientos no se presentan como acreditaciones oficiales; criterios y revisión verificables | AY-27, INS-06, AY-41 |
| CF-08 | Evidencias, proyectos y portafolio | POL-15 | Titularidad y finalidad de evidencia, permisos, publicación, revocación, expedientes, proyectos y conservación | ACL, R1-02/07/13, portafolio, consentimiento real; CF-02 | PED/JUR/TEC | Privado por defecto, autorización verificable y retirada; pruebas cruzadas negativas | AY-24–26, CF-02 |
| CF-09 | Autoría, propiedad intelectual y licencias | POL-17, 19 | Autoría, licencias por recurso, atribución, uso, adaptaciones, obras de terceros y procedimiento de reclamación | Inventario de licencias, acuerdos de autoría, revisión jurídica de Ley 23 y Decisión 351 | ED/JUR | Licencia por recurso y derechos de terceros verificados; canal de reclamación probado | AY-14–15, AY-30–31 |
| CF-10 | Comunidad, moderación y prestadores | POL-18, 20, 21 | Convivencia, moderación, denuncias, medidas, revisión, habilitación de autores/especialistas y límites de prestación | Modelo comunidad/roles, R1, condiciones de participación; Conecta no operativo sin evidencia | COMU/OP/JUR | Moderación y escalamiento probados; no autorización automática ni promesa de alianza | AY-28–29, AY-34 |
| CF-11 | Seguridad, IA e interoperabilidad | POL-05, 22, 23 | Seguridad, reporte responsable, IA, límites, proveedores, interoperabilidad y datos por finalidad; prohibición de exponer secretos | Inventario tecnológico, ACL, datos IA/RAG, contratos de integración y procedimiento de vulnerabilidades | TEC/JUR | Sin afirmaciones absolutas de seguridad; IA privada bloqueada según pruebas; canal y revisión disponibles | AY-35, CF-02 |
| CF-12 | Accesibilidad, inclusión y participación | POL-16, 24 (en lo aplicable) | Accesibilidad, barreras, formatos disponibles, contacto y participación abierta dentro de habilitaciones reales | Auditoría accesibilidad/móvil/offline; políticas de participación y ámbitos de Conecta | ED/TEC/JUR | No afirmar conformidad WCAG sin auditoría; canal de alternativas probado; separar futuras reglas Conecta | AY-18, AY-34 |

### 4.1. Cobertura conceptual POL-01–25

| Concepto | Documento canónico | Control requerido |
|---|---|---|
| POL-01 — Términos generales | CF-01 | Identificación, alcance y contratación |
| POL-02 — Tratamiento de datos | CF-02 | Inventario, finalidades y derechos |
| POL-03 — Aviso de privacidad | CF-02 | Aviso visible por contexto; separar si corresponde |
| POL-04 — Cookies/almacenamiento | CF-03 | Inventario de navegador y preferencias |
| POL-05 — Seguridad y vulnerabilidades | CF-11 | Canal y procedimiento de incidentes |
| POL-06 — Retención/eliminación | CF-02 | Plazos y procedimiento comprobable |
| POL-07 — Compras/pagos/facturación | CF-04 | Checkout y conciliación |
| POL-08 — Retracto/devolución/reversión | CF-05 | Procedimiento jurídico y financiero |
| POL-09 — Acceso/vigencia/actualización | CF-04 | Concesiones y snapshot |
| POL-10 — Cancelación/reprogramación | CF-06 | Fecha real, reserva, ledger y política congelada |
| POL-11 — Bonos/paquetes/promociones | CF-04 | Elegibilidad y condiciones por oferta |
| POL-12 — Calidad y gobernanza | CF-07 | Curaduría y revisión |
| POL-13 — Evaluación/reconocimientos | CF-07 | Criterios, alcance, naturaleza educativa |
| POL-14 — Acompañamiento | CF-06 | Prestación, habilitación y derechos |
| POL-15 — Evidencias/proyectos/portafolio | CF-08 | ACL y autorización |
| POL-16 — Accesibilidad/inclusión | CF-12 | Auditoría, alternativas y soporte |
| POL-17 — Propiedad intelectual/licencias | CF-09 | Titularidad y licencia por recurso |
| POL-18 — Conducta comunitaria | CF-10 | Moderación y convivencia |
| POL-19 — Autores/productores | CF-09 | Acuerdos y atribución |
| POL-20 — Especialistas/facilitadores | CF-10 | Habilitación, asignación y deberes |
| POL-21 — Moderación/denuncias/conflictos | CF-10 | Radicado, revisión y medidas |
| POL-22 — IA responsable | CF-11 | Límites y fuentes; datos privados |
| POL-23 — Interoperabilidad | CF-11 | Finalidades, minimización y roles |
| POL-24 — Aliados | CF-12 | Solo alcance actual; Conecta requerirá política propia |
| POL-25 — Transparencia/cambios | CF-01 | Versiones, vigencia y comunicación |

## 5. Portal institucional — matriz de identidad

El White Paper es fuente de identidad, no una autorización de publicación. Usar narrativa aprobada, lenguaje claro y casos demostrables. Mantener separados los seis negocios (Granja, Meliponario, Café, turismo rural, gestión de propiedades e inmobiliaria rural), los recursos transversales (Conocimiento, Reservas y Conecta) y herramientas/marcas colaboradoras. No presentar Conecta, rutas F2, alianzas, cifras de impacto o acreditaciones como operativas sin prueba. Evitar promesas de resultados garantizados.

| ID | Página | Ruta propuesta | Estructura / mensaje | Fuente | Responsable | Criterio de aceptación | Enlaces |
|---|---|---|---|---|---|---|---|
| INS-01 | Qué es Iwagé Conocimiento | `/nosotros/nosotros/` | Presentación y propuesta de valor; cuatro verbos y CTA explorar | WP §§1,4–5,20,22 | DIR/ED | Fundador aprueba definición; navegación y CTA válidos | AY-01, INS-03 |
| INS-02 | Nuestro origen | `/nosotros/origen/` | Origen, motivaciones y evolución; hitos solo con fuente | WP §2,22.3; bitácoras y cronología verificadas | DIR/ED | No fechas, cifras ni historias no comprobadas | INS-07, INS-08 |
| INS-03 | Filosofía y manifiesto | `/nosotros/filosofia/` | Principios, manifiesto, autonomía, responsabilidad, sostenibilidad y colaboración | WP §§5–7,20 | DIR/ED | Aprobación institucional; distingue aspiración y obligación | INS-04, CF-07 |
| INS-04 | Modelo pedagógico | `/nosotros/modelo-pedagogico/` | Ciclo comprender–contextualizar–experimentar–aplicar–evaluar–compartir; no lineal | WP §§7–8,10; KH-PED-01 | PED/ED | Diagrama y explicación coherentes; no inferir competencia por consumo | INS-05, CF-07 |
| INS-05 | Metodología y tipos de recursos | `/nosotros/metodologia/` | Unidades autónomas y composición por objetivos; curso, guía, plantilla, acompañamiento; ruta fase 2 | WP §§9–11 corregidos; TAX, catálogo y F2 | PED/ED | No ruta/kit como tipos autónomos activos; ejemplos reales diferenciados de diseños | AY-02, AY-36, INS-04 |
| INS-06 | Calidad, curaduría y validación | `/nosotros/calidad/` | Curaduría, fuentes, madurez, revisión, límites, evaluación y mejora | WP §§7,15–16,18; gobernanza real | PED/ED | Cada práctica comunicada tiene evidencia; no acreditaciones inventadas | CF-07, CF-09 |
| INS-07 | Laboratorio vivo | `/nosotros/laboratorio-vivo/` | Granja Iwagé como laboratorio vivo; observación, experimentos y transferencia | WP §12; bitácoras y casos autorizados | DIR/PED | Casos contextualizados, sin causalidad ni resultados fabricados | INS-02, INS-08 |
| INS-08 | Ecosistema Iwagé | `/nosotros/ecosistema/` | Seis negocios, Formación, Reservas, Conecta como transversal en diseño; herramientas y colaboradores | WP §13; inventario institucional validado | DIR/ED | Seis negocios correctos; Conecta y fase 2 distinguen desarrollo de operación | INS-07, INS-09 |
| INS-09 | Comunidad, autores y especialistas | `/nosotros/comunidad-y-aliados/` | Roles, productores, autores, facilitadores y especialistas; colaboración y solicitud de participación | WP §§11,13–14; perfiles públicos autorizados | COMU/ED | No publicar perfiles sin permiso, ni atribuir alianzas inexistentes | AY-34, CF-10 |
| INS-10 | Nuestro futuro y contacto institucional | `/nosotros/futuro/` | Fases y visión, avances verificados, próximos objetivos; enlace a contacto oficial | WP §§19,23; roadmap y canales | DIR/ED | Describe fase 2 en desarrollo; sin fecha de lanzamiento prometida; contacto probado | INS-16, AY-35 |
| INS-11 | Arquitectura del conocimiento | `/nosotros/arquitectura-conocimiento/` | Identidades, versiones, relaciones y ofertas vs rutas; ejemplos no comerciales | WP §§8–9 y TAX/F2 | PED/ED | Relaciones y términos canónicos; no confundir composición comercial | INS-05, AY-36 |
| INS-12 | Tipos de conocimiento | `/nosotros/tipos-de-conocimiento/` | Procedencia científica, técnica, experiencial y territorial; límites de evidencia | WP §7 | PED/ED | Ejemplos y fuentes revisados; no equiparar toda evidencia | INS-06 |
| INS-13 | Manifiesto ampliado | `/nosotros/manifiesto/` | Compromisos y razones; extensión de INS-03, no réplica | WP §6.1 y aprobación institucional | DIR/ED | Texto diferenciado; si no aporta contenido único, redirigir a INS-03 | INS-03 |
| INS-14 | Autores y especialistas | `/nosotros/autores-y-especialistas/` | Perfiles, contribuciones, habilitaciones y contacto autorizado | WP §§11,14; perfiles vigentes y consentidos | COMU/ED | No mostrar datos privados ni credenciales no verificadas | INS-09, AY-34 |
| INS-15 | Impacto y aprendizajes | `/nosotros/impacto/` | Teoría de cambio, casos, indicadores y límites; distinguir metas y resultados | WP §18; datos y casos autorizados | DIR/PED | Métricas con período, método, denominador y límites; si no hay evidencia, diferir | INS-06, INS-07 |
| INS-16 | Contacto institucional | `/nosotros/contacto/` | Operador jurídico, canales oficiales, horarios si verificados y reclamaciones | Operador confirmado, CF-01/02/05, soporte | SOP/JUR | Canales accesibles y prueba de recepción; P0 operativo aunque se enlace desde INS-10 | AY-35, CF-05 |

### 5.1. Equivalencia de identificadores del White Paper y benchmark

La sección 21 del WP asignó códigos distintos a ciertas páginas; BM §11.3 agrupó contenidos. Adoptamos IDs del benchmark para L0 y ampliaciones no duplicadas; no se renombra silenciosamente la fuente anterior. INS-13 es ampliación del manifiesto, no otra página equivalente a INS-03. INS-16 es contacto operativo, enlazado desde INS-10; si INS-03 incluye manifiesto completo y no hay material adicional, INS-13 se difiere o redirige. La columna WP es una referencia histórica y no el ID de la nueva matriz.

| ID WP v0.1 | Contenido WP | ID canónico MMC | Tratamiento |
|---|---|---|---|
| INS-01 | Presentación | INS-01 | Igual |
| INS-02 | Origen | INS-02 | Igual |
| INS-03 | Manifiesto | INS-03 / INS-13 | Integrado inicialmente; ampliar solo con contenido distinto |
| INS-04 | Filosofía | INS-03 | Integrado |
| INS-05 | Modelo pedagógico | INS-04 | Reasignación documentada |
| INS-06 | Metodología | INS-05 | Reasignación documentada |
| INS-07 | Laboratorio vivo | INS-07 | Igual |
| INS-08 | Ecosistema | INS-08 | Igual |
| INS-09 | Calidad | INS-06 | Reasignación documentada |
| INS-10 | Futuro | INS-10 | Enlace a contacto |
| INS-11 | Arquitectura conocimiento | INS-11 | Igual; TAX-01 |
| INS-12 | Tipos de conocimiento | INS-12 | Igual |
| INS-13 | Comunidad y aliados | INS-09 | Integrado |
| INS-14 | Autores y especialistas | INS-09 / INS-14 | Vista agrupada y perfiles ampliados |
| INS-15 | Impacto | INS-15 | Solo evidencia disponible |
| INS-16 | Contacto | INS-16 | P0 operativo, no duplicar con INS-10 |

## 6. Glosario — 35 términos

GLO-01–15 se asignan en el orden exacto de BM §11.4 (allí no existían códigos individuales). GLO-16–20 se priorizan por TAX-01 y F2; los demás son ampliación. Cada término tendrá definición corta, explicación, ejemplo, sinónimos controlados, término relacionado y fuente. Responsable base PED/ED; COM/JUR revisan términos contractuales (GLO-03–07, 15, 33–34); TEC/OP comprueban estados y habilitaciones; DIR/COMU revisan Conecta. Los conceptos jurídicos enlazan a la política aplicable y no la reemplazan. Los términos no se publican hasta validar nomenclatura y definición, aunque puedan redactarse de inmediato.

| ID | Término | Definición de trabajo | Fuente / criterio de revisión | Relación | Fase |
|---|---|---|---|---|---|
| GLO-01 | Recurso de conocimiento | Unidad autónoma de identidad, propósito y alcance delimitados | WP §9/TAX; revisar exactitud y alcance | AY-02, INS-05 | L0 |
| GLO-02 | Versión | Revisión identificable de un recurso o documento; no equivale a nueva compra | Esquema/versionado, CF-04; revisar exactitud y alcance | AY-14, AY-15 | L0 |
| GLO-03 | Licencia | Condiciones jurídicas de uso, reproducción y adaptación | CF-09, licencia efectiva; revisar exactitud y alcance | AY-15, CF-09 | L0 |
| GLO-04 | Concesión de acceso | Derecho de acceso según alcance y condiciones aplicables | ADR-009, esquema grant; revisar exactitud y alcance | AY-13, CF-04 | L0 |
| GLO-05 | Oferta comercial | Condiciones concretas de adquisición de recursos o prestaciones | ADR-009, snapshot; revisar exactitud y alcance | AY-07, CF-04 | L0 |
| GLO-06 | Derecho de acompañamiento | Derecho consumible a prestaciones adquiridas según sus condiciones | ADR-009, ledger; revisar exactitud y alcance | AY-20, CF-06 | L0 |
| GLO-07 | Sesión | Encuentro programado de acompañamiento o actividad según contexto; no equivale a competencia | ADR-009, agenda; revisar exactitud y alcance | AY-21, AY-27 | L0 |
| GLO-08 | Especialista habilitado | Persona autorizada para un servicio específico, no mero perfil registrado | ADR-009, habilitación; revisar exactitud y alcance | AY-19, AY-33 | L0 |
| GLO-09 | Conocimiento adquirido | Comprensión y apropiación; no mera adquisición comercial | WP §8; revisar exactitud y alcance | INS-04 | L0 |
| GLO-10 | Conocimiento aplicado | Uso situado de lo aprendido, con observación y reflexión | WP §8; revisar exactitud y alcance | INS-04 | L0 |
| GLO-11 | Proyecto | Contexto de aplicación con propósito, objetivos y acciones | WP §§8–9, esquema proyecto; revisar exactitud y alcance | AY-25 | L0 |
| GLO-12 | Hito | Resultado o condición verificable de avance del proyecto | WP §8 y esquema hito; revisar exactitud y alcance | AY-25, AY-41 | L0 |
| GLO-13 | Evidencia | Registro pertinente de actividad o resultado, con contexto y permisos | WP §§8,15; CF-08; revisar exactitud y alcance | AY-26 | L0 |
| GLO-14 | Insignia | Reconocimiento digital asociado a criterios definidos; no acreditación oficial automática | CF-07 y modelo de insignias; revisar exactitud y alcance | AY-27 | L0 |
| GLO-15 | Constancia | Documento de participación o asistencia según naturaleza y requisitos; no título oficial por defecto | CF-07 y revisión educativa; revisar exactitud y alcance | AY-27 | L0 |
| GLO-16 | Ruta de conocimiento aplicado | Composición de recursos y actividades alrededor de un objetivo o proyecto; no tipo autónomo | TAX, WP §9, F2; revisar exactitud y alcance | AY-36–41, INS-05 | TAX/F2 |
| GLO-17 | Curso | Recurso formativo autónomo estructurado en lecciones y actividades | TAX y esquema de recurso; revisar exactitud y alcance | AY-02, AY-16 | TAX/F2 |
| GLO-18 | Guía | Recurso explicativo o procedimental que orienta comprensión o ejecución | TAX y catálogo; revisar exactitud y alcance | AY-02, INS-05 | TAX/F2 |
| GLO-19 | Plantilla | Recurso instrumental reutilizable para estructurar una tarea o información | TAX y catálogo; revisar exactitud y alcance | AY-02, INS-05 | TAX/F2 |
| GLO-20 | Objetivo | Resultado buscado, explícito y verificable dentro de un contexto | WP §8, F2; revisar exactitud y alcance | AY-37, AY-41 | TAX/F2 |
| GLO-21 | Formato | Estructura para registrar información de manera consistente | Taxonomía efectiva; revisar exactitud y alcance | AY-02 | L1 |
| GLO-22 | Protocolo | Procedimiento definido con condiciones, criterios y límites | Taxonomía efectiva; revisar exactitud y alcance | AY-02 | L1 |
| GLO-23 | Curaduría | Selección y revisión responsable de conocimiento, fuentes y pertinencia | WP §15; revisar exactitud y alcance | INS-06 | L1 |
| GLO-24 | Competencia | Capacidad demostrada según criterios y alcance definidos | WP §§8,15, CF-07; revisar exactitud y alcance | AY-27 | L1 |
| GLO-25 | Misión Viva | Experiencia orientada a retos contextualizados en el modelo pedagógico | KH-PED-01 y WP §10; revisar exactitud y alcance | INS-04 | L1 |
| GLO-26 | Laboratorio vivo | Entorno de experimentación y colaboración real; no certificación por sí mismo | WP §12; revisar exactitud y alcance | INS-07 | L1 |
| GLO-27 | Acompañamiento especializado | Prestación humana que apoya comprensión, contextualización o aplicación | ADR-009, WP §11; revisar exactitud y alcance | AY-19 | L1 |
| GLO-28 | Mentoría | Orientación contextual basada en experiencia dentro de alcance definido | ADR-009; revisar exactitud y alcance | AY-19 | L1 |
| GLO-29 | Asesoría técnica | Orientación especializada dentro de competencias y límites aplicables | ADR-009; revisar exactitud y alcance | AY-19 | L1 |
| GLO-30 | Prestador | Actor operativo responsable de una prestación autorizada | ADR-009 y Reservas; revisar exactitud y alcance | AY-33 | L1 |
| GLO-31 | Aliado | Actor con relación contextual de colaboración o comercialización; no autorización universal | WP §13, modelo vigente; revisar exactitud y alcance | AY-34 | L1 |
| GLO-32 | Portafolio | Selección autorizada de evidencias y experiencias de aplicación | CF-08 y portal; revisar exactitud y alcance | AY-26 | L1 |
| GLO-33 | Retracto | Derecho del consumidor cuando se cumplen los presupuestos legales aplicables | CF-05 y matriz normativa; revisar exactitud y alcance | AY-12 | L1 |
| GLO-34 | Reversión del pago | Mecanismo legal específico, distinto de una devolución contractual | CF-05 y matriz normativa; revisar exactitud y alcance | AY-12 | L1 |
| GLO-35 | Iwagé Conecta | Recurso transversal de articulación de actores, capacidades y oportunidades; en diseño | WP §13; modelo Red de Valor; revisar exactitud y alcance | INS-08, INS-09 | L1 |

### 6.1. Alias y términos retirados

| Alias histórico | Tratamiento |
|---|---|
| Kit (tipo) | Alias de búsqueda histórico; orientar a plantilla o guía según registro. No declarar que todo kit equivale a plantilla. |
| Ruta (tipo de recurso legacy) | Redirigir conceptualmente al curso correspondiente tras verificar mapeo. «Ruta de conocimiento aplicado» se mantiene como concepto de composición distinto. |
| Certificado | Verificar denominación real y naturaleza jurídica. No sustituir automáticamente constancia o insignia ni prometer acreditación oficial. |
| Compra / adquisición / acceso | No son sinónimos de comprensión ni competencia. |

## 7. Plantillas canónicas de producción

### 7.1. Registro maestro (modelo lógico, no esquema físico aprobado)

```yaml
id: AY-21
familia: ayuda
titulo: Agendar y seleccionar especialista
slug_propuesto: agendar-acompanamiento
audiencias: [beneficiario]
intencion: realizar_una_tarea
tipo_documental: tutorial
lote: L0
prioridad: P0
estado: inventariado
responsable_rol: OP
revisores_roles: [TEC, ED]
fuentes:
  - referencia: ADR-009 v0.2.0
  - referencia: KH-11.10-R1
  - referencia: null # SHA efectivo y ruta funcional pendientes
politicas_relacionadas: [CF-06]
contenidos_relacionados: [AY-20, AY-22]
dependencias: [agenda_autorizada, ledger_consistente, R1_revalidado]
visibilidad: publico_sin_datos_privados
seo:
  meta_title: null
  meta_description: null
  canonical_url: null
  indexable: false # hasta aprobar publicación
version_contenido: 0.1.0
version_funcional_verificada: null
fecha_revision: null
fecha_proxima_revision: null
evidencia_aceptacion: []
```

No confundir las categorías editoriales (tutorial, política, página institucional, glosario) con los tipos comerciales/pedagógicos de recursos (curso, guía, plantilla, etc.). En Strapi se propone reutilizar componentes editoriales y distinguir política/versiones/aceptaciones privadas; la matriz define capacidades, no obliga a crear una colección por fila.

### 7.2. Estructura por tipo

| Tipo | Secciones obligatorias | Evidencia mínima |
|---|---|---|
| Tutorial | Resultado, requisitos, pasos numerados, resultado esperado, errores, soporte | Ejecución real por rol, versión y captura anonimizada si aporta valor |
| Procedimiento | Quién, cuándo, requisitos, pasos, estados, plazos verificados, responsable, escalamiento | Recorrido y política aplicable probados |
| Solución de problemas | Síntoma, comprobaciones seguras, qué no hacer, recuperación y canal | Caso negativo reproducible, salida segura |
| FAQ/referencia | Respuesta directa, condiciones, ejemplo, excepciones, enlaces | Fuente canónica vigente |
| Guía/explicación | Propósito, conceptos, ejemplo, límites, siguiente acción | Revisión técnica/pedagógica |
| Política | Operador, ámbito, definiciones, derechos/obligaciones, procedimiento, vigencia, versión, historial y contacto | Aprobación responsable, mapa política–regla–control–evidencia y revisión jurídica cuando corresponda |
| Página institucional | Mensaje, contexto, evidencia, narrativa, CTA pertinente, metadatos | Aprobación institucional y factual |
| Glosario | Definición, alcance, ejemplo, alias y relaciones | Validación semántica y fuente |

## 8. Flujo editorial y control de calidad

```mermaid
flowchart TD
  I[Inventariado] --> S[Fuentes y alcance verificados]
  S --> B[Borrador]
  B --> R[Revisión técnica o pedagógica]
  R --> J{¿Contenido legal o contractual?}
  J -- Sí --> L[Revisión jurídica y operativa]
  J -- No --> A[Aprobación editorial]
  L --> A
  A --> G{¿Dependencia funcional satisfecha?}
  G -- No --> D[Conservar borrador o publicar solo concepto validado]
  G -- Sí --> P[Publicado con versión y vigencia]
  P --> M[Feedback y monitorización]
  M --> B
  R -- Correcciones --> B
  L -- Correcciones --> B
```

Asignar autor, revisor y aprobador; evitar autoaprobación de políticas y contenidos críticos. Registrar cambio, motivo, fecha, versión, hash o referencia de revisión, pruebas y aprobador. Un cambio en UI, esquema, condiciones comerciales, política o nomenclatura activa revisión de artículos afectados. Para corregir erratas no modificar condiciones históricas; preservar versiones de políticas y condiciones adquiridas. Archivar o redirigir piezas obsoletas sin borrar obligaciones. Las aceptaciones y expedientes son privados y quedan fuera del índice público. El asistente IA futuro debe limitarse a artículos y políticas vigentes aprobados, citar fuentes, abstenerse y escalar; no resolver por su cuenta derechos de consumidores ni consultar expedientes privados.

### 8.1. Reglas de SEO y navegación

- URL única por pieza, slug descriptivo, title/meta description individual, canonical coherente, breadcrumbs, Open Graph, sitemap solo de páginas públicas indexables, redirecciones de cambios de ruta y pruebas de enlaces. Mantener nomenclatura curso/guía/plantilla y ruta aplicada en búsqueda y títulos; no crear páginas duplicadas por alias legacy.
- Ayuda contextual: mapeo pantalla–tarea–rol–ID AY, snippets reutilizables; artículos públicos no incluyen tokens, datos personales o detalles de seguridad. Studio, checkout, expedientes y derechos privados deben estar protegidos por autorización real, no solo noindex.
- Datos estructurados solo si corresponden al contenido real; FAQ útil sin prometer rich results. Páginas con funciones F2 futuras no incluyen CTA falsos ni metadatos que induzcan a creer que ya están disponibles.
- Revisión móvil/teclado, foco, contraste, estructura semántica, texto alternativo, conectividad limitada, alternativas; WCAG 2.2 AA como objetivo técnico propuesto, no conformidad certificada.

## 9. Trazabilidad a KH-13 y pruebas

| Requisito BM | Unidad o control | KH-13 | Evidencia de cierre |
|---|---|---|---|
| REQ-01 | Inventario, TAX-01, IDs y roles | 13.0 | SHA efectivo, mapeo enums/rutas, roles y políticas existentes |
| REQ-02 | Tipos documentales y glosario | 13.1 | Validación de modelos y relaciones; no duplicar recursos pedagógicos |
| REQ-03 | AY por intención, rol y búsqueda | 13.2 | Consultas reales, cero resultados y escalamiento |
| REQ-04 | AY-07–10,13–24,30–33 y contextos | 13.3 | Enlaces desde pantallas vigentes y pruebas por rol |
| REQ-05 | CF-01–12, historial | 13.4 | Versión vigente y previa recuperable |
| REQ-06 | POL→CF→regla→evidencia | 13.4 | Matriz normativa y mecanismos verificados |
| REQ-07 | CF-02/03/08, consentimientos | 13.5 | Autorizaciones diferenciadas y revocaciones comprobadas |
| REQ-08 | INS-01–16 y WP | 13.6 | Identidad aprobada, estado real/futuro explícito |
| REQ-09 | Estados y roles de sección 8 | 13.7 | Aprobaciones, historial y permisos probados |
| REQ-10 | SEO y navegación | 13.8 | Canonicals, sitemap, rutas, privacidad |
| REQ-11 | CF-12, AY-18 y alternativas | 13.8 | Pruebas de accesibilidad, offline y móvil |
| REQ-12 | AY-35, CF-05 y contacto | 13.9 | Radicado, seguimiento y respuesta humana |
| REQ-13 | Feedback, métricas, backlog | 13.9 | Consultas sin resultado, utilidad, incidencias y corrección |
| REQ-14 | L0 y TAX/F2 condicionado | 13.10 | Piezas aprobadas y trazadas a versión real |
| REQ-15 | Gate editorial e integral | 13.11 | Acta y evidencias funcionales/jurídicas/editoriales |
| REQ-16 | Ayuda IA fundamentada | 13.12 P1 | Citas a fuentes aprobadas, abstención, privacidad y escalamiento |

### 9.1. Pruebas de tareas y cobertura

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

Los T-01–12 derivan del BM y se adaptan a la decisión TAX-01. Los cuatro últimos son pruebas propuestas nuevas. Ninguna fue ejecutada en esta elaboración. Registrar caso, usuario de prueba, entorno, SHA, precondición, resultado, captura sanitizada, incidencia y responsable.

## 10. Plan de lotes de redacción y publicación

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

Los lotes son una propuesta de producción paralela; las piezas no mencionadas explícitamente por ID se mantienen en su familia y fase (p. ej., el resto del glosario L0). No se fijan fechas o cargas de trabajo sin responsables y capacidad. Priorizar trámites legales, ayuda de acceso/pago y contacto incluso si otras páginas institucionales se difieren.

### 10.1. Gate editorial de publicación

- [ ] Identidad jurídica del operador, contactos, soporte y responsable de tratamiento verificados.
- [ ] WP y equivalencias de IDs aprobados; nomenclatura TAX-01 confirmada con código y catálogo.
- [ ] Cada unidad L0 aplicable tiene fuente, responsable, versión, revisión y prueba de aceptación; diferidos justificados y no publicitados.
- [ ] Políticas y avisos aprobados por responsables competentes; versiones y mecanismos de cumplimiento recuperables.
- [ ] KH-11 R1 revalidado antes de abrir ventas de acompañamiento; pruebas del flujo completo y financieras.
- [ ] F2 no bloquea el lanzamiento de capacidades previas si se mantiene claramente en desarrollo; ninguna ruta/curso/plantilla/guía se comunica con capacidad inexistente.
- [ ] Ayuda contextual, búsqueda, enlaces, soporte y reclamaciones probados; contacto visible sin sesión cuando corresponde.
- [ ] SEO, privacidad, accesibilidad, móvil y separación de datos públicos/privados validados.
- [ ] Responsable y frecuencia de revisión establecidos; cambios funcionales activan actualización documental.
- [ ] Acta de liberación separada de la aprobación de esta matriz; no desplegar por inferencia.

### 10.2. Métricas de operación editorial

| Indicador | Definición | Responsable |
|---|---|---|
| Cobertura P0 | Piezas aplicables aprobadas / piezas P0 aplicables | ED |
| Cobertura por recorrido | Tareas críticas documentadas y probadas / tareas habilitadas | TEC/OP |
| Búsquedas sin resultado | Consultas sin resultado / consultas (anonimizadas) | SOP/ED |
| Utilidad | Votos positivos / votos válidos; no equiparar a resolución | ED |
| Escalamiento | Casos de soporte con categoría y seguimiento; motivos recurrentes | SOP |
| Vigencia | Piezas revisadas en plazo / piezas activas | ED/JUR |
| Concordancia | Incidencias por divergencia entre UI, ayuda, política y operación | TEC/COM |
| Privacidad | Hallazgos de acceso indebido o publicación sin autorización | JUR/TEC |
| SEO | Páginas públicas válidas indexadas, impresiones, clics y consultas | ED/TEC |

## 11. Riesgos y decisiones pendientes

| Riesgo | Control |
|---|---|
| Inventario demasiado grande | L0 limitado, L1 incremental, L2 condicionado; cobertura antes que cantidad |
| Duplicación de IDs INS | Tabla de equivalencias; un canonical por intención, redirecciones cuando proceda |
| Cambio ruta/kit rompe historia | Mapeo semántico y técnico, verificación de referencias legacy, no migrar derechos desde una decisión editorial |
| F2 anunciada antes de operar | Etiqueta de estado, pruebas de recorrido y gate propio; concepto separado de tutorial |
| Ayuda desactualizada tras R1 | Revisión por SHA y prueba real en staging; no capturas ficticias |
| Políticas no ejecutables | Matriz normativa, responsables y mecanismo real; no promesas sin evidencia |
| Datos privados en ayuda, capturas o IA | Sanitización, ACL, fuentes públicas aprobadas, revisión de privacidad |
| Historia, métricas o aliados no verificados | Validación del fundador y fuentes trazables; diferir afirmaciones no sustentadas |
| Colisión histórica de KH-12 | Resuelta documentalmente mediante KH-13; preservar el programa de rutas ADR-010/KH-12 |

Pendientes principales: asignar responsables nominales; revisar taxonomía contra esquema efectivo y migración legacy; reconciliar alcance de fase 2 (rutas por objetivos/proyectos); confirmar operador, proveedores y naturaleza educativa; ejecutar matriz normativa y aprobar políticas; revalidar R1; aprobar White Paper y fuentes históricas; confirmar URLs, CMS y workflow en ADR-011. Los números propuestos del plan no sustituyen aprobación de roadmap. No se modifica ningún repositorio mediante este documento.

## 12. Fuentes y control de versiones

1. WP-IC-001 v0.1.0 — White Paper de Identidad de Iwagé Conocimiento, 2026-12-06, especialmente §§8–9, 13, 15, 19–24.
2. BM-IC-001 v0.1.0 — Benchmark de centros de ayuda, confianza e identidad, 2026-12-06, §§8, 11–12, 14.1 y 18. Las 46 fuentes públicas y sus limitaciones se conservan allí; no se afirma haberlas consultado nuevamente en esta matriz.
3. ADR-009 v0.2.0, KH-11 y auditoría KH-11.10-R1; documentos de KH-PED-01. Contrastar versiones efectivas antes de uso operativo.
4. Decisión explícita TAX-01 del responsable, 2026-12-06: cambio tipo ruta a curso; kit a plantilla o guía; fase 2 de rutas asociadas a objetivos o proyectos.
5. [Formación](https://github.com/Camilosal/app_formacion) y [Portal-Reservas](https://github.com/Camilosal/Portal-Reservas): fuentes de reconciliación técnica pendiente. Referencias normativas iniciales de BM §13 y WP §23 deben contrastarse en el siguiente entregable, no constituyen asesoría legal ni validación de cumplimiento.

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1.0 | 2026-12-06 | Matriz inicial reconciliada: 72 unidades L0, objetivo 158, 12 candidatos adicionales; TAX-01, bloque F2, correspondencias INS, cobertura POL y trazabilidad KH-13. |

**Siguiente entregable:** Matriz de cumplimiento normativo, vinculando CF/POL con obligaciones, controles, responsables y pruebas. Después, ADR-011 y KH-13.0 deberán reconciliar la matriz con código y operación reales.
