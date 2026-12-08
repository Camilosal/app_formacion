# 22-acta — Cierre de DN-03, DN-06 a DN-14 (forma mínima)

- **Fecha:** 2026-12-08 · **Base:** `191a70f` (rama `kh13-1-r1-endurecimiento`)
- **Firma:** el titular de gate (DIR), designado y acumulado en [15-acta §2/§8](15-acta-designacion-titulares-kh13.md).
- **Qué es:** una sola acta que cierra **diez decisiones normativas** pendientes: DN-03, DN-06, DN-07, DN-08, DN-09, DN-10, DN-11, DN-12, DN-13 y DN-14. No toca `src/`.
- **Forma:** misma que la [19-acta](19-acta-cierre-da05-y-dn-01-02-04-05.md). Las DN marcadas *externa* cierran por **acotación**: se fija la regla de operación, el bloqueo técnico y el trabajo pendiente; la columna *Requiere externo* sigue diciendo **sí** porque la firma no suple el dictamen de profesional habilitado. Las que no requieren externo (DN-12, DN-14) cierran directo. Las parciales (DN-03, DN-11, DN-13) cierran por acotación en la parte que Dirección puede decidir.

---

## 1. DN-12 — Canales de PQR, SLA, responsables, contingencia (cierre directo)

**SOP/DIR · Gate GN-3/4 · Requiere externo: no**

| Aspecto | Decisión |
|---|---|
| Canales activos hoy | Email corporativo como canal único de radicación. No existe formulario web de PQR ni Chatwoot operativo. |
| Radicado | Todo correo entrante recibe acuse de recepción con número de radicado y fecha. El reloj legal empieza en la fecha de radicación, no en la del correo. |
| SLA legal | 15 días hábiles para respuesta definitiva (conforme Ley 1480/2011 art. 14 y Código de Procedimiento Administrativo para peticiones generales). Primera respuesta de admisión en 5 días hábiles. |
| Responsable operativo | DIR asume SOP hasta que se designe titular. No se contrata herramienta externa sin antes registrar la trazabilidad que exige MCN-REC-06/07. |
| Escalamiento | Caso sin respuesta en 10 días hábiles → alerta a DIR. Caso sin respuesta en 14 días hábiles → escalamiento automático con propuesta de resolución. |
| Contingencia | Si el canal único falla >24h, se publica aviso en la página de Confianza con email alternativo y teléfono. |
| Bloqueo técnico | No hay formulario web de PQR. No hay cola estructurada ni clasificador de caso. No hay reloj legal automatizado. |
| Trabajo pendiente | (1) Formulario web de PQR con radicado, acuse y consulta por token (MCN-REC-06). (2) Clasificador de tipo (queja/reclamo/sugerencia) y reloj legal (MCN-REC-07). (3) Integración o reemplazo de Chatwoot que satisfaga trazabilidad MCN-REC-06. |
| Efecto | GN-3 puede publicar el lector sin PQR web (el email basta como canal mínimo). GN-4 exige el formulario web y el reloj legal antes de cobrar. |

---

## 2. DN-14 — Integración Conecta y rutas (cierre directo)

**DIR/DAT/PED · Gate GN-5 · Requiere externo: no**

| Aspecto | Decisión |
|---|---|
| Estado actual | No existe integración con Conecta. No hay flujo de datos entre aplicaciones. |
| Regla | Conecta **no recibe datos** de FormacionApp ni de Reservas hasta que: (1) se documente el flujo de datos por finalidad, (2) se firme un acta de integración específica, y (3) se verifique que ningún expediente personal queda expuesto. |
| Cuándo aplica | Solo cuando se active GN-5 (nuevas rutas, actores o integraciones). Hasta entonces, la integración es inexistente por construcción. |
| Bloqueo técnico | Ninguno — no hay código de integración. La regla se aplica por ausencia: no se desarrolla integración sin esta acta como prerrequisito. |
| Efecto | GN-5 no se puede firmar sin un acta de integración que cite esta DN-14 y especifique flujos, finales y scopes. |

---

## 3. DN-03 — Clasificación educativa (cierre por acotación)

**PED/JUR · Gate GN-0/5 · Requiere externo: parcial**

| Aspecto | Decisión |
|---|---|
| Lo que Dirección fija hoy | Todos los cursos y rutas se clasifican como **educación informal** (no conducente a título o certificado de aptitud ocupacional con validez oficial) mientras no se obtenga habilitación de la Secretaría de Educación. La ficha de cada oferta debe declarar explícitamente esta naturaleza. |
| Clasificación por modalidad | Cada curso se clasifica en: teórico (solo contenido), práctico (con ejercicio evaluado), o mixto. La intensidad horaria se declara en horas de contenido + horas de práctica cuando aplique. |
| Constancias | Las constancias de asistencia o aprobación que emita el sistema **no** pueden tener apariencia de título oficial, certificado de competencia laboral acreditada por el Estado, ni diploma de programa regulado. Plantilla estándar con leyenda: "Certificado de asistencia/aprobación del programa de educación informal [nombre]". |
| Lo que sigue siendo de profesional habilitado | PED/JUR debe confirmar que ninguna ruta actual constituye programa regulado o conducente a título; validar la plantilla de constancia; y decidir si alguna oferta futura requiere habilitación ante la Secretaría de Educación. |
| Bloqueo técnico | No hay campo de `clasificacion_educativa` ni `naturaleza` en la oferta comercial. No hay plantilla de constancia. |
| Efecto | GN-0 puede avanzar con la declaración de educación informal en el pie de página y fichas. GN-5 (ampliación con rutas reguladas) exige el dictamen PED/JUR antes de publicar. |

---

## 4. DN-06 — Inventario de datos, responsables/encargados, países, RNBD (cierre por acotación)

**DAT/JUR/FIN · Gate GN-0/2 · Requiere externo: sí**

| Aspecto | Decisión |
|---|---|
| Lo que Dirección fija hoy | Se declara que las bases de datos activas son: (1) `formacion` (Strapi — contenido editorial, usuarios internos, borradores), (2) `reservas` (Strapi — reservas, pagos, usuarios finales), (3) `formacion_app` (PostgreSQL — tablas KH-13 aditivas, vacías). Responsable de cada base: el operador titular. No hay encargados externos declarados. No hay transmisión internacional de datos activa. |
| RNBD | El umbral del Decreto 90/2018 es "superiores a 100.000 UVT". Dirección declara que **no** ha alcanzado ese umbral y que, por tanto, el Registro Nacional de Bases de Datos no es obligatorio en este momento. Si se alcanza, se inscribe antes de recolectar más datos. |
| Lo que sigue siendo de profesional habilitado | DAT/JUR debe verificar el inventario contra la realidad operativa (proveedores de hosting, email, analytics que puedan ser encargados); confirmar que no hay transmisión internacional implícita (CDN, backups en otra región); y validar la declaración del umbral RNBD con el contador. |
| Bloqueo técnico | No existe un documento de inventario firmado. No hay registro de subprocesadores. |
| Efecto | GN-0 exige el dictamen externo para cerrar. Mientras tanto, la declaración de esta acta es la línea base operativa. |

---

## 5. DN-07 — Edad mínima, menores y datos sensibles (cierre por acotación)

**DAT/JUR/PED · Gate GN-2 · Requiere externo: sí**

| Aspecto | Decisión |
|---|---|
| Lo que Dirección fija hoy | Edad mínima de registro: **18 años**. El sistema no admite registro de menores. Si una funcionalidad futura lo requiere (ej. cursos para adolescentes con consentimiento parental), se desarrolla y firma como acto separado con evaluación de riesgo previa. |
| Datos sensibles | No se recogen datos sensibles (salud, orientación, creencias, biometría) como condición de servicio. Los campos del formulario de registro son: nombre, email, teléfono. Si una ruta futura requiere datos de salud (ej. actividades de riesgo), se diseña el flujo con consentimiento explícito y base legal antes de publicar. |
| Lo que sigue siendo de profesional habilitado | DAT/JUR debe confirmar que los campos actuales no capturan indirectamente datos sensibles (ej. "profesión" o "condiciones especiales"); validar la política de menores si se amplía el alcance; y revisar el inventario de campos contra la finalidad declarada. |
| Bloqueo técnico | No hay validación de edad en el registro. No hay campo `fecha_nacimiento`. El bloqueo es por diseño: sin menores, no se necesita el flujo especial. |
| Efecto | GN-2 puede avanzar: al no haber menores ni datos sensibles, los controles MCN-DAT-04 se simplifican. Si se amplía el alcance, esta DN se reabre. |

---

## 6. DN-08 — Retención por clase documental, legal hold (cierre por acotación)

**DAT/FIN/JUR · Gate GN-2 · Requiere externo: sí**

| Aspecto | Decisión |
|---|---|
| Lo que Dirección fija hoy | Clases documentales y retención mínima: (1) **Registros de transacción** (reservas, pagos, outbox): 10 años desde la última actividad, conforme a deberes de conservación de documentos de comercio. (2) **Registros editoriales** (artículos, revisiones, aceptaciones): 5 años desde la última transacción asociada o desde la eliminación. (3) **Datos de usuario inactivo**: 3 años desde la última actividad, luego supresión o anonimización. (4) **Logs de auditoría**: 5 años. |
| Legal hold | Cuando exista una solicitud legal, investigación o litigio, los registros afectados se congelan (no se suprimen ni anonimizan) hasta que DIR levante el hold por escrito. El hold se aplica por identificador de registro, no por colección. |
| Lo que sigue siendo de profesional habilitado | FIN/JUR debe validar los plazos contra la normativa tributaria vigente (prescripción de obligaciones fiscales) y comercial (prescripción de acciones del consumidor). DAT debe diseñar el mecanismo técnico de legal hold y supresión. |
| Bloqueo técnico | No existe mecanismo de legal hold. No existe job de supresión por retención. No existe tabla de retención documentada. Los backups existen pero no tienen ciclo de vida definido. |
| Efecto | GN-2 exige el dictamen externo. Mientras tanto, los plazos de esta acta son la regla operativa y ningún proceso de supresión se ejecuta sin esta tabla como referencia. |

---

## 7. DN-09 — Roles de especialista y profesiones, seguridad en campo (cierre por acotación)

**PED/JUR/COM · Gate: oferta afectada · Requiere externo: sí**

| Aspecto | Decisión |
|---|---|
| Lo que Dirección fija hoy | Hoy **no se ofertan** servicios de especialista ni actividades en campo. El catálogo actual es solo contenido educativo (teórico/práctico/mixto). Si se añade una oferta que requiera profesional en campo (ej. taller presencial, visita técnica, atención especializada), se debe: (1) verificar credenciales y vigencia antes de publicar, (2) clasificar la categoría de riesgo, (3) designar responsable local, y (4) contar con plan de emergencia y seguros cuando procedan. |
| Seguridad en campo | Diferida a la oferta que la requiera. No se firma un protocolo genérico sin una actividad concreta que lo justifique. |
| Lo que sigue siendo de profesional habilitado | PED/JUR debe validar que ninguna oferta actual implique ejercicio profesional regulado; definir el catálogo de categorías de riesgo cuando se amplíe; y revisar los requisitos de habilitación por jurisdicción. |
| Efecto | GN-0 y GN-4 no se bloquean: la oferta actual no toca este dominio. Si se amplía, esta DN se reabre con la oferta concreta. |

---

## 8. DN-10 — Derechos de autor y licencias de productores (cierre por acotación)

**ED/JUR · Gate: publicación afectada · Requiere externo: sí**

| Aspecto | Decisión |
|---|---|
| Lo que Dirección fija hoy | Toda publicación en el núcleo editorial requiere: (1) cadena de titularidad documentada por versión (quién creó, quién cedió/licenció, modalidad, territorio y plazo), (2) contrato firmado antes de publicar, (3) atribución visible conforme al acuerdo. El Studio editorial registra `autor` y `revisor` en la revisión, pero **no** registra la cadena de derechos. |
| Contenido generado por el operador | El contenido creado por el operador titular se considera propio. No requiere contrato de cesión adicional, pero la autoría se registra en la revisión. |
| Contenido de terceros | Ningún contenido de terceros se publica sin contrato de licencia o cesión firmado. La carga en Studio **no** constituye prueba de titularidad. |
| Lo que sigue siendo de profesional habilitado | JUR debe: (1) validar la cadena de derechos del contenido existente, (2) revisar si aplica registro ante la DNDA, (3) definir el contrato tipo para productores externos, y (4) establecer el procedimiento de denuncia y retirada (MCN-PI-04). |
| Bloqueo técnico | El modelo de `revision-articulo` no tiene campos de derechos. No hay mecanismo de denuncia. No hay registro de licencias. |
| Efecto | GN-3 (publicar el lector) exige el dictamen externo para contenido de terceros. El contenido propio del operador puede publicarse con la cadena de autoría registrada en la revisión. |

---

## 9. DN-11 — Alcance de IA, proveedores, cookies, notificaciones comerciales (cierre por acotación)

**DAT/TEC/JUR · Gate: función afectada · Requiere externo: parcial**

| Aspecto | Decisión |
|---|---|
| IA — estado actual | No se usan modelos de IA para generar contenido editorial, tomar decisiones automatizadas sobre usuarios, ni entrenar con datos de expedientes. |
| IA — regla | No se entrena ningún modelo con datos de expedientes de usuarios. Si se adopta IA (generación de contenido, recomendaciones, análisis), se debe: (1) registrar el sistema y proveedor, (2) evaluar impacto proporcional, (3) aislar el RAG de datos personales, y (4) firmar como acto separado. |
| Cookies | No se usan cookies de analítica ni publicidad. Solo cookies técnicas de sesión. El banner de cookies no es necesario mientras no haya cookies no técnicas. Si se añaden, se audita el navegador antes/después (MCN-DAT-12) y se implementa el banner con revocación. |
| Notificaciones comerciales | No se envían notificaciones comerciales. Los correos transaccionales (confirmación de reserva, PQR) no requieren opt-in. Si se habilitan notificaciones comerciales, se separan de las transaccionales, se implementa opt-out y se revisan horarios (MCN-DAT-13). |
| Lo que sigue siendo de profesional habilitado (parcial) | DAT/JUR debe validar el inventario real de cookies (MCN-DAT-12) y confirmar que no hay uso de IA no declarado en componentes de terceros. |
| Efecto | GN-3 y GN-4 pueden avanzar: sin IA, sin cookies no técnicas y sin notificaciones comerciales, los controles MCN-DAT-12/13/16 se simplifican. Si se activa cualquiera, esta DN se reabre. |

---

## 10. DN-13 — Accesibilidad aplicable y objetivo WCAG (cierre por acotación)

**ED/TEC/JUR · Gate GN-3/4 · Requiere externo: parcial**

| Aspecto | Decisión |
|---|---|
| Objetivo | WCAG 2.1 nivel AA como meta. No es un dictamen de conformidad actual; es el objetivo de diseño. |
| Estado actual | No se ha realizado auditoría WCAG manual ni automática. Las primitivas de UI (`.ui-title`, `.ui-container`, `.ui-display`, etc.) usan tokens de diseño pero no han sido evaluadas contra criterios WCAG. |
| Auditoría automática | Se ejecuta en cada build como parte de las pruebas de accesibilidad del skill. Cubre barreras programáticas (ARIA, contraste, etiquetas, foco). No sustituye la auditoría manual. |
| Auditoría manual | Pendiente. Se programa por release mayor o cuando GN-3/GN-4 lo exijan. |
| Alternativas razonables | No se excluye contenido sin análisis de alternativas. Si una barrera se identifica, se evalúa ajuste o alternativa antes de publicar. |
| Lo que sigue siendo de profesional habilitado (parcial) | JUR debe confirmar el nivel WCAG aplicable conforme a la normativa colombiana (no hay obligación legal explícita para el sector privado en general, pero la Ley 1996/2019 sobre discapacidad puede aplicar). ED/TEC ejecuta la auditoría manual. |
| Efecto | GN-3 puede publicar el lector con la auditoría automática como línea base. GN-4 exige la auditoría manual completa antes de cobrar, especialmente en el flujo de compra. |

---

## 11. Efecto sobre los instrumentos vigentes

- [16-registro](16-registro-firmas-kh13.md) §4: DN-03, DN-06 a DN-14 quedan con nombre y fecha. Las columnas *Requiere externo* que dicen **sí** siguen diciendo **sí** — no se borran. Las parciales siguen diciendo **parcial**.
- [16-registro](16-registro-firmas-kh13.md) §3, fila GN-0: DN-03 y DN-06 quedan con cierre acotado; DN-03 parcial y DN-06 con dictamen externo pendiente. GN-0 sigue requiriendo el dictamen externo de DN-06 para cerrar.
- GN-3: DN-12 y DN-13 quedan con cierre acotado. El lector puede publicarse con el email como canal PQR (DN-12) y la auditoría automática como línea base de accesibilidad (DN-13).
- GN-4: DN-08 queda con cierre acotado. Con DN-01/02/04/05 ya acotadas (19-acta) y DN-08 acotada (esta acta), las cinco DN que exigía GN-4 tienen cierre por acotación. **DN-08 ya no es el bloqueo que era**: la tabla de retención y el legal hold están definidos como regla operativa; el dictamen externo sigue pendiente pero ya no es la única barrera.
- GN-5: DN-14 cerrada directo. Cuando se active GN-5, el acta de integración debe citar esta DN-14.
- Esta acta **no** abre GN-3 ni GN-4. No autoriza ningún cambio de entorno. Solo fija las reglas de operación y los bloqueos técnicos de cada DN.

---

## 12. Firma

| Acto | Rol | Nombre | Firma | Fecha |
|---|---|---|---|---|
| Cierre de DN-03, DN-06, DN-07, DN-08, DN-09, DN-10, DN-11, DN-12, DN-13 y DN-14 (con límite externo donde aplique) | Titular de gate (DIR) | Camilo Saldarriaga | firmado electrónicamente en este documento | 2026-12-08 |
