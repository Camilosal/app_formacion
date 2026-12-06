# MCN-IC-001 — Matriz de Cumplimiento Normativo de Iwagé Conocimiento

**KH-13 · Cuarto entregable · v0.1.0 · 6 de diciembre de 2026**


> **Nota de centralización documental (2026-12-06):** copia de la versión de origen 0.1.0, con ajuste de referencias editoriales y ubicación para KH-13. ADR-010/KH-12 conservan su significado de rutas aplicadas; ADR-011/KH-13 corresponden a la capa editorial. Esta edición de organización no aprueba decisiones técnicas, políticas ni gates. Véase [CHANGELOG.md](CHANGELOG.md).

## 0. Control documental

| Campo | Valor |
|---|---|
| Estado | Propuesto; pendiente de revisión jurídica, contable, pedagógica y técnica |
| Alcance | Portal de Formación, operaciones comerciales relacionadas en Reservas, autores, especialistas, usuarios y comunidad; Fase 2 condicionada |
| Jurisdicción inicial | Colombia; Ibagué/Tolima cuando resulte aplicable |
| Documentos rectores | WP-IC-001, BM-IC-001, MMC-IC-001 v0.1.0; ADR-009 v0.2.0; KH-11.10-R1; TAX-01 |
| Ubicación propuesta | `docs/kh-13/04-matriz-cumplimiento-normativo.md` |
| Destinatarios | Dirección, jurídico, contabilidad, operación, desarrollo, curaduría, soporte y responsable de datos |
| Próximo documento | ADR-011 — Arquitectura editorial, orientación, confianza y transparencia |

**Advertencia:** instrumento de identificación y planificación, no dictamen jurídico ni certificación. No se conoce todavía el NIT, régimen tributario, identidad jurídica del operador, domicilio contractual, contratos con prestadores, tratamientos reales, países de alojamiento, configuración efectiva de pasarela o condición educativa del oferente. No se ejecutaron pruebas ni se inspeccionó el servidor en esta entrega. Ninguna obligación se marca cumplida. Antes de activar ventas o publicar políticas, un abogado colombiano y el contador deben confirmar el texto vigente, la aplicabilidad, los casos específicos y las evidencias. Las referencias se consultaron el 6 de diciembre de 2026; algunos accesos al texto completo devolvieron error, por lo que se emplearon extractos indexados y compilaciones institucionales alternativas. No constituye inventario exhaustivo de todas las normas sectoriales ni de cambios posteriores.

## 1. Propósito y método

La matriz traduce normas a capacidades efectivas: fundamento → obligación → política pública → regla de negocio → control → prueba → responsable. La política no sustituye el control ni el control sustituye la aprobación jurídica. Se aplica el principio de que las condiciones comerciales particulares pueden mejorar el mínimo legal, pero no disminuirlo.

```mermaid
flowchart LR
 N[Norma o compromiso] --> P[Política CF]
 P --> R[Regla de negocio versionada]
 R --> C[Control técnico y procedimiento]
 C --> E[Evidencia de ejecución]
 E --> G[Gate de lanzamiento]
 E --> M[Mejora y revisión]
 M --> P
```

### 1.1. Clasificación

- **L:** obligación legal cuyo supuesto se prevé presente en el portal; confirmar con operador real.
- **C:** obligación legal condicionada a actividad, tipo de contrato, sujeto, dato, modalidad o territorio. Requiere decisión de aplicabilidad antes de activar el supuesto; no equivale a opcional si aplica.
- **V:** compromiso voluntario o estándar técnico adoptable; si se promete públicamente, debe cumplirse. No se presenta como exigencia legal universal.
- **P0:** bloquea la operación o publicación afectada; **P1:** mejora prioritaria o alcance diferido no esencial, sin relajar obligaciones legales.
- Estado inicial de todas las filas: `PV` (pendiente de verificación). Estados posteriores: `AP` aplicable confirmado; `NA` no aplicable con fundamento y aprobación; `DIS` diseñado; `IMP` implementado; `VER` evidencia aprobada; `BLQ` bloqueado. Se permite `VER` solo con resultado y evidencia fechada. Un control puede tener múltiples estados por entorno y oferta.
- Roles propuestos: DIR dirección; JUR abogado; COM operación comercial; FIN contabilidad/tesorería; DAT responsable interno de privacidad (no presupone obligación de designar DPO formal); TEC ingeniería/seguridad; PED curaduría pedagógica; ED editorial; SOP atención; COMU comunidad. La responsabilidad legal corresponde al sujeto jurídico, no al rol técnico.

### 1.2. Fuentes y límite de verificación

Las claves N01–N22 enlazan a fuentes institucionales al final. Las referencias a artículos identifican el fundamento, no reproducen textos normativos íntegros. Los controles y las pruebas son propuestas de ingeniería, no tecnologías exigidas literalmente por la ley. Las filas C requieren una ficha de decisión con hechos, fuente, análisis, alcance, responsable, fecha y aprobación. Los estándares WCAG no se presentan como certificación obligatoria de un portal privado.

## 2. Perímetro jurídico y de negocio

| Contexto | Pregunta que debe resolverse | Decisión pendiente |
|---|---|---|
| Operador del portal | ¿Persona natural comerciante, sociedad u otra figura? | Nombre legal, documento/NIT, registro, dirección, canales, representante |
| Oferta propia | ¿Quién contrata con el consumidor y responde por lo vendido? | Proveedor/vendedor por SKU, obligaciones y factura |
| Oferta de un aliado | ¿Intermediación, portal de contacto, agencia, mandato o venta por cuenta propia? | Contrato por modelo; identificación de oferentes; responsabilidad no se elimina por etiqueta tecnológica |
| Reservas | ¿Operador común o sujeto independiente? | Quién recibe fondos, emite factura, presta, devuelve y liquida; contratos y conciliación |
| Formación | ¿Venta/licencia de recursos, educación informal, servicio de acompañamiento u oferta regulada? | Clasificación por oferta y ruta, intensidad y publicidad |
| Datos personales | ¿Quién decide finalidades y quién actúa por cuenta de quién? | Responsable/encargado por flujo; autorización o excepción; acuerdos |
| Proveedores | ¿Dónde tratan datos nube, correo, videollamada, analítica, IA y pasarela? | Inventario efectivo; condiciones, subencargados, países, transferencias/transmisiones |
| Ibagué | ¿Dónde se realiza actividad gravada y cuál es el régimen local? | RUT, matrícula cuando aplique, ICA, obligaciones territoriales y calendarios |
| Fase 2 | ¿Ruta como composición pedagógica, paquete comercial o programa educativo? | Clasificación jurídica y comercial específica, no inferida del enum |
| Conecta | ¿Directorio, intermediación, marketplace o coordinación colectiva? | Fuera del alcance de lanzamiento hasta aprobación separada; no compartir datos por pertenecer al ecosistema |

### 2.1. Matriz de clasificación por oferta

| Oferta | Caracterización provisional | Decisión antes de comercializar |
|---|---|---|
| Guía/plantilla/protocolo/formato | Acceso o licencia de contenido; analizar naturaleza de contrato digital | Titularidad, uso permitido, plazo de acceso, precio, retracto aplicable y entrega |
| Curso autónomo (antes tipo ruta) | Servicio educativo o acceso a material según hechos | Intensidad real, modalidad, naturaleza informal u otra, asistencia, publicidad |
| Taller presencial/virtual | Servicio educativo/práctico; puede implicar obligaciones de seguridad | Lugar, horario, riesgos, responsables, permisos si corresponden, cancelaciones |
| Acompañamiento especializado | Prestación de servicios; revisar profesión y alcance | Especialista habilitado, límites, precio, vigencia, inicio acordado, privacidad y restitución |
| Ruta asociada a objetivo/proyecto | Composición de recursos/actividades; no es por sí sola una categoría jurídica | Evaluar duración total y estructura real; no fraccionar para eludir régimen educativo; condiciones por componente |
| Oferta compuesta | Contrato con varios componentes, digitales y de prestación | Asignación de precio, condiciones y derechos por componente; revisión del contrato completo |
| Comunidad/portafolio gratuito | Servicio digital con tratamiento de datos y contenidos de terceros | Visibilidad voluntaria, autorización, moderación, licencia y reclamaciones |
| Asesoría regulada/implementación | Depende de actividad profesional y sector | Verificar licencias, matrícula o permisos específicos; no habilitar si falta evidencia |

**TAX-01:** curso es una unidad autónoma, guía/plantilla sustituyen kit según propósito, ruta es composición por objetivo/proyecto. Migrar textos y enlaces no transforma contratos históricos ni autoriza nuevas ofertas. No inferir que las rutas ya están productivas.

## 3. Matriz de obligaciones, controles y evidencias

Las siguientes tablas constituyen el inventario operativo. Cada ID MCN es permanente; su estado inicial es PV, sin aprobación. El campo CF conserva las referencias de MMC-IC-001. Las evidencias indicadas son **requeridas**, no obtenidas.

### 3.1. Identidad, contratación y transparencia comercial

| ID | Fuente | Clase/prioridad | Política | Obligación o compromiso | Control propuesto | Evidencia requerida | Responsable |
|---|---|---|---|---|---|---|---|
| MCN-COM-01 | N01 art. 50(a), N03 | L/P0 | CF-01,04 | Identificar de forma permanente al proveedor con datos exigibles y canales reales. | Registro de operador aprobado; identificación en footer, oferta y checkout; vendedor por SKU. | Certificado/RUT cuando proceda, captura pública y prueba de canales. | DIR/JUR/COM |
| MCN-COM-02 | N01 arts. 23,50(b,c); N02 art. 4 | L/P0 | CF-04 | Información suficiente, clara y verificable sobre características, alcance, condiciones y entrega/prestación. | Ficha versionada por tipo de recurso; duración, modalidad, licencia, requisitos y plazo visibles antes de pagar. | Pruebas ficha/checkout contra snapshot; revisión editorial. | COM/PED |
| MCN-COM-03 | N01 arts. 26,50; N02 | L/P0 | CF-04 | Comunicar precio total en moneda aplicable, impuestos y cargos; no ocultar adicionales. | Cálculo backend de total y desglose; COP y cargos explícitos; impedir extras no elegidos. | Comparación UI, orden, pasarela y factura; pruebas de redondeo. | COM/FIN/TEC |
| MCN-COM-04 | N01 arts. 29–33 | L/P0 | CF-04,07 | Publicidad veraz; promociones y condiciones obligan según su alcance. | Revisión de promesas, disponibilidad, vigencia, resultados y acreditaciones; historial de ofertas. | Muestra de anuncios, ficha vigente, evidencia de afirmaciones. | ED/COM/JUR |
| MCN-COM-05 | N01 arts. 37,42–44,50 | L/P0 | CF-01,04 | Condiciones accesibles antes y después de contratar, comprensibles; evitar cláusulas abusivas. | Términos descargables/versionados; revisión jurídica; no renuncia a garantías/retracto ni cambios unilaterales retroactivos. | Dictamen de cláusulas y prueba de descarga de versión adquirida. | JUR/COM |
| MCN-COM-06 | N01 art. 50(d,e); N05 arts. 6–12 | L/P0 | CF-01,04 | Resumen de pedido corregible y voluntad expresa de contratar, con soporte durable. | Revisión y corrección de carrito, aceptación explícita no premarcada; snapshot con hash, actor, fecha y orden; acuse a más tardar al día calendario siguiente conforme art. 50(d). | Prueba de abandono, edición, aceptación, email/acuse, reconstrucción histórica. | TEC/COM |
| MCN-COM-07 | N01 art. 50(e,f); N05 | L/P0 | CF-04,11 | Conservar evidencia íntegra y auténtica del contrato, pago y entrega; seguridad de transacción. | Outbox/inbox durable, acceso restringido, restauración, comprobante de activación/prestación; conservación según documentos de comercio. | E2E, restauración y reconstrucción de una orden; conciliación de hashes. | TEC/FIN |
| MCN-COM-08 | N01 art. 50(h), N02 art. 4 | L/P0 | CF-04,05 | Cumplir plazo de entrega aceptado y tratar incumplimiento/no disponibilidad conforme ley. | Bloquear venta sin capacidad; fecha de prestación/entrega; alerta y vía de terminación/reembolso cuando corresponda. | Pruebas de recurso no activado, oferta agotada, prestación incumplida; casos cerrados. | COM/SOP/FIN |
| MCN-COM-09 | N01 art. 50 parágrafo | L/P0 | CF-01,05 | Enlace visible a autoridad colombiana de protección al consumidor en el medio de comercio electrónico. | Footer/Confianza con enlace oficial SIC, sin sugerir aval estatal. | Comprobación de enlace en móvil y escritorio. | ED/JUR |
| MCN-COM-10 | N01 art. 53 | C/P0 | CF-01,10 | Si actúa como portal de contacto, exigir identificación de oferentes y facilitar información en los términos legales. | Registro privado de oferente (nombre, identificación, dirección de notificación, teléfonos); canal de solicitud, minimización de exposición. | Contrato/decisión de aplicabilidad y prueba de acceso autorizado. | DIR/JUR/TEC |
| MCN-COM-11 | N01 arts. 5,7–11,23 | L/P0 | CF-04,05,07 | Responder por garantía legal según naturaleza del producto/servicio; no sustituir con cláusula de exención. | Procedimiento de fallas de acceso, calidad y prestación; tratamiento de garantía legal distinto de satisfacción comercial. | Simulación de recurso defectuoso y servicio no conforme; respuesta y remedio. | COM/JUR/SOP |
| MCN-COM-12 | N01 arts. 23,50; N05 | L/P0 | CF-04,06 | Ofertas compuestas comprensibles y trazables; no cobrar dos veces derechos reconocidos. | Separar SKU, componente, recurso y servicio; snapshot y autorización de compra adicional; validar importes. | E2E KH-11, prueba de paquete y derecho previo; fase 2 bloqueada hasta validación. | COM/TEC |

### 3.2. Retracto, devoluciones, reversión y atención

| ID | Fuente | Clase/prioridad | Política | Obligación o compromiso | Control propuesto | Evidencia requerida | Responsable |
|---|---|---|---|---|---|---|---|
| MCN-REC-01 | N01 art. 47, N02 art. 3, N04 | C/P0 | CF-05 | Reconocer retracto cuando proceda; plazo general de ejercicio de cinco días hábiles desde entrega de bien o celebración de contrato de servicios. | Clasificar por oferta y contrato, registrar fecha pertinente y solicitud; permitir presentación sin cuenta obligatoria; no denegar automáticamente productos digitales. | Casos de bien, servicio y paquete; revisión jurídica de aplicabilidad. | JUR/SOP |
| MCN-REC-02 | N01 art. 47 excepciones | C/P0 | CF-05,06 | Evaluar excepción de servicios iniciados con acuerdo del consumidor y demás excepciones legales concretas. | Conservar acuerdo real y evidencia de inicio; no equiparar mero pago, aceptación genérica o descarga a renuncia universal. | Caso no iniciado, iniciado con acuerdo y sin acuerdo; decisión motivada. | JUR/COM/TEC |
| MCN-REC-03 | N02 art. 3; N04 | C/P0 | CF-05 | Cuando proceda retracto y se cumplan condiciones legales, devolver sin descuentos indebidos dentro del máximo de 15 días calendario. | Reloj desde ejercicio y cumplimiento de requisitos aplicables; devolución al instrumento o medio acordado; alertas, registro de ejecución y conciliación. | Caso calendario con festivos, comprobante bancario/pasarela y cierre contable; no solo aprobación interna. | FIN/SOP/JUR |
| MCN-REC-04 | N01 art. 50(h), N02 art. 4 | C/P0 | CF-05 | En supuestos de retraso/no disponibilidad previstos por ley, permitir terminación y devolución íntegra sin descuentos dentro del término legal. | Flujo separado de retracto; monitor de plazo pactado y regla supletoria; escalamiento y devolución efectiva máximo legal de 15 días calendario para supuesto aplicable. | Prueba de incumplimiento/agotamiento y reembolso comprobado; JUR valida punto de inicio. | COM/FIN/JUR |
| MCN-REC-05 | N01 art. 51; N06 | C/P0 | CF-05 | Facilitar reversión de pago electrónico por causales legales (fraude, no solicitado, no recibido, defecto o no correspondencia). | Informar queja a proveedor y aviso a emisor dentro de cinco días hábiles conforme causal; devolver bien si procede; coordinar actores y plazos del decreto. | Casos de reversión, evidencia de radicado y coordinación con emisor/pasarela; no confundir con void. | FIN/SOP/JUR |
| MCN-REC-06 | N02 art. 4(g); N01 art. 50(g) | L/P0 | CF-05,01 | Canal accesible de orientación y PQR en el mismo medio; número de radicado, fecha/hora y seguimiento. | Formulario público accesible, acuse, seguimiento privado por token o autenticación; cola y responsable; Chatwoot solo si satisface trazabilidad. | Prueba sin compra y sin cuenta, radicado, consulta, control de acceso y respuesta. | SOP/TEC |
| MCN-REC-07 | N01 art. 58 num. 5 | C/P0 | CF-05 | Atender reclamación directa de consumidor en el plazo legal de 15 días hábiles, con respuesta sustentada. | Clasificador de caso y SLA legal, calendario Colombia, alertas y escalamiento; no cerrar por silencio del operador. | Simulación de reclamación y plazo; expediente de respuesta y pruebas. | SOP/JUR |
| MCN-REC-08 | N01 arts. 23,42,47,50 | L/P0 | CF-05,06 | Distinguir cancelación contractual de retracto, garantía, reversión y otros remedios; no limitar derechos irrenunciables. | Motivos y decisiones separados; fecha de reserva desde servidor, política congelada; no-show solo bajo condición válida; ruta de excepciones. | KH-11 R1-03/04, cancelación por prestador y reclamo de consumidor. | COM/JUR/TEC |
| MCN-REC-09 | N01 arts. 23,50; N02; N05 | L/P0 | CF-05,06 | Trazabilidad de devoluciones y efectos sobre componentes efectivamente afectados. | Estados solicitado/en evaluación/autorizado/ejecutado/conciliado; ajuste de ledger y licencia solo con fundamento; no simular parcial con void total. | R1-14, devolución parcial con medio real autorizado, no doble devolución, conservación de derechos no afectados. | FIN/TEC |
| MCN-REC-10 | N01 arts. 23,50; N02 | V/P1 | CF-05 | Ofrecer soporte proactivo y seguimiento comprensible como compromiso de servicio. | Aviso de progreso y resolución, encuesta voluntaria, métricas de vencimiento; no prometer SLA sin capacidad. | Registro de notificaciones y tiempos; pruebas de escalamiento. | SOP |

### 3.3. Datos personales, privacidad, seguridad y comunicaciones

| ID | Fuente | Clase/prioridad | Política | Obligación o compromiso | Control propuesto | Evidencia requerida | Responsable |
|---|---|---|---|---|---|---|---|
| MCN-DAT-01 | N07 arts. 3,4,17,18; N08 cap. 25 | L/P0 | CF-02,11 | Identificar responsable y encargados por finalidad; inventariar tratamientos y accesos. | Registro de actividades, diagrama de flujos y contratos; asignar dueño de cada base y finalidad; SSO no implica autorización universal. | Inventario firmado, DPA/acuerdos y matriz de permisos. | DAT/JUR/TEC |
| MCN-DAT-02 | N07 arts. 9,10,12,17; N08 cap. 25 | L/P0 | CF-02 | Obtener autorización previa, informada y verificable salvo excepción legal; informar finalidad, derechos y responsable. | Consentimientos granulares, no premarcados; guardar versión, finalidad, sujeto, canal y fecha; documentar excepción con fundamento. | Capturas de alta y revocación, exportación de autorización y prueba sin consentimiento opcional. | DAT/TEC |
| MCN-DAT-03 | N07 arts. 8,12,17; N08 cap. 25 | L/P0 | CF-02 | Política de tratamiento y aviso de privacidad cuando corresponda, con datos reales y derechos. | Página pública y avisos contextuales, contacto del área responsable, mecanismos de consulta/reclamo y vigencia; aprobación de cambios. | Política aprobada, enlaces, prueba móvil y registro de versiones. | JUR/DAT/ED |
| MCN-DAT-04 | N07 arts. 4,5,6,7,12; N08 | L/P0 | CF-02,08 | Tratamiento limitado a finalidad necesaria; protección reforzada de datos sensibles y menores. | Campos mínimos, privacidad por defecto, no exigir sensibles salvo base válida; decisión de edad/población y flujo especial o bloquear función hasta validar. | Inventario de campos, prueba de registro y consentimientos, revisión de riesgo. | DAT/TEC/JUR |
| MCN-DAT-05 | N07 arts. 8,14; N08 | L/P0 | CF-02 | Atender consultas de titulares en máximo diez días hábiles; prórroga excepcional de hasta cinco días hábiles con aviso motivado oportuno. | Radicación y verificación proporcional de identidad, búsqueda por sujeto, exportación segura; reloj y notificación. | Caso de consulta completa y prórroga; entrega y trazabilidad. | DAT/SOP |
| MCN-DAT-06 | N07 arts. 8,15,16; N08 | L/P0 | CF-02 | Atender reclamos de corrección, supresión y revocación en quince días hábiles desde día siguiente a recibo, extensión legal hasta ocho días hábiles con aviso; gestionar requisitos e incidencias. | Flujo de reclamo distinto de consulta; marcar reclamo en trámite y aplicar términos de subsanación/traslado; excepciones a supresión justificadas. | Simulación de rectificación, revocación, reclamo incompleto y restricción de datos. | DAT/SOP/TEC |
| MCN-DAT-07 | N07 arts. 4,8,17; N08 cap. 25 | L/P0 | CF-02,08 | Limitar conservación a finalidad y obligaciones legales; eliminar o anonimizar de forma efectiva cuando proceda. | Tabla de retención por clase, borrado de cachés/índices, backups con ciclo controlado, legal hold y prueba de restauración sin reactivar datos suprimidos. | Job y acta de supresión, test de copias y registro de excepción. | DAT/TEC/FIN |
| MCN-DAT-08 | N07 arts. 4,17,18 | L/P0 | CF-11,02,08 | Garantizar seguridad, confidencialidad, integridad y acceso restringido. | ACL por beneficiario/reserva/asignación, HMAC, TLS, rotación de secretos, mínimo privilegio, auditoría, backups; R1-02/03/05/06. | Pruebas IDOR, reintentos, restauración, evidencia de controles efectivos. | TEC/DAT |
| MCN-DAT-09 | N07 arts. 17,18; N09 instrucciones SIC | L/P0 | CF-11 | Gestionar incidentes y reportar a autoridad cuando corresponda, también si no existe obligación de RNBD. | Playbook con detección, evaluación, registro y canales de reporte; validar plazo de 15 días hábiles y punto de inicio aplicable con circular vigente. | Simulacro, decisión documentada, prueba de escalamiento y reporte si procede. | DAT/TEC/JUR |
| MCN-DAT-10 | N07 art. 25; N08 cap. 26; N10 | C/P0 | CF-02 | Determinar obligación RNBD: sociedades/ESAL con activos superiores a 100.000 UVT y personas jurídicas públicas, conforme decreto. | Evaluación tipo jurídico y activos por periodo; si aplica, inscribir y actualizar bases conforme instrucciones; no eximir demás deberes si no aplica. | Concepto contable/jurídico, radicados o justificación NA; calendario. | DAT/FIN/JUR |
| MCN-DAT-11 | N07 arts. 17,18,26; N08 cap. 25 | C/P0 | CF-02,11 | Diferenciar transferencia a otro responsable y transmisión a encargado, nacional/internacional; cumplir condiciones y restricciones respectivas. | Inventario países y subprocesadores, contrato de transmisión cuando corresponda, evaluación de transferencias y excepciones; bloquear proveedor no evaluado. | Contratos, flujos reales, decisión jurídica por proveedor. | DAT/JUR/TEC |
| MCN-DAT-12 | N07 arts. 4,9,12; N08 | L/P0 | CF-03 | Informar y gestionar tratamiento de datos mediante cookies, localStorage, analítica y rastreo; no asumir régimen europeo universal. | Auditar navegador antes/después de preferencias; separar almacenamiento necesario de analítica/publicidad y obtener autorización cuando corresponda. | Inventario real, captura de red y revocación efectiva, incluyendo offline. | TEC/DAT |
| MCN-DAT-13 | N07 arts. 4,9,12; N11 | C/P0 | CF-02,03 | Comunicaciones comerciales por canales autorizados y condiciones aplicables de Ley 2300; habilitar baja sencilla. | Separar mensajes transaccionales de promoción; opt-out, listas de exclusión y reglas de contacto; revisar RNE y horarios según supuesto. | Prueba de baja y no envío posterior; log de preferencias sin datos excesivos. | COM/DAT |
| MCN-DAT-14 | N07 arts. 4,9,17; N08 | L/P0 | CF-08,10 | Publicar perfil territorial, evidencias, fotos y portafolio solo con permisos y finalidad clara. | Opt-in separado por publicación, control de audiencia y retirada; verificar derechos sobre terceros, eliminar índices/caché cuando proceda. | Pruebas entre usuarios, revocación y rastreo, no publicación automática. | COMU/PED/DAT |
| MCN-DAT-15 | N07 arts. 4,5,6,9,17 | L/P0 | CF-06,08 | Expedientes y grabaciones pueden incluir datos sensibles o de terceros; restringir tratamiento. | Privado por defecto; notas por canal y asignación; desactivar grabación piloto, verificar consentimiento específico si se habilita; retención aprobada no universal. | R1-02/07/13, prueba de acceso cruzado, expiración y autorización efectiva. | PED/DAT/TEC |
| MCN-DAT-16 | N07; N12 lineamientos SIC IA | C/P0 | CF-11 | Si IA trata datos personales, cumplir régimen de datos y evaluar necesidad/proporcionalidad y riesgos. | Registro de sistemas y proveedores, evaluación de impacto proporcional, aislamiento de RAG, no entrenar con expedientes sin fundamento y autorización cuando aplique; supervisión humana. | Pruebas de filtración, logs sin contenido sensible, revisión de proveedores y riesgos. | DAT/TEC/JUR |
| MCN-DAT-17 | N07 arts. 4,9,17,18,26; N08 | C/P0 | CF-02,11 | Interoperabilidad entre aplicaciones no habilita uso secundario automático. | Contratos y eventos por finalidad, minimización, separación de ámbitos y revocación; Conecta no recibe datos hasta autorización de integración. | Prueba de no exposición de expedientes a Reservas/Conecta/BioCorral y auditoría de scopes. | DAT/TEC/JUR |

### 3.4. Educación, conocimiento aplicado y prestación especializada

| ID | Fuente | Clase/prioridad | Política | Obligación o compromiso | Control propuesto | Evidencia requerida | Responsable |
|---|---|---|---|---|---|---|---|
| MCN-EDU-01 | N13 art. 2.6.6.8; N14 | C/P0 | CF-07 | Clasificar oferta de educación informal: cursos inferiores a 160 horas; no conducir a título ni certificado de aptitud ocupacional. | Clasificación por curso, duración real y ficha de oferta; publicidad explícita sobre naturaleza informal cuando corresponda. | Inventario firmado de cursos y materiales de marketing; revisión por JUR/PED. | PED/JUR |
| MCN-EDU-02 | N13 art. 2.6.6.8 y parte 6 | C/P0 | CF-07 | Para educación informal emitir constancia de asistencia; oferta formal o ETDH requiere revisar autorizaciones y registro aplicables. | Plantillas de constancia sin apariencia de título oficial; bloquear programas regulados sin habilitación; consultar Secretaría competente. | Muestras de constancias, criterios de asistencia y decisión jurídica. | PED/JUR |
| MCN-EDU-03 | N13; N01 arts. 23,29 | C/P0 | CF-07,04 | Rutas F2 deben evaluarse por naturaleza y carga real, no por el nombre de cada componente. | Clasificar objetivos, duración total, evaluación, publicidad, contrato y reconocimiento; no fraccionar para eludir régimen. | Revisión de cada ruta candidata, bloqueo de publicación si régimen no definido. | PED/JUR/COM |
| MCN-EDU-04 | N01 arts. 23,29; N13 | L/P0 | CF-07 | No inducir a error sobre acreditación, competencia, avales o resultados; distinguir insignia privada y constancia. | Texto y metadatos claros; evidencia de criterios y emisor; no usar logos/sellos sin permiso. | Revisión de fichas, certificados, portafolio y SEO. | PED/ED/JUR |
| MCN-EDU-05 | N01 arts. 23,7; normativa profesional específica por verificar | C/P0 | CF-06,10 | No ofrecer actividades reservadas a profesión o sector sin habilitación aplicable. | Catálogo de categorías de riesgo, verificación de credenciales, vigencia y alcance; derivar emergencias/diagnósticos a profesionales competentes. | Expediente de habilitación y pruebas de prestador no autorizado; revisión por especialidad. | COM/JUR/PED |
| MCN-EDU-06 | N01 arts. 23,50; ADR-009 (interno) | L/P0 | CF-06 | Informar condiciones de acompañamiento y entregar lo contratado sin doble cobro. | Snapshot, saldo por compromiso específico, agenda efectiva, estado durable y eventos; R1-05/06/11/12/13. | Compra, reserva, recarga, prestación, cancelación y restitución E2E; prueba de concurrencia. | COM/TEC |
| MCN-EDU-07 | N01 arts. 6,7,23; normativa sectorial por verificar | C/P0 | CF-06,07,12 | Evaluar seguridad de talleres de campo y prácticas según actividad, lugar y población. | Análisis de riesgos, responsable local, equipos, accesibilidad, plan de emergencia y permisos/seguros cuando procedan; no usar descargo como exención universal. | Ficha de actividad, inspección de sitio y prueba de protocolo; no activar sin aprobación. | COM/JUR/PED |
| MCN-EDU-08 | WP-IC-001; N01 art. 23 | V/P1 | CF-07 | Adoptar curaduría, revisión de fuentes, actualización y trazabilidad del conocimiento aplicado. | Estado de madurez, autor, revisor, limitaciones, bibliografía y fecha; revisión de calculadoras y protocolos. | Ficha editorial, validación de fórmulas, acta técnica. | PED/ED |
| MCN-EDU-09 | WP-IC-001; N07 | V/P1 | CF-07,08 | Diferenciar asistencia, evaluación y transferencia al contexto; evidencia no equivale automáticamente a competencia certificada. | Rúbricas, acuerdos y evidencia voluntaria, propiedad y audiencia; publicación no obligatoria. | Casos de evaluación, revocación y revisión pedagógica. | PED/DAT |

### 3.5. Autoría, licencias, comunidad y accesibilidad

| ID | Fuente | Clase/prioridad | Política | Obligación o compromiso | Control propuesto | Evidencia requerida | Responsable |
|---|---|---|---|---|---|---|---|
| MCN-PI-01 | N15 arts. 30,183 y modificaciones; N16 | L/P0 | CF-09 | Respetar derechos morales y patrimoniales; obtener licencia o autorización suficiente de autores y terceros. | Cadena de titularidad por versión, atribución, contrato con modalidades de explotación, territorio y plazo, comprobante de fuentes. | Muestra de acuerdos, auditoría de imágenes/PDF/código; rechazo de contenido sin derechos. | ED/JUR |
| MCN-PI-02 | N15 art. 183 modificado; N17 | C/P0 | CF-09 | Formalidades escritas y registro de actos de transferencia/exclusividad para efectos legales que correspondan. | Distinguir cesión, licencia exclusiva y no exclusiva; revisar registro ante DNDA cuando proceda; no presumir cesión por carga en Studio. | Contrato firmado y comprobante de registro o concepto de no aplicación. | JUR/ED |
| MCN-PI-03 | N15, N16; N01 art. 23 | L/P0 | CF-04,09 | Comunicar permisos de uso de cada recurso antes de adquirir; no prometer derechos que no se poseen. | Licencia por versión y oferta, términos de reproducción, adaptación y distribución; conservar licencia histórica. | Prueba de compra y consulta de versión; revisión de licencias abiertas y compatibles. | ED/COM |
| MCN-PI-04 | N15,N16; N07 | L/P0 | CF-08,09,10 | Respetar titularidad y privacidad de contenidos aportados por usuarios; atender reclamaciones. | Permiso limitado para mostrar; formulario de denuncia y revisión, retiro cuando proceda; conservar evidencia con acceso restringido. | Caso de infracción y retirada; no transferir derechos por defecto. | COMU/JUR/DAT |
| MCN-PI-05 | N15,N16; N01 art. 23 | C/P0 | CF-09,11 | Verificar derechos de insumos y salidas generadas con IA, sin afirmar titularidad o exclusividad automática. | Inventario de modelos/licencias, revisión humana y procedencia; no copiar fuentes protegidas sin fundamento. | Revisión de contenido IA y autorización de uso; decisión de titularidad caso a caso. | ED/JUR/TEC |
| MCN-COMU-01 | N01 arts. 37,42; N07; compromiso interno | V/P0 | CF-10 | Código de conducta y moderación transparente, sin cláusulas abusivas ni divulgación indebida. | Denuncia, revisión, medidas proporcionadas, comunicación y canal de controversia; acceso por rol; conservar mínimo necesario. | Pruebas de denuncia, suspensión y revisión; política aprobada. | COMU/JUR |
| MCN-ACC-01 | N18 arts. 14,16; N01 art. 23 | C/P0 | CF-12 | Evaluar deberes de inclusión/acceso y normas específicas según naturaleza del operador y servicio. | Revisión jurídica de alcance; ayuda y canales accesibles, alternativas razonables; no excluir sin análisis. | Informe de barreras y decisiones de ajustes. | JUR/TEC/ED |
| MCN-ACC-02 | N19 WCAG 2.2 | V/P1 | CF-12 | Adoptar WCAG 2.2 AA como objetivo técnico, no declarar certificación sin auditoría. | Navegación teclado, foco, contraste, etiquetas, errores, lectores, subtítulos y documentos accesibles; pruebas manuales además de automáticas. | Informe por criterio, defectos y plan; bloquear barreras críticas de compra/soporte. | TEC/ED |

### 3.6. Operación empresarial, facturación y relaciones con prestadores

| ID | Fuente | Clase/prioridad | Política | Obligación o compromiso | Control propuesto | Evidencia requerida | Responsable |
|---|---|---|---|---|---|---|---|
| MCN-FIN-01 | N20; Código de Comercio y RUT según régimen | C/P0 | CF-01,04 | Definir comerciante, matrícula/renovación, RUT y responsabilidades tributarias según operador y actividad. | Dossier jurídico-contable real; no usar marca como sustituto de razón social; asignar vendedor por oferta. | Registro, RUT y concepto contable; datos verificados. | DIR/FIN/JUR |
| MCN-FIN-02 | N20 ET arts. 615,616-1,616-2; N21 | C/P0 | CF-04 | Expedir factura/documento equivalente cuando obligado, con entrega y validación requeridas. | Identificar obligado por operación, integrar mecanismo real de factura, notas crédito y conciliación; comprobante Wompi no sustituye factura. | Prueba de factura y entrega, nota crédito, error de DIAN y reconciliación. | FIN/TEC |
| MCN-FIN-03 | N20 art. 616-1; N21 Decreto 442/2023 | C/P0 | CF-04,10 | Si plataforma comercio electrónico facilita ventas de usuarios, evaluar deber de disponer servicio de expedición y entrega de factura por vendedores. | Definir modelo de terceros y habilitación fiscal antes de abrir marketplace; no presumir que liquida y factura por todos. | Concepto tributario y prueba con vendedor externo, o bloqueo de función. | FIN/JUR/TEC |
| MCN-FIN-04 | N20; Estatuto Tributario según operación | C/P0 | CF-04 | Determinar IVA, retenciones, ingresos propios vs. recursos de terceros y tratamiento de educación/servicio digital según hechos. | Configuración fiscal aprobada por contador por oferta; no asumir exención educativa; reparto en centavos y cuenta contable. | Concepto, pruebas de factura y liquidación, conciliación de pasarela. | FIN |
| MCN-FIN-05 | N01 arts. 50,51; N05; N20 | L/P0 | CF-04,05,06 | Reconciliar pago, entrega, prestación y devolución; evitar cobros y liquidaciones duplicados. | R1-14, snapshot de atribución, partida persistente, error financiero explícito, compensación sin modificar histórico pagado. | E2E de sesión prestada/no prestada, reembolso, nota crédito, reintento y corte. | FIN/TEC |
| MCN-FIN-06 | N22; estatuto rentas municipal vigente | C/P0 | CF-01 (interno) | Determinar ICA y demás obligaciones territoriales por actividad y lugar de realización, no por ubicación del servidor. | Revisión de registro local, régimen y declaraciones con contador; validar acuerdos vigentes Ibagué y jurisdicciones adicionales. | Concepto territorial, inscripción y calendario o NA fundamentado. | FIN/JUR |
| MCN-FIN-07 | Contrato civil/comercial, laboral y seguridad social según hechos; N01 art. 23 | C/P0 | CF-06,09,10 | Definir contratos de autores/prestadores, honorarios, responsabilidades y régimen laboral/seguridad social según relación real. | Convenio por actor, revisión de subordinación, facturación y aportes cuando procedan; no confundir porcentaje de reparto con cumplimiento legal. | Contratos, soportes de habilitación y concepto laboral/contable. | DIR/JUR/FIN |
| MCN-FIN-08 | N01 arts. 23,50,53; normativa financiera según modelo | C/P0 | CF-01,04,05 | Evaluar recepción, custodia y transferencia de recursos de terceros y rol de pasarela; no operar actividad financiera no habilitada. | Flujo de fondos documentado, contrato pasarela productiva, revisión de intermediación y tiempos de pago a aliados; bloquear custodia no aprobada. | Diagrama financiero, contratos y prueba de conciliación con cuentas reales autorizadas. | DIR/FIN/JUR |

## 4. Plazos críticos y reglas de cómputo

| Trámite | Plazo de referencia | Fuente | Control |
|---|---|---|---|
| Ejercicio del retracto, cuando proceda | 5 días hábiles desde entrega del bien o celebración del contrato de servicios | N01 art. 47 | Clasificar contrato y fecha real; no usar 24 horas de cancelación como sustituto |
| Devolución por retracto | Máximo 15 días calendario desde ejercicio y cumplimiento de requisitos legales pertinentes | N02 art. 3; N04 | Sin deducciones indebidas; medio original o acordado; evidencia de devolución efectiva |
| Terminación por retraso/no disponibilidad en comercio electrónico | Plazo máximo de devolución de 15 días calendario según art. 50(h) modificado | N02 art. 4 | Revisar supuesto y fecha de inicio con jurídico; no mezclar con retracto |
| Reversión de pago | Queja y aviso a emisor dentro de 5 días hábiles según causal; participantes cuentan con término reglamentario aplicable (ver Decreto 587) | N01 art. 51; N06 | Guía y coordinación con pasarela/emisor; no prometer resultado que depende de tercero |
| Reclamación directa del consumidor | 15 días hábiles para respuesta | N01 art. 58.5 | Radicado, expediente, respuesta sustentada |
| Consulta de datos personales | 10 días hábiles desde recibo; hasta 5 adicionales si procede aviso motivado | N07 art. 14 | Reloj independiente, registro de aviso |
| Reclamo de datos | 15 días hábiles desde día siguiente a recibo; hasta 8 adicionales con aviso oportuno; reglas especiales de subsanación/traslado | N07 art. 15 | Clasificar, marcar trámite, controlar subsanación y resolución |
| Reporte de incidentes de datos | Validar instrucción SIC vigente y cómputo; referencia de 15 días hábiles desde detección y conocimiento por área responsable conforme instrucción aplicable | N09 | Responsable, registro y escalamiento inmediato; no esperar el vencimiento |
| Acuse de pedido electrónico | A más tardar día calendario siguiente al pedido | N01 art. 50(d) | Correo/acuse durable con datos pertinentes |
| Cancelación/reprogramación comercial | Según oferta y política congelada (referencia piloto 24 h, no plazo legal general) | ADR-009/DP-006–011 | Hora efectiva de servidor y reserva persistida, R1-04 |

Usar calendario de festivos colombianos para días hábiles y zona `America/Bogota` para presentación y cómputo civil; almacenar instantes UTC y zona. La oficina jurídica validará eventos de inicio, extensión y vencimiento, incluidos casos incompletos. No calcular plazos con horas corridas cuando la ley usa días hábiles. No reiniciar un plazo al reasignar un ticket. No usar el plazo contractual de 90 días de vigencia de sesiones como límite al derecho de reclamación legal.

### 4.1. Decisión para cada solicitud económica

```mermaid
flowchart TD
 A[Radicado de usuario] --> B[Identificar orden y componentes]
 B --> C{Motivo y supuesto legal}
 C --> D[Retracto cuando proceda]
 C --> E[Incumplimiento o garantía]
 C --> F[Reversión por causal legal]
 C --> G[Cancelación contractual]
 D --> H[Evaluar fundamento y plazo]
 E --> H
 F --> I[Coordinar proveedor y emisor]
 G --> H
 H --> J[Resolución motivada]
 I --> J
 J --> K[Si procede ejecutar remedio o devolución]
 K --> L[Conciliar dinero y derechos afectados]
 L --> M[Notificar y preservar evidencia]
```

El trámite debe admitir motivos concurrentes y revisión humana. No clasificar todo reclamo como devolución voluntaria; preservar el mecanismo legal más pertinente. No considerar la solicitud satisfecha al marcarla aprobada internamente. Si el usuario conserva una guía y cancela una sesión, la guía no se revoca por defecto. Si procede restitución integral de un contrato compuesto, el tratamiento depende de la decisión jurídica del caso; la asignación de componentes facilita trazabilidad, no limita derechos legales.

### 4.2. Casos de prueba jurídica que no deben decidirse por automatismo

| Escenario | Pregunta de revisión | Resultado técnico requerido |
|---|---|---|
| Guía descargada inmediatamente | ¿Naturaleza contractual y excepción legal realmente aplicable? | Preservar registro de entrega y consentimiento; no denegar por bandera `digital` |
| Mentoría pagada no iniciada | ¿Procede retracto? ¿Se ha celebrado el contrato y cuál es fecha? | Solicitud visible; decisión documentada; devolución efectiva si procede |
| Sesión ya iniciada con acuerdo específico | ¿Excepción de prestación comenzada con acuerdo y alcance? | Evidencia de acuerdo y de inicio; no generalizar al paquete completo |
| Especialista cancela | ¿Restitución, sustitución aceptada o remedio legal por incumplimiento? | Liberar/restituir compromiso, comunicar alternativas sin imponerlas |
| Pago fraudulento | ¿Procede reversión y aviso al emisor? | No exponer datos del comprador; ruta de reversión separada y seguimiento |
| Curso y acompañamiento en un paquete | ¿Contrato y componentes separables en el caso? | Distribución congelada, no doble cobro ni devolución ficticia |
| Ruta de 160 horas o más | ¿Oferta educativa sujeta a regulación adicional? | Bloqueo de publicación hasta clasificación; no fraccionar para evadir |
| Usuario menor de edad | ¿Oferta y tratamiento permitidos, quién autoriza? | Flujo especial aprobado o restricción hasta evaluación; no confiar en edad inferida |

## 5. Políticas públicas reconciliadas con MMC-IC-001

Los 12 documentos candidatos conservan los IDs originales. No significa que cada uno deba ser un único texto: aviso de privacidad, autorizaciones, términos particulares y anexos pueden requerir piezas separadas por contexto. No cambiar identificadores POL existentes.

| Concepto de política | Documento público | Alcance heredado de MMC |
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

| Documento | Obligaciones vinculadas (IDs) | Revisor principal | Condición de publicación |
|---|---|---|---|
| CF-01 | MCN-COM-01, MCN-COM-05, MCN-COM-06, MCN-COM-09, MCN-COM-10, MCN-REC-06, MCN-FIN-01, MCN-FIN-06, MCN-FIN-08 | JUR/DIR | Requisitos aplicables verificados, texto aprobado y procedimiento operativo; alcance limitado a funciones liberadas. |
| CF-02 | MCN-DAT-01, MCN-DAT-02, MCN-DAT-03, MCN-DAT-04, MCN-DAT-05, MCN-DAT-06, MCN-DAT-07, MCN-DAT-08, MCN-DAT-10, MCN-DAT-11, MCN-DAT-13, MCN-DAT-17 | JUR/DAT | Requisitos aplicables verificados, texto aprobado y procedimiento operativo; alcance limitado a funciones liberadas. |
| CF-03 | MCN-DAT-12, MCN-DAT-13 | DAT/TEC | Requisitos aplicables verificados, texto aprobado y procedimiento operativo; alcance limitado a funciones liberadas. |
| CF-04 | MCN-COM-01, MCN-COM-02, MCN-COM-03, MCN-COM-04, MCN-COM-05, MCN-COM-06, MCN-COM-07, MCN-COM-08, MCN-COM-11, MCN-COM-12, MCN-EDU-03, MCN-PI-03, MCN-FIN-01, MCN-FIN-02, MCN-FIN-03, MCN-FIN-04, MCN-FIN-05, MCN-FIN-08 | COM/FIN/JUR | Requisitos aplicables verificados, texto aprobado y procedimiento operativo; alcance limitado a funciones liberadas. |
| CF-05 | MCN-COM-08, MCN-COM-09, MCN-COM-11, MCN-REC-01, MCN-REC-02, MCN-REC-03, MCN-REC-04, MCN-REC-05, MCN-REC-06, MCN-REC-07, MCN-REC-08, MCN-REC-09, MCN-REC-10, MCN-FIN-05, MCN-FIN-08 | JUR/SOP/FIN | Requisitos aplicables verificados, texto aprobado y procedimiento operativo; alcance limitado a funciones liberadas. |
| CF-06 | MCN-COM-12, MCN-REC-02, MCN-REC-08, MCN-REC-09, MCN-DAT-15, MCN-EDU-05, MCN-EDU-06, MCN-EDU-07, MCN-FIN-05, MCN-FIN-07 | COM/PED/JUR | Requisitos aplicables verificados, texto aprobado y procedimiento operativo; alcance limitado a funciones liberadas. |
| CF-07 | MCN-COM-04, MCN-COM-11, MCN-EDU-01, MCN-EDU-02, MCN-EDU-03, MCN-EDU-04, MCN-EDU-07, MCN-EDU-08, MCN-EDU-09 | PED/JUR | Requisitos aplicables verificados, texto aprobado y procedimiento operativo; alcance limitado a funciones liberadas. |
| CF-08 | MCN-DAT-04, MCN-DAT-07, MCN-DAT-08, MCN-DAT-14, MCN-DAT-15, MCN-EDU-09, MCN-PI-04 | PED/DAT | Requisitos aplicables verificados, texto aprobado y procedimiento operativo; alcance limitado a funciones liberadas. |
| CF-09 | MCN-PI-01, MCN-PI-02, MCN-PI-03, MCN-PI-04, MCN-PI-05, MCN-FIN-07 | ED/JUR | Requisitos aplicables verificados, texto aprobado y procedimiento operativo; alcance limitado a funciones liberadas. |
| CF-10 | MCN-COM-10, MCN-DAT-14, MCN-EDU-05, MCN-PI-04, MCN-COMU-01, MCN-FIN-03, MCN-FIN-07 | COMU/JUR | Requisitos aplicables verificados, texto aprobado y procedimiento operativo; alcance limitado a funciones liberadas. |
| CF-11 | MCN-COM-07, MCN-DAT-01, MCN-DAT-08, MCN-DAT-09, MCN-DAT-11, MCN-DAT-16, MCN-DAT-17, MCN-PI-05 | TEC/DAT/JUR | Requisitos aplicables verificados, texto aprobado y procedimiento operativo; alcance limitado a funciones liberadas. |
| CF-12 | MCN-EDU-07, MCN-ACC-01, MCN-ACC-02 | ED/TEC/JUR | Requisitos aplicables verificados, texto aprobado y procedimiento operativo; alcance limitado a funciones liberadas. |

## 6. Arquitectura de cumplimiento propuesta (entrada a ADR-011)

No construir una aplicación jurídica paralela. Formación aloja Centro de Confianza, ayuda e institucional; Reservas conserva la autoridad comercial; los registros compartidos tienen identidad y versión. La titularidad legal depende del operador, no de la BD. Un acuerdo de aceptación no sustituye una autorización de tratamiento y un snapshot comercial no sustituye prueba de entrega.

```mermaid
flowchart TB
 U[Usuario] --> H[Formación: Ayuda / Confianza]
 H --> V[Registro de políticas y versiones]
 U --> A[Registro de autorizaciones y aceptaciones]
 U --> Q[Radicación PQR / privacidad]
 U --> R[Reservas: orden y snapshot]
 V --> R
 A --> R
 R --> L[Derechos y ledger Formación]
 R --> F[Facturación / devoluciones / liquidación]
 Q --> S[Gestión de casos y reloj legal]
 S --> F
 S --> D[Atención de derechos de datos]
 L --> E[Evidencias de control]
 F --> E
 D --> E
 V --> E
```

### 6.1. Entidades y datos mínimos (lógicos)

| Entidad | Identidad y atributos | Invariante |
|---|---|---|
| documento-politica | CF/POL, responsable jurídico, ámbito y audiencia | Identidad estable, slug canónico |
| version-politica | versión, contenido, hash, aprobación, vigencia, versión anterior | Inmutable tras publicación; histórico recuperable |
| aceptacion-contractual | sujeto, versión, orden/contexto, instante, mecanismo | Explícita cuando necesaria; no premarcada; vinculada a snapshot |
| autorizacion-datos | sujeto, finalidad, categoría, versión aviso/política, prueba, vigencia/revocación | Separada de contrato; excepción registrada si aplica; revocación propagada |
| caso-atencion | radicado, categoría, canal, fecha/hora, responsable, estado, plazo y evidencias | Seguimiento seguro; sin acceso público a detalles de terceros |
| decision-aplicabilidad | MCN-ID, supuesto, conclusión, alcance, fuente, aprobación, fecha próxima revisión | NA justificado, no eliminar filas |
| evidencia-control | MCN-ID, prueba, entorno, versión, resultado, revisor, enlace seguro | No marcar PASS sin resultado; evitar datos personales en repositorio |
| inventario-tratamientos | responsable/encargado, finalidad, datos, proveedor/país, acceso y retención | Revisar antes de activar nuevo flujo |
| clasificación-oferta | SKU, vendedor, tipo contrato, naturaleza educativa, intensidad, política, autorización y riesgo | No vender sin clasificación; versión congelada |

```yaml
# Ejemplo sintético, NO aprobación ni datos reales
control:
  id: MCN-REC-03
  fuente: [N02, N04]
  politica: CF-05
  regla: retracto_procedente_reembolso
  clase: condicionada
  prioridad: P0
  estado: PV
  responsable: FIN
  validacion_juridica: pendiente
  evidencia: []
  entorno: null
  sha_formacion: null
  sha_reservas: null
  fecha_revision: null
```

### 6.2. Evidencia durable de compra y política

El snapshot debería referenciar versión de términos generales y condiciones de oferta, titular del contrato, beneficiario, vendedor, SKU, componentes, precio total, moneda, cantidades, licencia, condiciones de entrega y prestación, fechas relevantes y aceptación verificable. No introducir datos sensibles innecesarios ni almacenar número de tarjeta/CVV. Los registros de eventos deben mantener integridad, control de acceso y capacidad de recuperación. El historial de políticas no se reescribe al publicar cambios; ajustes retroactivos favorables o exigidos por ley deben documentarse con revisión jurídica. Las autorizaciones de marketing, publicación de portafolio y tratamiento de datos para IA deben ser independientes y revocables cuando corresponda.

### 6.3. Inventario mínimo de tratamientos a completar en KH-13.0

| Flujo candidato | Datos típicos (confirmar) | Finalidad | Riesgo / control |
|---|---|---|---|
| Cuenta y SSO | Identidad, contacto, credenciales derivadas | Acceso | Autenticación, scopes y minimización |
| Checkout/Reservas | Contacto, orden, pago referenciado | Contrato y entrega | Pasarela real, no datos de tarjeta; soporte durable |
| Aula y offline | Progreso, descargas, caché local | Aprendizaje | Separar usuarios, expiración y borrado |
| Acompañamiento | Horarios, prestador, acuerdos, expediente | Prestación y seguimiento | ACL, consentimientos, retención, sala privada según riesgo |
| Portafolio y comunidad | Perfil, territorio aproximado, evidencias | Participación voluntaria | Opt-in, revocación, no revelar ubicación exacta por defecto |
| Studio | Identidad autor, obras, contratos | Autoría y publicación | Permisos y acceso restringido |
| PQR | Identidad verificada, contacto, incidente | Resolver solicitud | Radicado y plazo, acceso y retención |
| Analítica/marketing | Cookies, identificadores, eventos | Medición/promoción | Inventario, preferencias y baja |
| IA/RAG | Consultas e índices autorizados | Ayuda o búsqueda | No expedientes privados, revisión de proveedor y flujos |
| Conecta | Referencias de actores y capacidades | Integración futura | No habilitar por defecto; nueva finalidad y autorización cuando corresponda |

Para cada flujo completar: fuente, dato, categoría sensible/menor, finalidad, autorización/excepción, responsable, encargado, país, subencargado, destinatario, seguridad, plazo, borrado, incidente, derechos y evidencia. No asumir que Jitsi, Chatwoot, Qdrant, Wompi o proveedores de nube están en una ubicación específica por su nombre comercial. Verificar configuración y contratos reales.

## 7. Procedimientos internos que complementan las políticas

| ID | Procedimiento | Responsable | Resultado requerido |
|---|---|---|---|
| SOP-C01 | Alta de operador, proveedor y SKU | DIR/COM/JUR | Identidad y clasificación antes de venta |
| SOP-C02 | PQR, garantía y reclamación directa | SOP/JUR | Radicado, reloj, decisión y seguimiento |
| SOP-C03 | Retracto y devolución | SOP/FIN/JUR | Decisión, ejecución y conciliación |
| SOP-C04 | Reversión de pagos | FIN/SOP | Coordinación con pasarela/emisor y trazabilidad |
| SOP-C05 | Derechos del titular de datos | DAT/SOP | Consulta, corrección, revocación/supresión y respuesta |
| SOP-C06 | Incidentes y vulnerabilidades | TEC/DAT/JUR | Contención, evaluación, reporte cuando aplique y aprendizaje |
| SOP-C07 | Retención y borrado | DAT/TEC/FIN | Inventario, plazos, excepciones y ejecución |
| SOP-C08 | Evaluación de proveedores y transferencias | DAT/JUR/TEC | Contratos, países, riesgo y aprobación |
| SOP-C09 | Validación educativa y profesional | PED/JUR | Clasificación, intensidad, credenciales, publicidad |
| SOP-C10 | Autoría y retirada de contenidos | ED/JUR/COMU | Licencias, reclamación y medidas |
| SOP-C11 | Conciliación y facturación | FIN/TEC | Factura/nota crédito, pago, derecho, prestación, liquidación |
| SOP-C12 | Revisión de accesibilidad y cambios editoriales | ED/TEC | Auditoría y actualización de ayuda, políticas y narrativas |
| SOP-C13 | Activación de rutas e integración externa | PED/COM/DAT/JUR | Nueva clasificación, permisos y gate de fase 2/Conecta |

## 8. Pruebas de aceptación normativa y de operación

Pruebas propuestas, no ejecutadas. Cada caso registra ID, controles MCN, precondiciones, actor, pasos, resultado esperado/observado, versión, entorno, fecha, defecto, evidencia y revisor. Datos sintéticos en staging; producción solo con autorización y sin afectar obligaciones reales.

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

## 9. Priorización, dependencias y gates

| Gate propuesto | Condición | Responsable | Estado inicial |
|---|---|---|---|
| GN-0 Identidad y aplicabilidad | Operador, vendedor, régimen fiscal, responsables de datos y catálogo clasificados | DIR/JUR/FIN/DAT | PV |
| GN-1 Diseño y aprobación | Obligaciones revisadas, políticas y procedimientos aprobados, ADR-011 y contratos preparados | JUR/TEC/PED | PV |
| GN-2 Controles | Implementación de P0 aplicables; pruebas reales negativas; cierre R1 relevante | TEC/COM/FIN | PV |
| GN-3 Publicación informativa | Páginas aprobadas, avisos, canales y privacidad operativos; no prometer funciones futuras | ED/JUR/SOP | PV |
| GN-4 Venta pública | GN-0–3 aprobados, facturación y pasarela real autorizadas, devoluciones y PQR reales, piloto y autorización explícita | DIR/FIN/JUR | PV |
| GN-5 Fase 2 y Conecta | Clasificación rutas y nuevas finalidades/contratos y pruebas por alcance | DIR/PED/JUR/DAT | PV |

No forzar apertura comercial para publicar páginas institucionales seguras; una liberación informativa puede adelantarse únicamente si sus propios tratamientos de datos, publicidad y canales cumplen. GN-4 no se autoriza por porcentaje agregado. Un P0 aplicable fallido bloquea su operación. Un C/P0 con supuesto indeterminado bloquea la activación de esa actividad, no necesariamente el resto del portal. Las excepciones no pueden dispensar obligaciones legales.

### 9.1. Trazabilidad a KH-13 y KH-11

| Bloque | Insumo de matriz | Entregable/gate |
|---|---|---|
| KH-13.0 | Inventario operador, fuentes, tratamientos, ofertas y evidencias reales | GN-0, decisiones aplicabilidad |
| KH-13.1 | Modelo de política, versión, caso y aceptación | Contrato lógico y físico aprobado |
| KH-13.2–3 | AY compras, cuenta, soporte y acompañamiento | Artículos contrastados con SOP y UI |
| KH-13.4–5 | CF-01–12, consentimiento, registros | GN-1/2; versiones y pruebas NC |
| KH-13.6–7 | Narrativa, autoría, educación, Studio | Verificación de afirmaciones y licencias |
| KH-13.8–9 | Accesibilidad, privacidad, PQR y reloj legal | NC-07/15/20; soporte efectivo |
| KH-13.10–11 | Inventario L0 y aceptación | GN-3/4 |
| KH-13.12 | Ayuda IA | DAT-16; evaluación de riesgo, fuente y autorización |
| KH-11.10-R1 | R1-02–06, 07, 09, 11–14 | NC-08/13/18/22, evidencias de prestación y finanzas |
| Fase 2 | TAX-01 y AY-36–41 | EDU-03, COM-12, DAT-17, GN-5 |

### 9.2. Registro de decisiones críticas pendientes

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

## 10. Seguimiento, evidencias y mantenimiento

- Mantener un registro de cumplimiento con una fila por obligación y ámbito/oferta. Incluir versión de fuente, fecha de última revisión, aplicabilidad, estado, dueño, control, evidencia, fecha de prueba y próxima revisión. Guardar evidencias privadas en repositorio seguro, no en Markdown público.
- Revisar cambios normativos antes de lanzar nuevos tipos de servicios, cambiar operadores/proveedores, incorporar menores, IA, marketplace o nuevos territorios. Revisión periódica trimestral propuesta, y extraordinaria por cambio normativo o incidente. La frecuencia es compromiso interno, no plazo universal legal.
- Incorporar gate editorial/jurídico en `validation-policy.yaml` como propuesta: si cambia compra, entrega, permisos, tratamiento, reconocimiento o publicidad, exigir actualización CF/AY, prueba y aprobación. No aprobar automáticamente mediante IA.
- Métricas: P0 aplicables verificados / P0 aplicables (con NA motivados); PQR y reclamos vencidos; devoluciones efectivamente conciliadas dentro de término; autorizaciones recuperables; incidencias de acceso; políticas vencidas; barreras críticas; porcentaje de ofertas clasificadas. No confundir métricas con certificación.

## 11. Fuentes oficiales y referencias de trabajo

Consulta: 2026-12-06. Las referencias que siguen son accesibles o aparecieron en resultados institucionales. Se consultaron extractos de compilaciones y resultados de búsqueda, no se certifica revisión integral de cada artículo o circular. Validar texto consolidado, modificaciones posteriores, sentencias y vigencia antes de aprobación. Para normas de especialidad o ámbito tributario se requiere revisión adicional del caso real. No se reproducen textos completos. Las claves N se usan en toda la matriz.

| Código | Fuente y ubicación | Uso |
|---|---|---|
| N01 | [Ley 1480 de 2011, Estatuto del Consumidor — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=44306), [compilación Procuraduría](https://apps.procuraduria.gov.co/normograma/compilacion/docs/ley_1480_2011.htm) | arts. 5–11, 23, 26, 29–33, 37, 42–44, 47, 50, 51, 53, 58; leer con N02/N04 |
| N02 | [Ley 2439 de 2024 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=257116), [compilación Superservicios](https://normograma.superservicios.gov.co/NORMOGRAMA/compilacion/docs/ley_2439_2024.htm) | arts. 3 y 4, retracto y PQR/entrega; no usar textos históricos de 30 días sin reconciliar |
| N03 | [Decreto 1499 de 2014 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=58936), compilado en N08 | Ventas a distancia y sujetos |
| N04 | [Corte Constitucional, Sentencia C-192 de 2026](https://www.corteconstitucional.gov.co/relatoria/2026/C-192-26.htm) | Exequibilidad condicionada: devolución por retracto de 15 días calendario para modalidades del art. 47 |
| N05 | [Ley 527 de 1999 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=4276) | mensajes de datos, integridad, firma cuando corresponda y conservación; no toda aceptación requiere firma digital certificada |
| N06 | [Decreto 587 de 2016 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=69037) | reversión de pagos, compilado en Decreto 1074 |
| N07 | [Ley 1581 de 2012 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981), [Cancillería](https://www.cancilleria.gov.co/normograma/compilacion/docs/ley_1581_2012.htm) | principios, datos sensibles/menores, autorización, derechos, consultas/reclamos, deberes y transferencia |
| N08 | [Decreto 1074 de 2015 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=76608) | capítulos 25,26 de protección de datos; reglamentación comercial aplicable |
| N09 | [SIC — buscador normativo y circulares](https://sedeelectronica.sic.gov.co/transparencia/normativa/circular-externa) | Circular Única Título V y modificaciones: verificar reporte, mecanismo y plazo de incidentes aplicables; extracto indexado de versión 29-09-2022 requiere contraste vigente |
| N10 | [Decreto 90 de 2018 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=85039) | ámbito RNBD y umbral, modifica N08 |
| N11 | [Ley 2300 de 2023 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=213990) | contacto comercial/publicitario, canales y baja; verificar RNE y alcance actual |
| N12 | [SIC — Circular Externa 2 de 2024, índice normativo](https://sedeelectronica.sic.gov.co/transparencia/normativa/busqueda-de-normas/entidad?combine=&field_clasificacion_target_id=178&field_fecha_publicacion_value=&page=48) | lineamientos sobre tratamiento de datos personales en sistemas IA; revisar instrucciones completas y posteriores |
| N13 | [Decreto 1075 de 2015 — Cancillería, parte 47](https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/decreto_1075_2015_pr047.htm), [parte 46](https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/decreto_1075_2015_pr046.htm) | art. 2.6.6.8, educación informal; ETDH y autorizaciones |
| N14 | [MEN — glosario Observatorio Laboral](https://ole.mineducacion.gov.co/portal/secciones/Estudios-y-documentos/Glosario/) y [SNIES FAQ](https://snies.mineducacion.gov.co/portal/AYUDA/Preguntas-Frecuentes/) | interpretación orientativa de duración y constancia; prevalece norma |
| N15 | [Ley 23 de 1982 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=3431) | derechos de autor, revisar texto modificado |
| N16 | [Comunidad Andina — Decisión 351 de 1993](https://www.comunidadandina.org/StaticFiles/DocOf/DEC351.pdf) | régimen común de derechos de autor; referencia al régimen, revisar texto íntegro en validación jurídica |
| N17 | [Ley 1450 de 2011](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=43101), [Ley 1955 de 2019](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=93970) | modificaciones art. 183 Ley 23, contratos y registro |
| N18 | [Ley 1618 de 2013 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=52081) | inclusión y acceso a información; aplicabilidad concreta |
| N19 | [W3C — WCAG 2, resumen en español](https://www.w3.org/WAI/standards-guidelines/wcag/es) | estándar técnico voluntario propuesto WCAG 2.2 AA; consultar criterios completos antes de auditar |
| N20 | [DIAN — obligados a facturar](https://www.dian.gov.co/impuestos/sociedades/Paginas/obligadosfacturar.aspx), [preguntas numeración](https://micrositios.dian.gov.co/sistema-de-facturacion-electronica/numeracion-de-facturacion-preguntas-frecuentes/) | ET 615,616-1,616-2 y régimen real; obligaciones registrales/tributarias adicionales por verificar |
| N21 | [Decreto 442 de 2023 — DIAN](https://normograma.dian.gov.co/dian/compilacion/docs/decreto_0442_2023.htm), [Concepto DIAN 5480 de 2025](https://normograma.dian.gov.co/dian/compilacion/docs/oficio_dian_5480_2025.htm) | facturación en plataformas y vendedor efectivo; verificar regulación vigente de facturación |
| N22 | [Alcaldía de Ibagué — creación y operación de empresas](https://www.ibague.gov.co/portal/seccion/tramites/creacion-operacion-de-empresas/), [portal tributario y estatuto de rentas](https://ibague.gov.co/portal/seccion/contenido/index.php?cnt=286&type=3) | ICA y registro territorial; aplicar acuerdos y calendarios vigentes según régimen |

**Fuentes internas:** WP-IC-001 v0.1.0; BM-IC-001 v0.1.0; MMC-IC-001 v0.1.0 (CF-01–12, POL-01–25, TAX-01, AY-36–41); ADR-009 v0.2.0 y actas KH-11 (políticas piloto DP-006–011); revisión correctiva KH-11.10-R1. Los hallazgos de auditoría previos justifican pruebas, no constituyen confirmación de que las correcciones estén pendientes hoy; reconciliar el servidor y commits efectivos.

## 12. Cierre y control de versiones

| Versión | Fecha | Cambio | Estado |
|---|---|---|---|
| 0.1.0 | 2026-12-06 | Matriz inicial de obligaciones, políticas, controles, pruebas y decisiones, reconciliada con TAX-01 | Propuesto |

No se modificaron repositorios ni se ejecutaron pruebas. No se ha aprobado ninguna política legal ni se ha identificado formalmente al operador. La autorización de venta pública requiere completar GN-0–4 con evidencia; fase 2 y Conecta tienen su propia condición GN-5. El ADR-011 deberá traducir los controles a modelos y contratos concretos sin convertir propuestas en declaraciones de cumplimiento.
