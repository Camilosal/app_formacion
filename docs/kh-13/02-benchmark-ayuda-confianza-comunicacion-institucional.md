# Benchmark internacional, colombiano y local de centros de ayuda, confianza y comunicación institucional

**Iwagé Conocimiento — KH-13 | BM-IC-001 | Versión 0.1.0 | 6 de diciembre de 2026**

Estado: propuesto, pendiente de revisión y aprobación. Documento de investigación aplicada para ADR-011 y KH-13. Complementa el White Paper de Identidad WP-IC-001; no sustituye la matriz jurídica ni autoriza publicación, contratación o cambios de código.


> **Nota de centralización documental (2026-12-06):** copia de la versión de origen 0.1.0, con ajuste de referencias editoriales y ubicación para KH-13. ADR-010/KH-12 conservan su significado de rutas aplicadas; ADR-011/KH-13 corresponden a la capa editorial. Esta edición de organización no aprueba decisiones técnicas, políticas ni gates. Véase [CHANGELOG.md](CHANGELOG.md).

## 1. Resumen ejecutivo

Iwagé Conocimiento requiere una infraestructura editorial que acompañe a su infraestructura funcional. La comparación de once referentes — cuatro internacionales, cuatro colombianos y tres locales — permite formular un modelo de tres centros conectados: Ayuda, Confianza y Nosotros. Se incorpora también Nataima como lente territorial del caso nacional AGROSAVIA, sin contarlo como organización independiente.

La recomendación central es **combinar prácticas, no copiar un portal completo**. Coursera y edX ofrecen patrones para conectar adquisiciones, ayuda y condiciones; MoodleDocs aporta documentación por rol y versión; OpenLearn muestra cómo explicar acceso abierto, licencias y accesibilidad; Platzi conecta comunidad, adquisición y soporte en español; SENA y Uniandes ofrecen referencias para atención y procedimientos educativos; AGROSAVIA conecta conocimiento, transferencia y territorio. Universidad de Ibagué, Universidad del Tolima y Cámara de Comercio de Ibagué muestran formas locales de identificar al operador, orientar trámites, comunicar propósito y facilitar atención.

El diferenciador propuesto para Iwagé es articular estas prácticas con el ciclo conocimiento adquirido–conocimiento aplicado: entender, adquirir, utilizar, recibir acompañamiento, implementar, evaluar y compartir, con responsabilidades claras y canales de atención verificables. Ni el volumen de FAQ ni las declaraciones institucionales sustituyen el funcionamiento efectivo.

## 2. Objetivos y alcance

- Identificar prácticas públicas de orientación al usuario, atención, condiciones comerciales, privacidad, calidad, comunicación institucional y mantenimiento documental.
- Analizar su pertinencia para recursos autónomos, licencias, talleres, acompañamientos, proyectos, comunidad y roles de Studio.
- Definir patrones transferibles, riesgos de imitación, requisitos del MVP editorial y criterios de aceptación.
- Servir de insumo para la matriz maestra de contenidos, matriz normativa, ADR-011 y plan KH-13.

Ámbito local: Ibagué y Tolima. El estudio no es un censo del mercado ni un ranking de calidad educativa. No evalúa precios, satisfacción comparada, disponibilidad real de soporte, conversión, cumplimiento jurídico ni tiempos de respuesta. No se hicieron compras, registros, pruebas de accesibilidad de extremo a extremo, entrevistas ni mediciones de tráfico. Las fuentes corresponden a páginas oficiales y documentación pública recuperada al corte del estudio; las páginas dinámicas parcialmente accesibles se identifican como tales.

### 2.1. Preguntas de investigación

| Pregunta | Resultado buscado |
|---|---|
| ¿Cómo se encuentra una respuesta? | Navegación por intención, rol, búsqueda y ayuda contextual. |
| ¿Cómo se resuelve una incidencia? | Autoservicio, escalamiento, canal oficial y trazabilidad. |
| ¿Cómo se conocen los derechos? | Condiciones claras, política canónica, alcance y procedimientos. |
| ¿Cómo se construye confianza? | Identidad del responsable, datos, límites, calidad y evidencia. |
| ¿Cómo se comunica la identidad? | Propósito, origen, metodología, personas, territorio y futuro. |
| ¿Cómo se mantiene vigente la información? | Versionamiento, responsabilidad editorial, revisión por cambios. |

## 3. Método y escala de evidencia

Muestreo intencional por complementariedad: plataformas educativas comerciales, documentación técnica, oferta abierta, formación pública, educación continua, transferencia agropecuaria y atención territorial. La elección no presupone superioridad de una organización.

Se revisan tres dimensiones principales (A: ayuda; C: confianza; I: identidad) y tres transversales (V: vigencia editorial observable; R: orientación por rol o recorrido; E: conexión con soporte o acción). La evidencia se registra mediante IDs de fuente en cada ficha y en la matriz. Escala descriptiva:

- **2:** evidencia explícita de la práctica en página oficial recuperada.
- **1:** evidencia parcial, indirecta o de alcance limitado; requiere mayor revisión.
- **—:** no evaluado o no localizado en la muestra, nunca prueba de inexistencia.

No se suman puntajes: los modelos y propósitos institucionales son distintos. Una política publicada evidencia comunicación, no cumplimiento. Un portal de entidad pública tiene obligaciones que no se trasladan automáticamente a una plataforma privada. Cada recomendación es una inferencia de diseño, no un resultado observado en Iwagé.

```mermaid
flowchart LR
 A[Fuentes oficiales] --> B[Fichas de referentes]
 B --> C[Matriz de prácticas]
 C --> D[Adaptación al contexto Iwagé]
 D --> E[Requisitos KH-13]
 E --> F[Validación en staging y gate editorial]
```

## 4. Referentes internacionales

### INT-01. Coursera — ayuda por recorrido de aprendizaje y condiciones comerciales

**Evidencia.** El Learner Help Center presenta orientación sobre experiencia de aprendizaje y condiciones de programas; su acceso dinámico fue parcialmente recuperable. Los términos remiten al centro de ayuda para procedimientos de retiro y vinculan condiciones de programas y conducta académica. Existe aviso de privacidad separado y una página institucional que explica el origen y propósito de ampliar acceso al aprendizaje. [F01–F04]

**Transferencia:** conectar la ficha de una oferta, el checkout, la biblioteca y el estado del pago con la ayuda correspondiente. Separar documento contractual y explicación operativa. La página de identidad debe explicar qué problema resuelve el Hub, no únicamente mostrar su catálogo.

**No copiar:** términos de otra jurisdicción, suscripciones, certificados o políticas de reembolso de cursos ajenos. Iwagé vende unidades de conocimiento de diversa naturaleza y derechos consumibles; cada modalidad necesita condiciones propias.

**Prueba sugerida:** desde una adquisición pendiente, el usuario encuentra orientación y canal de reclamación sin duplicar pago; desde el documento legal llega al procedimiento aplicable.

### INT-02. edX — integridad, modalidades de acceso y explicación de condiciones

**Evidencia.** Los términos incorporan privacidad y código de honor, y remiten al centro de ayuda para devoluciones. Artículos en español distinguen acceso gratuito y de pago, describen el pago y explican la conducta académica. La página institucional comunica su propósito educativo. El índice general de ayuda en español no pudo recuperarse íntegramente; se utilizaron artículos específicos. [F05–F09]

**Transferencia:** fichas comparativas de qué incluye cada oferta y qué reconocimiento otorga; glosario de licencia, acceso, constancia, insignia y competencia; código de conducta vinculado a situaciones reales de comunidad y evaluación.

**No copiar:** equivalencias académicas, condiciones de programas universitarios ni períodos de devolución internacionales. No denominar verificado u oficial a un reconocimiento sin fundamento.

**Prueba sugerida:** el usuario distingue un recurso descargable, curso, taller y paquete con sesiones; puede explicar qué obtiene y qué no obtiene antes de confirmar una compra.

### INT-03. MoodleDocs — documentación por versión, rol y tarea

**Evidencia.** La portada de MoodleDocs 5.3 ofrece acceso a otras versiones, historial, guías rápidas docentes y administrativas, gestión de cursos, actividades, novedades y orientaciones móviles. Incluye enlaces de privacidad y accesibilidad. El sitio documenta una plataforma configurable, no una única operación comercial. [F10–F11]

**Transferencia:** artículo con versión funcional aplicable, rol, pantalla, prerrequisitos y resultado esperado; rutas rápidas para autores, curadores, facilitadores y especialistas; changelog y revisión automática cuando cambia la interfaz.

**No copiar:** estructura de administración de servidores en el centro público, wiki sin aprobación o duplicación de todas las versiones de cada artículo. Publicar la versión vigente y conservar las anteriores cuando sean necesarias.

**Prueba sugerida:** un cambio de Studio activa revisión de sus artículos; usuarios sin rol no obtienen información privada ni pueden ejecutar operaciones por conocer una URL.

### INT-04. OpenLearn (Open University) — acceso abierto, límites y accesibilidad

**Evidencia.** La sección institucional presenta el aprendizaje gratuito de OpenLearn. Sus FAQ explican relación con estudios universitarios, uso y licencias de contenidos. La declaración de accesibilidad especifica alcance y mecanismos de queja. [F12–F14]

**Transferencia:** explicar los recursos abiertos y comerciales sin ambigüedad, sus permisos y límites; ofrecer declaración de accesibilidad basada en pruebas, alternativas de formato y contacto para barreras; situar el aprendizaje autónomo como entrada a procesos más amplios.

**No copiar:** carácter gratuito universal, licencia de terceros ni relación con titulaciones universitarias. Iwagé determinará la licencia recurso por recurso.

**Prueba sugerida:** una persona con conectividad limitada entiende qué puede descargar y qué requiere acceso en línea; la licencia aparece en la ficha y no solo en un documento general.

## 5. Referentes colombianos

### COL-01. Platzi — comunidad, autoservicio y soporte comercial en español

**Evidencia.** La página de contacto dirige primero a preguntas frecuentes y presenta un canal de contacto. La página de precios incluye FAQ sobre pagos, acceso y reconocimientos; términos, privacidad y seguridad están en páginas diferenciadas. Sus contenidos institucionales describen comunidad, aprendizaje a distintos ritmos y una misión regional. [F15–F20]

**Transferencia:** conectar información comercial y soporte a la decisión del usuario; vocabulario comprensible, ayuda breve junto al precio y a la adquisición; separar privacidad y seguridad; comunicar la comunidad como parte de la experiencia.

**No copiar:** modelo de suscripción, umbrales de evaluación, plazos comerciales ni afirmaciones de certificación de seguridad. El hecho de que Platzi publique una certificación no habilita a Iwagé para declarar una propia.

**Prueba sugerida:** desde una ficha se conocen las condiciones particulares y se puede acceder a ayuda antes de pagar; la consulta sobre facturación llega al operador adecuado.

### COL-02. SENA / SOFIA Plus — ayuda por rol, procedimientos y atención institucional

**Evidencia.** Las FAQ de SOFIA Plus se organizan por rol e incluyen orientación sobre ingreso y recuperación de acceso. El SENA publica identidad misional, sección de transparencia y mecanismos PQRSD; se explican tipos de solicitudes y responsables. [F21–F24]

**Transferencia:** centro de ayuda con vistas por actor (beneficiario, autor, facilitador, especialista, aliado); distinguir orientación técnica, solicitud comercial y petición de datos; identificar canal, responsable y seguimiento de radicado cuando corresponda.

**No copiar:** obligaciones específicas de autoridad pública, trámites de matrícula oficial, lenguaje de aspirantes cuando no aplica, ni credenciales de formación profesional integral. La ayuda de un trámite público no equivale a un procedimiento comercial privado.

**Prueba sugerida:** una persona que no puede iniciar sesión encuentra instrucciones públicas y canal alternativo sin necesidad de estar autenticada.

### COL-03. Universidad de los Andes / Educación Continua — claridad de procedimientos y relación institucional

**Evidencia.** El apartado de preguntas frecuentes de Educación Continua contiene temas de inscripción, medios de pago, financiación, descuentos y devoluciones. Existe página de certificados y una sección institucional de historia, misión y símbolos. [F25–F27]

**Transferencia:** agrupar ayuda por etapas del recorrido (antes de adquirir, inscripción, acceso, desarrollo, finalización); explicar cómo solicitar devolución y qué información es necesaria; conectar identidad de educación continua con el proyecto educativo y comunicar reconocimientos con precisión.

**No copiar:** requisitos migratorios o académicos que no correspondan, denominaciones universitarias, políticas particulares de descuentos ni términos de expedición de títulos.

**Prueba sugerida:** el usuario encuentra el procedimiento de reclamación y comprende la naturaleza del reconocimiento antes de adquirir un recurso.

### COL-04. AGROSAVIA — conocimiento, transferencia y capacidades territoriales

**Evidencia.** El portal institucional enlaza centros de investigación, redes de innovación, comunidad científica, biblioteca, productos y servicios, atención al usuario, privacidad y transparencia. La sede Nataima explica su alcance de investigación y transferencia y su relación con Tolima y otras regiones. [F28–F30]

**Transferencia:** comunicar el conocimiento como resultado de investigación y práctica, relacionar recursos con autores, experimentos, territorio y capacidades de aplicación; conectar la biblioteca, el catálogo, la atención y las actividades de campo.

**No copiar:** estatus institucional, mandato público, alcance científico acreditado o resultados de investigación no propios. Una futura colaboración con AGROSAVIA sería una posibilidad por explorar, no una alianza existente.

**Prueba sugerida:** una ficha de conocimiento distingue fundamento documentado, hipótesis, experimentación propia y resultados contrastados; una actividad de campo identifica responsable y contexto.

## 6. Referentes locales — Ibagué y Tolima

### LOC-01. Universidad de Ibagué — identidad regional, privacidad y canal formal

**Evidencia.** La información institucional describe su naturaleza jurídica y orientación regional. Existe política de datos personales que identifica responsabilidad y derechos; el formulario PQRSDF enlaza la política y presenta autorización para el tratamiento. Se localizó el portal de Educación Continua en resultados públicos, pero la apertura íntegra no fue posible; no se atribuyen funciones de su interfaz no verificadas. [F31–F34]

**Transferencia:** explicar origen y propósito territorial sin separar la identidad del responsable real; vincular la privacidad al momento de solicitar soporte; definir responsable de solicitudes de titulares y canal diferenciado de atención.

**No copiar:** naturaleza jurídica universitaria, políticas de estudiantes formales ni declaraciones de acreditación. Adaptar tratamiento de datos al inventario real de Iwagé.

### LOC-02. Universidad del Tolima — transparencia, principios y atención a la ciudadanía

**Evidencia.** Cuenta con página de transparencia, preguntas frecuentes para trámites y admisiones, principios institucionales y documentos de gestión que describen protocolos de atención. [F35–F38]

**Transferencia:** publicar procedimientos organizados por intención y requisitos; distinguir información institucional, atención y reglas; disponer de responsables y mecanismos de revisión de casos.

**No copiar:** índice completo de transparencia de entidades públicas ni obligaciones de publicación de información reservada. Mantener una política proporcional a la naturaleza jurídica del operador Iwagé.

### LOC-03. Cámara de Comercio de Ibagué — formación empresarial, orientación a proveedores y comunidad económica

**Evidencia.** Las FAQ agrupan cuestiones de afiliados, proveedores, capacitación, servicios empresariales y radicación. La página incluye retroalimentación de utilidad y remite a mecanismos de correspondencia. Se publican misión, objetivos de calidad y política de tratamiento de datos. [F39–F42]

**Transferencia:** ayuda para actores económicos, no solo estudiantes; explicar cómo ofrecer una capacidad, presentar una propuesta, solicitar servicio o participar en actividades. Vincular el conocimiento con fortalecimiento de proyectos y futuro directorio de aliados de Conecta. Adoptar evaluación de utilidad por artículo con datos mínimos.

**No copiar:** condiciones de registro mercantil, beneficios de afiliación, tarifas, trámites de cámara ni requisitos de proveedores que no correspondan a Iwagé.

### 6.1. Lente territorial transversal: AGROSAVIA Nataima

Nataima es una unidad del referente COL-04, no un duodécimo competidor independiente. Su comunicación territorial ayuda a formular páginas de la Granja Iwagé y casos de experimentación, con temas, responsables, ubicación general, alcance de la transferencia y resultados documentados. Puede inspirar oportunidades futuras de intercambio en Iwagé Conecta; no demuestra una relación comercial o institucional existente. [F30]

## 7. Matriz comparativa de evidencia pública

| Referente | A | C | I | V | R | E | Patrón distintivo |
|---|---:|---:|---:|---:|---:|---:|---|
| INT-01 Coursera | 1 | 2 | 2 | 1 | 1 | 2 | Ayuda enlazada desde términos y adquisición |
| INT-02 edX | 2 | 2 | 2 | 1 | 1 | 2 | Explicación de modalidades y honor académico |
| INT-03 MoodleDocs | 2 | 1 | 1 | 2 | 2 | 1 | Documentación por versión y tarea |
| INT-04 OpenLearn | 2 | 2 | 2 | 1 | 1 | 2 | Licencias, acceso y declaración de accesibilidad |
| COL-01 Platzi | 2 | 2 | 2 | 1 | 1 | 2 | Ayuda comercial y comunidad en español |
| COL-02 SENA | 2 | 2 | 2 | 1 | 2 | 2 | FAQ por rol y atención institucional |
| COL-03 Uniandes | 2 | 1 | 2 | — | 1 | 2 | Educación continua y devoluciones |
| COL-04 AGROSAVIA | 1 | 2 | 2 | — | 1 | 2 | Transferencia, red científica y territorio |
| LOC-01 Unibagué | 1 | 2 | 2 | 1 | — | 2 | Identidad regional y privacidad en PQRSDF |
| LOC-02 Universidad del Tolima | 2 | 2 | 2 | — | 1 | 2 | Atención, protocolos y transparencia |
| LOC-03 Cámara de Comercio Ibagué | 2 | 2 | 2 | — | 2 | 2 | FAQ de actores y retroalimentación |

Interpretación: A = orientación documental pública; C = políticas/condiciones o privacidad visibles; I = propósito/identidad; V = fecha, historial o versión visible en la muestra; R = segmentación por rol o recorrido; E = enlace a canal de atención o siguiente acción. Los valores 2, 1 y — son niveles de evidencia, no mediciones de calidad. No se presupone que una página con fecha posea un flujo editorial maduro. No se verificó funcionamiento efectivo de formularios ni de servicios de atención.

## 8. Síntesis por dimensión y decisiones transferibles

| Patrón | Referentes | Adaptación propuesta | Evitar |
|---|---|---|---|
| P-01. Ayuda por intención y rol | Moodle, SENA, CCI | Una base canónica con vistas por audiencia y recorrido | Duplicar artículos por rol |
| P-02. Contexto y acción | Coursera, edX, Platzi | Enlace de pantalla a artículo y operación autorizada | Explicar una acción inexistente |
| P-03. Versión y vigencia | Moodle | Relación entre artículo, versión funcional y revisión | Copiar manuales técnicos sin revisión |
| P-04. Diferenciar acceso y reconocimiento | edX, OpenLearn, Uniandes | Fichas y glosario de licencias, derechos y constancias | Confundir asistencia y competencia |
| P-05. Ayuda y escalamiento | Platzi, SENA, CCI | Canal humano, radicado, categoría y seguimiento | Obligar a chat o cuenta para reclamar |
| P-06. Políticas y procedimientos enlazados | Coursera, edX, Uniandes | Política canónica, resumen comprensible y trámite | Divergencia entre FAQ, checkout y norma |
| P-07. Privacidad situada | Unibagué, CCI, Platzi | Avisos por finalidad y permisos verificables | Casillas premarcadas o consentimiento generalizado |
| P-08. Accesibilidad explícita | OpenLearn, Moodle | Declaración basada en evidencia, alternativas y contacto | Declarar WCAG sin auditoría |
| P-09. Origen, misión y metodología | Coursera, Uniandes, Unibagué | Derivar narrativa del White Paper aprobado | Inventar fechas o acreditaciones |
| P-10. Territorio y aplicación | AGROSAVIA, UT, CCI | Casos, prácticas y capacidades con evidencia | Confundir aspiraciones con alianzas existentes |
| P-11. Feedback y mejora | CCI, Moodle | Utilidad, revisión y corrección por incidencia | Medir éxito por visitas únicamente |
| P-12. Seguridad y confianza | Platzi, Coursera | Política, reporte de vulnerabilidad y transparencia IA | Publicar detalles sensibles o garantías absolutas |

## 9. Modelo de experiencia recomendado

```mermaid
flowchart TD
 U[Persona con una necesidad] --> H{Tipo de necesidad}
 H -->|Cómo hacer o resolver| A[Centro de Ayuda]
 H -->|Derechos y condiciones| C[Centro de Confianza]
 H -->|Propósito y método| I[Nosotros]
 A --> S{¿Se resolvió?}
 S -->|Sí| T[Volver a la tarea]
 S -->|No| O[Atención humana y seguimiento]
 C --> P[Política vigente y versión aplicable]
 P --> O
 I --> R[Recursos, casos y capacidades verificadas]
 R --> T
 O --> F[Retroalimentación editorial sin datos innecesarios]
 F --> A
```

No crear tres bases documentales inconexas. Los tres centros comparten taxonomía, componentes UI, búsqueda pública, metadatos y gobernanza, pero los documentos normativos tienen control especial de aprobación, vigencia e inmutabilidad. El Centro de Ayuda explica; Confianza define las condiciones; Nosotros comunica identidad. Ninguno sustituye al backend como fuente de verdad de una transacción.

### 9.1. Ayuda según recorrido

| Momento | Usuario | Artículo o acción |
|---|---|---|
| Descubrimiento | Visitante | Tipos de recurso, qué incluye, cómo elegir |
| Decisión | Comprador | Precio total, licencia, alcance, vigencia, reconocimiento |
| Compra | Comprador | Pago pendiente, confirmado, duplicado, reclamación |
| Aprendizaje | Beneficiario | Biblioteca, lecciones, actividades, evidencias |
| Aplicación | Beneficiario | Herramientas, proyecto, hitos, acompañamiento |
| Prestación | Especialista | Agenda, asignación, preparación, cierre, privacidad |
| Publicación | Autor/curador | Crear, revisar, publicar, versionar y corregir |
| Colaboración | Aliado | Participar, declarar capacidades, condiciones |
| Incidencia | Todos | Escalar, consultar estado y aportar información mínima |

Para autores y especialistas puede existir documentación restringida si contiene datos operativos sensibles. Los procedimientos públicos no revelan secretos ni controles internos explotables. Documentación privada y buscador público deben estar separados mediante autorización del servidor, no solamente `noindex`.

### 9.2. Estructura mínima del artículo (propuesta)

```yaml
id: AY-AC-001
slug: agendar-acompanamiento
categoria: acompanamiento
tipo: procedimiento
audiencias: [beneficiario]
intencion: agendar una sesion adquirida
prerrequisitos: [cuenta_activa, derecho_disponible]
contextos_ui: [mi-aprendizaje/acompanamiento]
version_funcional: pendiente_de_validacion
politicas_relacionadas: [POL-14, POL-10]
responsable: pendiente_de_asignacion
estado: borrador
ultima_revision: null
proxima_revision: null
seo:
  indexable: true
```

Cuerpo: respuesta breve, requisitos, pasos comprobados, resultado esperado, alternativas de error, enlaces relacionados, canal de atención, versión y fecha de revisión. No publicar ejemplos hipotéticos como condiciones efectivas.

### 9.3. Confianza: política, regla y evidencia

```mermaid
flowchart LR
 P[Política aprobada y versionada] --> R[Regla de negocio]
 R --> C[Control en sistema o procedimiento humano]
 C --> E[Evidencia verificable]
 E --> G[Revisión y auditoría]
 G --> P
 P --> A[Explicación en ayuda]
 P --> O[Condición particular de oferta]
 O --> S[Snapshot y registro de aceptación cuando proceda]
```

La publicación de una política no acredita por sí misma su cumplimiento. Se propone una matriz por obligación/compromiso con identificador, responsable, norma o decisión, documento público, regla, procedimiento, control, evidencia y periodicidad de revisión. No todos los documentos requieren aceptación; distinguir términos contractuales, información, autorización de tratamiento y preferencias opcionales.

### 9.4. Identidad: relato y demostración

```mermaid
flowchart TD
 W[White Paper WP-IC-001 aprobado] --> N[Identidad y propósito]
 W --> M[Modelo pedagógico]
 W --> E[Ecosistema y territorio]
 N --> O[Origen, manifiesto y filosofía]
 M --> R[Recursos, metodología y acompañamiento]
 E --> L[Granja, experimentación y capacidades]
 O --> P[Portal institucional]
 R --> P
 L --> P
 P --> V[Casos, evidencias y resultados verificables]
 V --> F[Aprendizajes y revisión institucional]
```

Iwagé debe distinguir seis negocios del ecosistema (Granja, Meliponario, Café, turismo rural, gestión de propiedades e inmobiliaria rural) de tres recursos transversales (Conocimiento, Reservas y Conecta). BioCorral es una herramienta especializada. Conecta y las rutas de fase 2 no deben aparecer como plenamente operativos hasta contar con evidencia. Las páginas de casos exponen objetivos, contexto, método, resultados y limitaciones; no publican datos de terceros sin autorización ni inventan testimonios.

## 10. Reconciliación con la situación conocida de Iwagé Conocimiento

Esta sección se basa en la revisión previa de la rama de Formación `5a762f1b1876267c53a6ea9e7af8f968c760a57e` y los documentos KH-11/White Paper citados en la conversación. No es una nueva inspección del HEAD ni del entorno desplegado.

| Dimensión | Base conocida | Brecha/decisión | Prioridad |
|---|---|---|---|
| Ayuda operativa | `operacion-help.mjs`, `HelpSectionCard.astro`, `InlineHelp.astro` y pruebas existentes | Inventariar y actualizar textos de Studio; reutilizar componentes, evitar duplicar fuente | P0 |
| Centro público | No identificado en el inventario anterior como centro consolidado | Rutas públicas, categorías, búsqueda y enlaces contextuales | P0 |
| Acompañamiento | KH-11 y correcciones R1 en curso | Documentar solo recorridos y condiciones validadas; no prometer garantías no probadas | P0 |
| Condiciones comerciales | Actas y snapshots de KH-11 | Reconciliar con términos públicos, devoluciones, atención y operación efectiva | P0 |
| Privacidad | Roles, expedientes, comunidad opt-in y políticas parciales documentadas | Inventariar tratamientos y proveedores; definir responsables, autorizaciones y derechos | P0 |
| Identidad | White Paper WP-IC-001 propuesto | Aprobar historia, misión, visión, alcance y textos públicos | P0 |
| SEO | Astro y metadatos de layout existentes | Validar sitemap, canonical, navegación, estados editoriales e indexación selectiva | P0 |
| Atención | Chatwoot contemplado en infraestructura | Comprobar funcionamiento; canal alternativo y trazabilidad de solicitudes | P0 |
| IA | Capacidades IA y RAG del ecosistema | Solo fuentes públicas aprobadas para ayuda; abstención y escalamiento | P1 |
| Interoperabilidad | Formación y Reservas integrados; Conecta en diseño | Referencias canónicas y responsabilidades jurídicas; evitar dependencia del futuro módulo para lanzar | P0/P1 |

No trasladar al Centro de Ayuda los detalles de seguridad del código ni documentación interna de infraestructura. Un artículo público puede indicar qué hacer ante una discrepancia de saldo sin revelar mecanismos que permitan evadir controles.

## 11. Propuesta de inventario editorial mínimo (MVP)

Las siguientes unidades son propuestas de trabajo, no textos aprobados. El inventario objetivo anterior contempla 95 artículos de ayuda, 25 conceptos de política consolidables, 16 páginas institucionales y 35 términos de glosario. Para la primera liberación se propone un conjunto de 72 unidades: 35 artículos, 12 documentos de confianza, 10 páginas institucionales y 15 términos. Los números son presupuestos editoriales; prevalecen cobertura y calidad de recorridos críticos.

### 11.1. Centro de Ayuda — 35 unidades

| ID | Artículo | Audiencia | Patrón |
|---|---|---|---|
| AY-01 | Qué es el portal y cómo empezar | Todos | P-01, P-09 |
| AY-02 | Tipos de recursos y cómo elegir | Visitante | P-04 |
| AY-03 | Recursos gratuitos y de pago | Visitante | P-04 |
| AY-04 | Crear cuenta e iniciar sesión | Todos | P-01 |
| AY-05 | Recuperar acceso | Todos | P-05 |
| AY-06 | Actualizar perfil y preferencias | Todos | P-07 |
| AY-07 | Consultar precio, alcance y condiciones | Comprador | P-06 |
| AY-08 | Realizar una adquisición | Comprador | P-02 |
| AY-09 | Pago pendiente, fallido o duplicado | Comprador | P-05 |
| AY-10 | Pago aprobado sin recurso visible | Comprador | P-05 |
| AY-11 | Facturación y comprobantes | Comprador | P-06 |
| AY-12 | Solicitar retracto, devolución o reversión según corresponda | Comprador | P-06 |
| AY-13 | Encontrar recursos en Mi Aprendizaje | Beneficiario | P-02 |
| AY-14 | Descargar, acceder y actualizar un recurso | Beneficiario | P-04 |
| AY-15 | Comprender vigencia y licencias | Beneficiario | P-04 |
| AY-16 | Utilizar el aula y consultar progreso | Beneficiario | P-01 |
| AY-17 | Actividades y entregas | Beneficiario | P-02 |
| AY-18 | Uso offline y límites de acceso | Beneficiario | P-08 |
| AY-19 | Qué es el acompañamiento y cómo adquirirlo | Beneficiario | P-04 |
| AY-20 | Consultar sesiones disponibles y vencimiento | Beneficiario | P-02 |
| AY-21 | Agendar y seleccionar especialista | Beneficiario | P-02 |
| AY-22 | Reprogramar, cancelar e inasistencia | Beneficiario | P-06 |
| AY-23 | Ingresar a un encuentro y resolver problemas | Beneficiario | P-05 |
| AY-24 | Consultar acuerdos y seguimiento | Beneficiario | P-07 |
| AY-25 | Crear proyecto y gestionar hitos | Beneficiario | P-10 |
| AY-26 | Registrar evidencias y proteger su visibilidad | Beneficiario | P-07 |
| AY-27 | Insignias, constancias y competencias | Beneficiario | P-04 |
| AY-28 | Participar en la comunidad y directorio | Todos | P-07 |
| AY-29 | Reportar contenido o conducta inadecuada | Todos | P-05 |
| AY-30 | Crear un recurso en Studio | Autor | P-03 |
| AY-31 | Revisar, publicar y versionar | Autor/curador | P-03 |
| AY-32 | Gestión de talleres y asistencia | Facilitador | P-01 |
| AY-33 | Preparación, agenda y expediente | Especialista | P-01, P-07 |
| AY-34 | Cómo participar como autor, especialista o aliado | Interesado | P-10 |
| AY-35 | Contactar soporte y seguir una solicitud | Todos | P-05 |

Validar los artículos AY-19 a AY-24 y AY-33 tras R1. Si una capacidad todavía no está habilitada, publicar límites o diferir el procedimiento en vez de simularlo. AY-18 se condiciona a la validación de acceso offline por usuario. Las guías internas detalladas de autoría y operación se expanden en iteraciones posteriores.

### 11.2. Centro de Confianza — 12 documentos públicos candidatos

| ID | Documento consolidado | Conceptos cubiertos | Responsable propuesto |
|---|---|---|---|
| CF-01 | Términos generales y condiciones de uso | POL-01, 25 | Jurídico/operador |
| CF-02 | Política de tratamiento de datos y aviso de privacidad | POL-02, 03, 06 | Responsable del tratamiento |
| CF-03 | Cookies, almacenamiento y preferencias | POL-04 | Privacidad/tecnología |
| CF-04 | Condiciones de compra y acceso | POL-07, 09, 11 | Comercial/jurídico |
| CF-05 | Retracto, devoluciones, reversión y reclamaciones | POL-08 | Comercial/jurídico |
| CF-06 | Acompañamientos, cancelación y reprogramación | POL-10, 14 | Operación/jurídico |
| CF-07 | Calidad, evaluación y reconocimientos | POL-12, 13 | Pedagógico |
| CF-08 | Evidencias, proyectos y portafolio | POL-15 | Pedagógico/privacidad |
| CF-09 | Autoría, propiedad intelectual y licencias | POL-17, 19 | Editorial/jurídico |
| CF-10 | Comunidad, moderación y prestadores | POL-18, 20, 21 | Comunidad/operación |
| CF-11 | Seguridad, IA e interoperabilidad | POL-05, 22, 23 | Tecnología/privacidad |
| CF-12 | Accesibilidad, inclusión y participación | POL-16, 24 (en lo aplicable) | Operación/editorial |

Los códigos POL remiten al inventario conceptual anterior; la consolidación es provisional. Las obligaciones específicas de Conecta podrán requerir un documento propio cuando su dominio se habilite. La revisión jurídica determinará si privacidad y aviso deben publicarse como piezas separadas; no se confunden sus funciones. Una página de historial y contacto complementa el conjunto.

### 11.3. Nosotros — 10 páginas de primera publicación

| ID | Página | Fuente interna | Evidencia previa a publicación |
|---|---|---|---|
| INS-01 | Qué es Iwagé Conocimiento | White Paper: identidad y propósito | Definición aprobada |
| INS-02 | Nuestro origen | Historia y evolución | Hitos comprobables |
| INS-03 | Filosofía y manifiesto | Principios | Aprobación institucional |
| INS-04 | Modelo pedagógico | Conocimiento adquirido y aplicado | Correspondencia con recursos |
| INS-05 | Metodología y tipos de recursos | Arquitectura pedagógica | Catálogo y alcance efectivos |
| INS-06 | Calidad, curaduría y validación | Gobernanza | Procedimientos verificables |
| INS-07 | Laboratorio vivo | Granja y experimentación | Casos autorizados con límites |
| INS-08 | Ecosistema Iwagé | Seis negocios y recursos transversales | Distinción presente/futuro |
| INS-09 | Comunidad, autores y especialistas | Actores y colaboración | Perfiles y participación autorizados |
| INS-10 | Nuestro futuro y contacto institucional | Evolución estratégica | Roadmap como visión y datos oficiales |

Impacto, casos y resultados pueden constituir páginas separadas al contar con evidencia. Si se requiere una página de contacto independiente, ajustar el número de unidades; no esconder los canales oficiales en narrativa institucional.

### 11.4. Glosario — 15 términos iniciales

Recurso de conocimiento; versión; licencia; concesión de acceso; oferta comercial; derecho de acompañamiento; sesión; especialista habilitado; conocimiento adquirido; conocimiento aplicado; proyecto; hito; evidencia; insignia; constancia. Definiciones aprobadas y reutilizadas desde ayuda, fichas y políticas. No presentar el glosario como sustituto de los términos contractuales.

## 12. Requisitos derivados para ADR-011 y KH-13

| ID | Requisito | Patrón | Bloque | Criterio de aceptación resumido |
|---|---|---|---|---|
| REQ-01 | Inventario de ayuda, políticas, rutas y actores | P-01, P-03 | 13.0 | Mapa AS-IS con SHA y responsables |
| REQ-02 | Tipos documentales y taxonomía compartida | P-01, P-04 | 13.1 | Un artículo canónico puede aparecer en varias vistas |
| REQ-03 | Búsqueda por términos, preguntas y rol | P-01 | 13.2 | Encuentra tareas frecuentes y ofrece alternativa sin resultados |
| REQ-04 | Ayuda contextual enlazada | P-02, P-03 | 13.3 | Enlaces válidos desde checkout, aula, Studio y acompañamiento |
| REQ-05 | Política canónica, versiones e historial | P-06 | 13.4 | Versión vigente y aplicable a compra anterior recuperables |
| REQ-06 | Relación política–regla–control–evidencia | P-06, P-12 | 13.4 | Toda promesa crítica tiene mecanismo y responsable |
| REQ-07 | Aceptaciones y autorizaciones diferenciadas | P-07 | 13.5 | Registro íntegro, finalidad y versión; sin aceptación ficticia |
| REQ-08 | Portal institucional basado en White Paper | P-09, P-10 | 13.6 | Contenido aprobado, distingue presente y futuro |
| REQ-09 | Workflow editorial y versiones | P-03, P-11 | 13.7 | Autor, revisión y publicación separados según rol |
| REQ-10 | Navegación, SEO e indexación selectiva | P-02 | 13.8 | Canonical, sitemap, metadatos y pruebas de privacidad |
| REQ-11 | Accesibilidad y baja conectividad | P-08 | 13.8 | Teclado, foco, contraste, lectura y formatos alternativos comprobados |
| REQ-12 | Atención humana, escalamiento y seguimiento | P-05 | 13.9 | Caso de acceso o pago puede radicarse y seguirse |
| REQ-13 | Utilidad y mejora editorial | P-11 | 13.9 | Feedback y consultas no resueltas alimentan backlog sin datos sensibles |
| REQ-14 | Inventario MVP y validación de procedimientos | P-01–P-12 | 13.10 | Cada pieza prioritaria revisada contra versión efectiva |
| REQ-15 | Gate integral de lanzamiento | Todos | 13.11 | Evidencia funcional, editorial, jurídica y de atención |
| REQ-16 | Asistente fundamentado en ayuda pública | P-05, P-07, P-12 | 13.12 (P1) | Cita fuentes aprobadas, abstención y escalamiento; sin expedientes privados |

KH-13 es la numeración adoptada para el programa editorial; KH-12 permanece reservado a ADR-010. Este benchmark no prescribe diez nuevas colecciones ni otro servicio. Reconciliar primero Strapi, Astro, Studio, buscador y soporte existentes. Priorizar una arquitectura modular, datos públicos separados de aceptaciones privadas y reutilización de componentes.

## 13. Marco de calidad y normativa: criterios de aplicación, no dictamen jurídico

La comparación con otros portales no determina el régimen legal de Iwagé. Antes de aprobar políticas hay que identificar operador(es), vendedor/intermediario, responsables y encargados de datos, naturaleza de la oferta educativa, público objetivo, contratos con prestadores, tratamientos y proveedores de tecnología. No copiar avisos de universidades o plataformas extranjeras.

### 13.1. Temas a incluir en la matriz normativa posterior

- Ley 1581 de 2012 y reglamentación aplicable: inventario de datos, finalidades, autorizaciones cuando correspondan, derechos de titulares, canales, seguridad y conservación.
- Ley 1480 de 2011 y Ley 2439 de 2024: información comercial, atención y protección del consumidor; analizar retracto, devolución y reversión por tipo de oferta, excepciones y jurisprudencia vigente. No usar cláusulas absolutas de no devolución.
- Ley 527 de 1999: evidencia de contratación electrónica y mensajes de datos.
- Ley 23 de 1982 y Decisión Andina 351: propiedad intelectual, licenciamiento, autoría y materiales de terceros.
- Decreto 1075 de 2015 y normas aplicables a la oferta educativa: naturaleza de cursos y reconocimientos, sin atribuirse acreditaciones oficiales.
- WCAG 2.2 AA como objetivo técnico propuesto, no certificación alcanzada. [T02]

Estas referencias son puntos de investigación para la matriz de cumplimiento, no una revisión actualizada exhaustiva de las obligaciones o de los plazos aplicables. Validación jurídica y técnica antes de publicación.

### 13.2. SEO y accesibilidad

Diátaxis distingue tutoriales, guías orientadas a tareas, referencia y explicación; se adopta como marco editorial, no como clasificación rígida para todo el portal. [T01]

Publicar HTML rastreable, título/descripción, enlaces internos, breadcrumbs y URL canónica; sitemap solo para páginas públicas aprobadas. `noindex` no es seguridad. Los buscadores privados deben validar autorización antes de indexar o devolver resultados. Usar datos estructurados consistentes con contenido visible, sin prometer resultados enriquecidos. Google restringe los resultados enriquecidos FAQ a sitios gubernamentales y sanitarios reconocidos, por lo que FAQ se justifica por autonomía, no por expectativa de rich results. [T03–T04]

Diseñar para lectura móvil, conexión intermitente, navegación por teclado, texto claro, contraste, foco visible, formularios etiquetados, alternativas textuales y documentos accesibles. Evaluar carga y búsqueda en conectividad limitada; no obligar a descargar PDFs pesados para conocer condiciones. Verificar WCAG con evaluación manual y automatizada, registrar límites y canal de reporte.

## 14. Operación editorial, métricas y validación

```mermaid
flowchart LR
 D[Borrador] --> T[Validación técnica]
 T --> R[Revisión especializada]
 R --> A[Aprobación]
 A --> P[Publicación]
 P --> M[Monitoreo de utilidad y cambios]
 M --> D
 T -->|Inconsistencia| D
 R -->|Corrección| D
```

Para políticas, conservar la versión aprobada e inmutable, fecha de vigencia, razón de cambio y regla de aplicación a compras previas. Para artículos, actualizar según cambios de UI, incidencias, comentarios y revisión programada. Para identidad, revisión ante cambios institucionales, validación de cifras y de las afirmaciones publicadas.

| Indicador | Definición | Uso |
|---|---|---|
| Cobertura de tareas críticas | Tareas con artículo validado / tareas críticas inventariadas | Gate editorial |
| Éxito de búsqueda | Consultas que encuentran contenido pertinente según prueba de tareas | Mejorar taxonomía y sinónimos |
| Consultas sin resultados | Búsquedas sin resultados / búsquedas totales | Priorizar artículos |
| Utilidad percibida | Respuestas útiles / respuestas recibidas, con tamaño de muestra | Detectar artículos confusos |
| Resolución autoservicio | Usuarios que completan tarea tras consultar ayuda, medido con consentimiento y datos mínimos | Evaluar autonomía |
| Incidencias repetitivas | Casos de soporte por categoría y versión | Corregir causa raíz |
| Trazabilidad normativa | Compromisos críticos con control y evidencia / total de compromisos críticos | Gate de confianza |
| Vigencia editorial | Piezas vigentes / piezas publicadas sujetas a revisión | Evitar obsolescencia |
| Indexación válida | Páginas públicas indexables con estado válido; revisar Search Console | SEO |
| Barreras de accesibilidad | Incidencias abiertas y severidad | Calidad e inclusión |

Los objetivos numéricos deben fijarse tras una línea base; se propone cobertura completa de tareas y compromisos P0 como requisito de lanzamiento. No se atribuye a los referentes ningún KPI no publicado ni se prometen mejoras cuantitativas causales a partir del benchmark.

### 14.1. Pruebas de tareas para el piloto editorial

| Caso | Tarea | Aceptación |
|---|---|---|
| T-01 | Visitante distingue tipos de recursos y reconocimientos | Explica alcance y precio sin asistencia del moderador |
| T-02 | Usuario con pago pendiente busca ayuda | Encuentra procedimiento, no repite cobro y puede escalar |
| T-03 | Usuario sin acceso inicia recuperación | Puede encontrar ayuda pública y canal alternativo |
| T-04 | Beneficiario agenda/cancela acompañamiento | Artículo coincide con versión y política aplicable |
| T-05 | Especialista identifica obligaciones de expediente | Comprende privacidad y flujo autorizado |
| T-06 | Autor encuentra cómo publicar y actualizar | Pasos coinciden con Studio actual y rol |
| T-07 | Titular solicita información o corrección de datos | Canal visible y trazabilidad verificable |
| T-08 | Usuario consulta devolución | Distingue solicitud, autorización y ejecución; canal oficial disponible |
| T-09 | Visitante comprende propósito y ecosistema | Distingue recursos transversales, negocios y aspiraciones futuras |
| T-10 | Usuario navega con teclado y móvil de baja conectividad | Tareas críticas realizables, barreras registradas |
| T-11 | Se modifica una política y existe una compra anterior | Versión aplicable recuperable; evidencia privada protegida |
| T-12 | Búsqueda pública intenta acceder a expediente o contenido no publicado | No devuelve datos privados ni borradores |

Ejecutar con perfiles representativos y datos sintéticos en staging, registrando pasos, tiempo, obstáculos, comprensión, versión y correcciones. Complementar con pruebas de comportamiento de backend y revisión jurídica. No utilizar datos de producción para experimentar sin autorización.

## 15. Priorización y fases recomendadas

| Fase | Resultado | Criterio de avance |
|---|---|---|
| 0. Reconciliación | Inventario efectivo, responsables, matriz de contenidos y jurídica | ADR-011 propuesto revisado, gate de entrada |
| 1. Fundamentos editoriales | Modelos, rutas, búsqueda, workflow, metadatos | Contenido canónico y permisos comprobados |
| 2. MVP de lanzamiento | Ayuda crítica, políticas aprobadas, identidad, soporte y footer | Todos los P0 documentados y probados; R1 cerrado |
| 3. Optimización | Ampliar artículos, casos, glosario y accesibilidad | Evidencia de uso y revisión editorial |
| 4. Evolución | Asistente fundamentado y articulación contextual con Conecta | Evaluación de privacidad, calidad y disponibilidad de fuentes |

La preparación de contenido puede avanzar mientras se corrige KH-11, pero no publicar procedimientos que todavía no coincidan con la interfaz. Separar capacidad de publicar información institucional de autorización para ventas reales: un portal informativo puede estar disponible con checkout deshabilitado. No convertir todas las propuestas en P0 si no afectan el recorrido inicial.

## 16. Riesgos de adopción y restricciones

| Riesgo | Control |
|---|---|
| Copiar condiciones ajenas | Matriz jurídica propia y revisión por modalidad |
| Ayuda desactualizada | Vincular cambios de versión con revisión de artículos |
| Demasiadas páginas sin valor | Priorizar tareas reales y eliminar duplicados |
| Confundir misión con estado operativo | Etiquetas de futuro y evidencia de capacidades |
| Exposición accidental de datos | Autorización en servidor, índices separados, pruebas negativas |
| Soporte prometido sin capacidad | Horarios y niveles de atención realistas, responsables y escalamiento |
| Desvío hacia IA prematura | Base editorial aprobada primero; IA P1 |
| Dependencia de integración Conecta no disponible | Referencias futuras, no bloquear ayuda crítica |
| Confundir declaración de accesibilidad con conformidad | Auditoría y publicación de limitaciones |
| Exceso de colecciones y complejidad | Reutilizar componentes Strapi/Astro y decidir persistencia en ADR |

## 17. Conclusiones y siguientes entregables

El benchmark respalda el enfoque de tres centros sin imponer la forma de una universidad, un LMS o un marketplace. La combinación de orientación por tarea, responsabilidad clara, condiciones transparentes, versiones aplicables y evidencia territorial es especialmente pertinente para Iwagé. La identidad propuesta deberá fundamentarse en el White Paper, el centro de ayuda en el comportamiento efectivo del producto y el centro de confianza en obligaciones y controles aprobados.

Siguiente secuencia: (1) matriz maestra de contenidos con IDs, audiencia, intención, fuentes, prioridad, responsable y dependencia funcional; (2) matriz normativa y de cumplimiento con revisión profesional; (3) ADR-011 con decisiones tecnológicas y editoriales; (4) KH-13.0 reconciliación con entorno y documentación; (5) plan KH-13 con gates. Este documento ofrece el inventario candidato de MVP y los requisitos de entrada, no sustituye esos entregables.

## 18. Registro de fuentes públicas

Fecha de consulta: 2026-12-06. Fuentes oficiales de los referentes. Los enlaces pueden cambiar. Las páginas recuperadas parcialmente se señalan en las fichas. No se reproducen políticas ni manuales completos. Los ID F/T permiten verificar las observaciones y actualizar el benchmark.

| ID | Referente y fuente | Enlace |
|---|---|---|
| F01 | Coursera — Learner Help Center (recuperación parcial) | https://www.coursera.support/s/learner-help-center?language=en_US |
| F02 | Coursera — Terms of Use | https://www.coursera.org/about/terms |
| F03 | Coursera — Privacy Notice | https://www.coursera.org/about/privacy |
| F04 | Coursera — About | https://www.coursera.org/about |
| F05 | edX — Terms of Service | https://www.edx.org/edx-terms-service |
| F06 | edX — Código de honor | https://support.edx.org/hc/es-419/articles/206503398--Qu%C3%A9-es-el-C%C3%B3digo-de-honor-de-edX |
| F07 | edX — Cómo pagar | https://support.edx.org/hc/es-419/articles/360038196354--C%C3%B3mo-pago-puedo-pagar |
| F08 | edX — Diferencias entre modalidades | https://support.edx.org/hc/es-419/articles/360013426573--Cu%C3%A1les-son-las-diferencias-entre-los-cursos-de-auditor%C3%ADa-gratuitos-y-verificados-pagos |
| F09 | edX — About us | https://www.edx.org/about-us |
| F10 | MoodleDocs 5.3 — documentación principal | https://docs.moodle.org/503/en/Main_page |
| F11 | MoodleDocs 5.3 — accesibilidad | https://docs.moodle.org/503/en/Accessibility |
| F12 | OpenLearn — About us | https://www.open.edu/openlearn/get-started/about-us |
| F13 | OpenLearn — FAQ | https://www.open.edu/openlearn/about-openlearn/frequently-asked-questions-on-openlearn |
| F14 | OpenLearn — declaración de accesibilidad | https://www.open.edu/openlearn/get-started/accessibility-statement-openlearn |
| F15 | Platzi — contacto | https://platzi.com/contacto/ |
| F16 | Platzi — precios y FAQ | https://platzi.com/precios/ |
| F17 | Platzi — términos | https://platzi.com/terminos/ |
| F18 | Platzi — privacidad | https://platzi.com/privacidad/ |
| F19 | Platzi — seguridad | https://platzi.com/security/ |
| F20 | Platzi — identidad y comunidad | https://platzi.com/blog/que-es-platzi/ |
| F21 | SENA SOFIA Plus — preguntas frecuentes | https://portal.senasofiaplus.edu.co/index.php/ayudas/preguntas-frecuentes |
| F22 | SENA — misión y visión | https://historico.sena.edu.co/es-co/sena/Paginas/misionVision.aspx |
| F23 | SENA — transparencia | https://www.sena.edu.co/transparencia |
| F24 | SENA — PQRSD | https://historico.sena.edu.co/es-co/ciudadano/Paginas/pqrs.aspx/1000 |
| F25 | Uniandes Educación Continua — FAQ | https://educacioncontinua.uniandes.edu.co/preguntas-frecuentes |
| F26 | Uniandes Educación Continua — certificados | https://educacioncontinua.uniandes.edu.co/certificados |
| F27 | Uniandes — historia, misión y símbolos | https://www.uniandes.edu.co/es/la-universidad/historia-mision-y-simbolos |
| F28 | AGROSAVIA — nosotros, redes, avisos y servicios | https://www.agrosavia.co/nosotros |
| F29 | AGROSAVIA — atención al usuario | https://www.agrosavia.co/atenci%C3%B3n-al-usuario |
| F30 | AGROSAVIA — Nataima | https://www.agrosavia.co/nosotros/sedes/centro-de-investigaci%C3%B3n-y-transferencia-de-tecnolog%C3%ADa-nataima |
| F31 | Universidad de Ibagué — historia y naturaleza jurídica | https://tic4.unibague.edu.co/directorio/directorio/directorio/la-universidad/historia-y-naturaleza-juridica |
| F32 | Universidad de Ibagué — política de datos | https://www.unibague.edu.co/la-universidad/historia-y-naturaleza-juridica/politica-de-tratamiento-de-datos-personales |
| F33 | Universidad de Ibagué — radicación PQRSDF | https://pqrsdf.unibague.edu.co/ |
| F34 | Universidad de Ibagué — educación continua (resultado indexado; apertura no disponible) | https://educacioncontinua.unibague.edu.co/ |
| F35 | Universidad del Tolima — transparencia | https://www.ut.edu.co/transparencia-y-acceso-a-la-informacion-publica.html |
| F36 | Universidad del Tolima — FAQ | https://ut.edu.co/atencion-al-ciudadano/atencion2/preguntas-frecuentes.html |
| F37 | Universidad del Tolima — principios | https://administrativos.ut.edu.co/principios-y-valores.html |
| F38 | Universidad del Tolima — sistema de gestión | https://administrativos.ut.edu.co/simbolos/46-sistema-de-gestion-integrado.html |
| F39 | Cámara de Comercio de Ibagué — FAQ y utilidad | https://ccibague.org/preguntas-frecuentes/ |
| F40 | Cámara de Comercio de Ibagué — misión | https://ccibague.org/mision-vision-y-valores-corporativos/ |
| F41 | Cámara de Comercio de Ibagué — privacidad | https://ccibague.org/politica-de-privacidad-y-tratamiento-de-datos-personales/ |
| F42 | Cámara de Comercio de Ibagué — política de calidad | https://ccibague.org/politica-y-objetivos/ |
| T01 | Diátaxis — aplicación del marco documental | https://www.diataxis.fr/application/ |
| T02 | W3C — WCAG 2.2 | https://www.w3.org/TR/wcag/ |
| T03 | Google Search Central — cambios FAQ/HowTo | https://developers.google.com/search/blog/2023/08/howto-faq-changes?hl=es |
| T04 | Google Search Central — directrices de datos estructurados | https://developers.google.com/search/docs/appearance/structured-data/sd-policies |

Referencias internas: White Paper WP-IC-001 v0.1.0; ADR-009 v0.2.0; KH-11 y KH-11.0 v0.2.0; auditoría KH-11.10-R1; planteamiento de KH-13; revisión previa de [Formación 5a762f1](https://github.com/Camilosal/app_formacion/tree/5a762f1b1876267c53a6ea9e7af8f968c760a57e). No se certifica que las versiones documentales o el commit sigan vigentes en producción.

## 19. Control de versión

| Versión | Fecha | Descripción | Estado |
|---|---|---|---|
| 0.1.0 | 2026-12-06 | Benchmark de 11 referentes, prácticas, inventario MVP, requisitos, pruebas y fuentes | Propuesto |

**Ubicación sugerida:** `docs/kh-13/02-benchmark-ayuda-confianza-comunicacion-institucional.md`.

No se ha modificado el repositorio ni se han probado los servicios privados de los referentes. La selección de casos, escala de evidencia, priorización, nombres de centros y volúmenes son propuestas metodológicas que requieren aprobación. El benchmark no sustituye revisión legal ni aceptación de producción.
