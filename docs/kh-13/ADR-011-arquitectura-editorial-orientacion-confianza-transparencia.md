---
id: ADR-011
titulo: Arquitectura editorial, orientación al usuario, confianza y transparencia institucional
version: 0.1.0
fecha: 2026-12-06
estado: Propuesto
programa: KH-13
alcance: Iwagé Conocimiento
antecedentes: [ADR-009, ADR-010]
aprobador: pendiente
---

> **Nota de centralización documental (2026-12-06):** copia de la versión de origen 0.1.0, con ajuste de referencias editoriales y ubicación para KH-13. ADR-010/KH-12 conservan su significado de rutas aplicadas; ADR-011/KH-13 corresponden a la capa editorial. Esta edición de organización no aprueba decisiones técnicas, políticas ni gates. Véase [CHANGELOG.md](CHANGELOG.md).

# ADR-011 — Arquitectura editorial, orientación al usuario, confianza y transparencia institucional

**Iwagé Conocimiento | KH-13 — Preparación editorial del lanzamiento público**

## 0. Control documental

| Campo | Valor |
|---|---|
| Identificador | ADR-011 |
| Versión | 0.1.0 |
| Fecha de corte documental | 6 de diciembre de 2026 |
| Estado | Propuesto — pendiente de aprobación arquitectónica, operativa y jurídica según ámbito |
| Decisión principal | Capa editorial transversal con tres centros públicos y mecanismos privados de cumplimiento, integrada en la infraestructura existente |
| Antecedente ADR-009 | Acompañamiento especializado y transferencia de conocimiento aplicado |
| Antecedente ADR-010 | Evolución de unidades autónomas a rutas asociadas a objetivos o proyectos, según aclaración del titular |
| Programa ejecutor | KH-13 (numeración adoptada) |
| Gate actual | GO condicionado para reconciliación KH-13.0 y diseño detallado no destructivo; NO-GO para activación comercial por este documento |
| Ruta sugerida | `docs/kh-13/ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md` |

### 0.1. Corrección de referencias documentales

El titular del proyecto establece que **ADR-010 corresponde a la fase 2 de composición de rutas basadas en objetivos o proyectos**. La presente decisión recibe el identificador ADR-011. Las referencias de WP-IC-001, BM-IC-001, MMC-IC-001 y MCN-IC-001 que anticipaban un ADR-010 editorial deben interpretarse como referencias a ADR-011 exclusivamente en ese contexto. No renumerar ADR-010 ni modificar sus decisiones; no realizar reemplazos globales indiscriminados. KH-13.0 comprobará el registro oficial de ADR, las rutas efectivas y los enlaces, y propondrá una corrección documental específica.

Se preservan los identificadores AY, CF, POL, INS, GLO, REQ, MCN, NC, T, DN y TAX-01 de los cuatro entregables. Las decisiones nuevas se identifican como D-ADR011-01–18. KH-13 es la numeración adoptada para la capa editorial; KH-12 se conserva para ADR-010. No se ha modificado el repositorio.

### 0.2. Insumos y alcance de la evidencia

| Documento | Aporte | Estado al corte |
|---|---|---|
| WP-IC-001 v0.1.0 — White Paper de identidad | Origen, filosofía, metodología, identidad, ecosistema, teoría de cambio y narrativa pública | Propuesta institucional |
| BM-IC-001 v0.1.0 — Benchmark | Referentes públicos; 16 requisitos REQ-01–16 y 12 pruebas de tarea | Investigación de referencia, no auditoría de cumplimiento de terceros |
| MMC-IC-001 v0.1.0 — Matriz Maestra de Contenidos | TAX-01, inventario, lotes, plantillas y 16 pruebas editoriales | Backlog propuesto |
| MCN-IC-001 v0.1.0 — Matriz de Cumplimiento Normativo | 64 controles, 24 pruebas NC, decisiones DN-01–14 y gates GN | Planificación normativa, no dictamen ni certificación |
| ADR-009 / KH-11 / R1 | Snapshots, derechos, prestación, agenda, expediente y condiciones del piloto | Requiere comprobar estado actual y cierre de correcciones |
| ADR-010 | Rutas asociadas a objetivos/proyectos y nueva taxonomía | Identidad y propósito confirmados por el titular; texto del ADR no inspeccionado en esta elaboración |

Este ADR se construye a partir de los cuatro Markdown disponibles y las decisiones expresas del titular. No se realizó nueva auditoría de repositorios, del entorno desplegado ni verificación jurídica independiente de todas las fuentes de MCN. La revisión previa de Formación identificó ayuda operativa en `operacion-help.mjs`, `InlineHelp.astro`, `HelpSectionCard.astro`, `PortalLayout.astro` y pruebas asociadas; comprobar existencia, versiones y reutilización efectiva en KH-13.0. No se crean colecciones, rutas, APIs ni migraciones por la sola aprobación documental de esta propuesta.

## 1. Contexto y problema

Iwagé Conocimiento busca facilitar el tránsito del conocimiento adquirido al conocimiento aplicado. El portal combina recursos autónomos, herramientas, experiencias, proyectos, comunidad y acompañamiento. La fase 2 incorpora la composición de recursos en rutas orientadas a objetivos y proyectos. Aun con capacidades técnicas implementadas, una persona no puede ejercer autonomía ni tomar decisiones informadas si desconoce cómo utilizar el portal, qué condiciones se aplican, quién responde por sus adquisiciones o qué significa la propuesta institucional.

La ayuda dispersa en componentes de interfaz, los textos legales aislados y las páginas corporativas estáticas no constituyen por sí solos un sistema mantenible. Los cambios de producto pueden invalidar instrucciones, los cambios de precio o política pueden alterar retrospectivamente la interpretación de una adquisición, y el contenido público puede prometer capacidades que aún no existen. La exposición pública de expedientes, consentimientos o solicitudes de atención también sería incompatible con los límites de dominio previamente definidos.

El problema requiere una arquitectura editorial, pero incluye capacidades operativas de cumplimiento que no deben resolverse mediante un CMS público: aceptación contractual, autorizaciones, radicación, relojes legales, ejecución de remedios y evidencias.

## 2. Objetivos y resultados esperados

- Permitir que cada actor encuentre instrucciones pertinentes por tarea, rol y contexto, incluso sin autenticarse cuando corresponda.
- Publicar políticas claras y versiones recuperables que correspondan a mecanismos y condiciones efectivamente operables.
- Comunicar la identidad de Iwagé, su metodología, origen, límites y futuro sin confundir aspiraciones con capacidades disponibles.
- Mantener una sola representación canónica de cada contenido y permitir su reutilización contextual en varias pantallas.
- Integrar la revisión editorial y normativa en los gates de liberación, con trazabilidad a código, política, control y evidencia.
- Facilitar descubrimiento orgánico, accesibilidad y navegación sin exponer información privada.
- Reutilizar capacidades existentes y preservar autoridad de Formación, Reservas y futuros dominios transversales.

### 2.1. Fuera de alcance inicial

No construir un LMS nuevo, un motor comercial paralelo, una aplicación legal independiente, un nuevo proveedor de identidad, un marketplace de aliados o una reimplementación de rutas. No convertir los artículos de ayuda en recursos comerciales ni usar el expediente pedagógico como caso de soporte. No habilitar IA de atención en L0; se contempla como evolución P1. No redactar automáticamente políticas definitivas ni declarar conformidad jurídica, educativa, tributaria o WCAG por disponer de un esquema técnico.

## 3. Alternativas consideradas

| Alternativa | Ventajas | Costos y riesgos | Decisión |
|---|---|---|---|
| Páginas Markdown/Astro estáticas por separado | Simplicidad y velocidad inicial, Git | Mantenimiento dependiente de desarrollo; políticas y relaciones difíciles de gobernar; no resuelve cumplimiento operativo | Reutilizar Markdown como formato de importación y respaldo, no como arquitectura completa |
| Incorporar ayuda y políticas como recursos pedagógicos | Reutiliza catálogo y Studio | Mezcla licencias, pago, progreso, publicación y términos legales; genera dependencia incorrecta del catálogo | Descartada |
| Tres portales externos independientes | Especialización de proveedores | Identidad fragmentada, duplicación de navegación, búsqueda y datos, mayor costo y dependencia | Descartada para MVP |
| Módulo editorial compartido en Formación, contratos con dominios operativos | Reutiliza Astro, Strapi, componentes y gobernanza; separación lógica y costos acotados | Exige diseño de permisos, versiones, proyecciones y responsabilidades | **Seleccionada** |
| Servicio transversal de cumplimiento/soporte para todo Iwagé desde el inicio | Potencial reutilización por Conecta y otros negocios | Generalización prematura, incertidumbre jurídica y operativa | Diferida; preparar contratos y ámbito, no extraer ahora |

## 4. Decisión arquitectónica

Se establece una capa editorial transversal en Iwagé Conocimiento con tres superficies públicas: **Centro de Ayuda**, **Centro de Confianza** y **Portal Institucional**. Se añade glosario, novedades y contacto como capacidades relacionadas. Las superficies utilizan una infraestructura editorial común, pero las versiones de políticas, las aceptaciones, los casos de atención y las evidencias mantienen semánticas y garantías propias.

El contenido público se administra mediante Strapi y se presenta mediante Astro (sujeto a reconciliación de configuración real). El Studio puede reutilizar patrones de edición y revisión, con un ámbito editorial independiente del catálogo y permisos específicos. Las operaciones de compra y reserva permanecen en Reservas; los derechos, expedientes y progreso pedagógico, en Formación. Los casos de atención y registros privados se gestionarán mediante capacidades existentes o extensiones mínimas, no mediante colecciones públicas.

```mermaid
flowchart TB
  U[Visitantes y participantes] --> WEB[Portal Astro]
  WEB --> AY[Centro de Ayuda]
  WEB --> CF[Centro de Confianza]
  WEB --> INS[Nosotros y glosario]
  AY --> PUB[Proyeccion editorial aprobada]
  CF --> PUB
  INS --> PUB
  ST[Studio editorial con permisos] --> CMS[Strapi: borradores y revisiones]
  CMS --> PUB
  PUB --> IDX[Busqueda e indice publico]
  WEB --> BFF[API privada autorizada]
  BFF --> CONS[Aceptaciones y autorizaciones]
  BFF --> CAS[Radicacion y seguimiento seguro]
  BFF --> RES[Reservas: comercio y agenda]
  BFF --> FORM[Formacion: derechos y pedagogia]
  CAS --> OPS[Atencion humana y reloj de tramite]
  OPS --> RES
  OPS --> FORM
  CONS --> EVI[Registro privado de evidencias]
  OPS --> EVI
  RES --> EVI
  FORM --> EVI
```

La flecha hacia evidencias representa referencias y resultados mínimos autorizados, no replicación íntegra de información personal. Las fronteras del diagrama son lógicas; no obligan a crear microservicios.

### 4.1. Registro de decisiones

| ID | Decisión | Consecuencia y trazabilidad |
|---|---|---|
| D-ADR011-01 | Tres centros públicos en el portal existente, no tres aplicaciones | REQ-01/02/08; KH-13.0/1/6 |
| D-ADR011-02 | Identidad editorial estable y taxonomía separada de recursos pedagógicos | REQ-02/14; TAX-01; preservar IDs y aliases |
| D-ADR011-03 | Ayuda por tarea, audiencia, contexto y versión, con contenido canónico reutilizado | REQ-03/04; KH-13.2/3 |
| D-ADR011-04 | Política canónica y versiones publicadas inmutables, vigencia y alcance explícitos | REQ-05; NC-03/24 |
| D-ADR011-05 | Política vinculada a regla, control, procedimiento y evidencia | REQ-06; MCN-IC-001; no promesas sin mecanismo |
| D-ADR011-06 | Separar aceptación contractual, autorización de datos, consentimientos opcionales y preferencias | REQ-07; NC-09/10/15 |
| D-ADR011-07 | Congelar condiciones y referencias de políticas por orden/línea/componente en Reservas | REQ-05/06/07; ADR-009; NC-02/03/08 |
| D-ADR011-08 | Radicación accesible sin cuenta cuando corresponda, seguimiento privado y reloj de trámite | REQ-12; NC-07/11; KH-13.9 |
| D-ADR011-09 | Identidad institucional trazada a WP y evidencia factual | REQ-08/14; no publicitar capacidades futuras como actuales |
| D-ADR011-10 | Workflow editorial con revisión por competencia y aprobación separada | REQ-09/14; KH-13.7/10 |
| D-ADR011-11 | Proyección de lectura pública separada de borradores y registros privados | REQ-10; NC-13/16; privacidad por diseño |
| D-ADR011-12 | SEO técnico, accesibilidad y navegación como criterios de liberación | REQ-10/11; NC-20; KH-13.8 |
| D-ADR011-13 | Soporte humano, retroalimentación y métricas minimizadas | REQ-12/13; KH-13.9 |
| D-ADR011-14 | Integración por contratos versionados, sin duplicar autoridad de dominio | ADR-009/010; REQ-06/07; NC-08/22 |
| D-ADR011-15 | Gates independientes para publicación informativa, comercio y fase 2 | REQ-15; GN-0–5; no bloqueo indiscriminado ni apertura anticipada |
| D-ADR011-16 | Asistente IA posterior, corpus aprobado, citas, abstención y escalamiento | REQ-16; NC-16; KH-13.12 P1 |
| D-ADR011-17 | Modelo evolutivo mínimo, reconciliación previa, migración aditiva y rollback seguro | REQ-01/09/15; mantener obligaciones históricas |
| D-ADR011-18 | Relación con Iwagé Conecta por referencia y finalidad autorizada, no fusión de perfiles | MCN-DAT-17, DN-14, GN-5; autoridad relacional futura independiente |

## 5. Límites y autoridad de dominio

| Capacidad | Fuente de verdad propuesta | Consumidores / límites |
|---|---|---|
| Identidad, permisos y SSO | Mecanismo de identidad existente, a verificar | No crear identidad editorial paralela; distinguir cuenta, actor y representante |
| Ayuda, glosario, identidad institucional | Formación / dominio editorial | Astro, ayuda contextual y futuro asistente; público solo si aprobado |
| Identidad y versión de políticas de Formación | Registro de políticas de Formación, administrado con aprobación competente | Reservas referencia versiones; una política general Iwagé futura podrá tener autoridad propia |
| Aceptación de condiciones de una orden | Reservas como autoridad de adquisición, referencia a versión inmutable | Formación consulta evidencia o referencia mínima; no duplicar aceptación |
| Autorización de tratamiento | Registro por responsable jurídico y finalidad, ubicación física por reconciliar | Cada sistema hace cumplir decisión; no asumir consentimiento universal por SSO |
| Orden, precio, cobro, factura y devolución | Reservas y sistemas financieros/pasarela según rol legal | Atención solicita/coordina; nunca simula reembolso ni cambia saldos directamente |
| Agenda, prestador y prestación | Reservas | Formación consume eventos y aplica derechos conforme ADR-009 |
| Derechos consumibles, aprendizaje y expediente | Formación | No incorporar notas privadas al corpus editorial o de soporte general |
| Caso de atención y radicación | Dominio operativo de atención, autoridad única a seleccionar en KH-13.0 | Portal y operadores; Chatwoot solo si satisface trazabilidad e integración |
| Registro de evidencias de cumplimiento | Control propietario y referencia de evidencia restringida | Gate y auditoría; no copiar documentos sensibles al repositorio |
| Rutas de conocimiento aplicado | Formación bajo ADR-010 | Ayuda e institucional describen funciones realmente liberadas |
| Actores, capacidades y relaciones transversales | Iwagé Conecta cuando su arquitectura sea aprobada | Referencias y proyecciones autorizadas; no replicar perfiles privados |

El propietario técnico de una tabla no determina por sí solo quién es responsable de datos, proveedor, vendedor, intermediario o responsable tributario. Esas decisiones son DN-01, DN-02, DN-06 y DN-14 y requieren validación competente.

### 5.1. Relación institucional con el ecosistema

Iwagé conserva sus seis negocios/proyectos: Granja, Meliponario, Café, Turismo rural, gestión de propiedades e inmobiliaria rural. Conocimiento, Reservas y Conecta son recursos transversales, no tres negocios adicionales. BioCorral y otras herramientas o marcas colaboradoras aportan contextos de aplicación. El portal institucional describe las relaciones según su grado de implementación; no publicita Conecta como operativo sin evidencia. La integración futura conserva finalidad, permisos y atribución por contexto.

## 6. Arquitectura de información y taxonomía

| Superficie | Ruta propuesta | Intención principal | Identidad de contenido |
|---|---|---|---|
| Centro de Ayuda | `/ayuda/`, `/ayuda/{categoria}/{slug}/` | Resolver tareas y dudas | AY |
| Centro de Confianza | `/confianza/`, `/confianza/{slug}/` | Derechos, reglas y transparencia | CF; POL como conceptos de cobertura |
| Histórico de políticas | `/confianza/{slug}/versiones/{version}/` | Recuperar texto aplicable | CF + versión |
| Portal institucional | `/nosotros/`, `/nosotros/{slug}/` | Identidad, metodología y ecosistema | INS |
| Glosario | `/glosario/`, `/glosario/{slug}/` | Entender términos | GLO |
| Novedades | `/novedades/` | Cambios relevantes de producto | ID a definir en KH-13.0 |
| Atención | `/contacto/` y rutas seguras de seguimiento | Radicar, consultar y escalar | Radicado privado, no slug editorial |
| Studio editorial | Ruta autenticada a reconciliar | Crear, revisar y publicar | Identidad editorial + revisión |

Preservar rutas existentes y detectar colisiones antes de introducir prefijos. Enlaces contextuales usan ID estable resuelto a URL canónica; las rutas son propuestas, no nombres de endpoints desplegados.

### 6.1. TAX-01 y ADR-010

- `curso` sustituye la anterior denominación de ruta como unidad autónoma.
- `plantilla` y `guia` sustituyen a kit según finalidad, no mediante conversión ciega de registros; un kit legacy puede requerir revisión humana para descomponer o clasificar.
- `ruta` queda reservada a composición pedagógica de recursos, actividades y acompañamientos alrededor de un objetivo/proyecto. No es sinónimo de un curso largo ni de un paquete comercial.
- La categoría editorial tutorial, FAQ, procedimiento, explicación, política o página institucional no equivale a tipo de recurso comercial.
- Preservar IDs de recursos, licencias, compras y snapshots históricos. Las etiquetas históricas se explican mediante alias y redirecciones; nunca se reescribe una adquisición previa para ajustarla a la taxonomía nueva.
- ADR-010 gobierna el diseño de composición, reconocimiento de derechos y progreso. ADR-011 gobierna cómo se explica, comunica, clasifica para publicación y enlaza esa capacidad. El gate F2/GN-5 exige revisión jurídica de la naturaleza de las ofertas compuestas; no se deduce una excepción por fraccionar horas entre unidades.

### 6.2. Alcance editorial heredado

| Familia | L0 candidato | Objetivo | Reserva adicional |
|---|---:|---:|---:|
| Ayuda | AY-01–35 (35) | AY-01–95 (95, incluye AY-36–41 F2) | AY-96–107 (12) |
| Confianza | CF-01–12 (12) | 12 documentos que cubren POL-01–25 | Anexos/avisos según necesidad jurídica |
| Institucional | INS-01–10 (10) | INS-01–16 (16) | — |
| Glosario | 15 términos L0 según MMC | 35 términos | — |
| Total | 72 | 158 | 12 candidatos de ayuda fuera de los 158 |

Los 72 son presupuesto editorial, no obligación de publicar piezas inaplicables; documentar exclusiones y verificar que toda necesidad crítica de una capacidad ofrecida esté cubierta. Las páginas de rutas pueden explicar el concepto aprobado antes de su disponibilidad, sin tutoriales operativos ficticios ni CTA de compra. Se mantiene el mapa de equivalencias WP/BM de MMC; no generar duplicados por cambios de identificador.

## 7. Modelo lógico de información y estrategia física mínima

En lugar de prescribir una colección por capacidad, adoptar un modelo lógico y reconciliar el esquema efectivo antes de seleccionar persistencia. El criterio de separación física es diferencia de ciclo de vida, autorización, inmutabilidad o consistencia transaccional. Las relaciones públicas pueden resolverse con componentes y referencias; los registros legales y operativos no deben guardarse como texto libre en un artículo.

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

Implementación candidata L0: reutilizar el CMS editorial para ayuda, institucional, glosario y novedades con un componente común de metadatos/SEO, separar políticas y versiones por inmutabilidad, y extender mecanismos de aceptación y casos existentes si cumplen invariantes. La revisión y evidencia pueden inicialmente residir en Git y documentos de gate con referencias seguras; no crear un GRC completo en Strapi. Los registros de cumplimiento privados deben persistirse en mecanismos aptos para su integridad y control de acceso; no depender exclusivamente del draft/publish del CMS.

### 7.1. Registro editorial de ejemplo

```yaml
id: AY-21
familia: ayuda
tipo_documental: tutorial
titulo: Agendar y seleccionar especialista
slug: agendar-acompanamiento
audiencias: [beneficiario]
version_contenido: 0.1.0
estado: borrador
aplicabilidad:
  funcionalidad: acompanamiento.agenda
  version_funcional_verificada: null
  referencia_prueba: null
  requiere_gate: KH-11.10-R1
referencias:
  - ADR-009
  - CF-06
  - AY-20
  - AY-22
responsable_rol: OP
revisores: [TEC, ED]
seo:
  indexable: false
  canonical_url: null
```

No es una instrucción de publicación. Los campos `null` representan evidencia pendiente. Los IDs y títulos efectivos deben coincidir con MMC. Los enlaces a políticas y procedimientos se resuelven por ID y contexto, no copiando condiciones numéricas manualmente.

### 7.2. Estados y transiciones

```mermaid
stateDiagram-v2
  [*] --> inventariado
  inventariado --> borrador: fuentes identificadas
  borrador --> revision
  revision --> borrador: correcciones
  revision --> aprobado: revisores competentes
  aprobado --> programado: dependencias verificadas
  programado --> publicado: vigencia y gate
  publicado --> revision: nueva revision independiente
  publicado --> archivado: retiro autorizado
  archivado --> [*]
```

El tránsito de publicado a revisión crea una nueva revisión: no retira ni cambia la publicación vigente automáticamente. Para políticas se añade aprobación jurídica/operativa, vigencia efectiva y control de conflictos; nunca editar directamente el texto publicado. Una corrección material crea una nueva versión. Un retiro preserva la versión histórica y referencias contractuales; en caso de contenido dañino o filtración, se restringe acceso público y se conserva evidencia segura según procedimiento aprobado.

## 8. Centro de Ayuda: búsqueda, contexto y escalamiento

### 8.1. Experiencia

La portada ofrece búsqueda por preguntas y términos cotidianos, categorías por necesidad (cuenta, compras, recursos, aula, acompañamiento, proyectos, comunidad, autores, especialistas, soporte), accesos por rol y tareas frecuentes. Los artículos tienen resultado esperado, requisitos, pasos, excepciones, solución de problemas, siguiente acción y referencia a política cuando aplique. Un tutorial no promete comportamiento no verificado. La FAQ enlaza al artículo canónico cuando la respuesta requiere contexto.

Reutilizar `InlineHelp`, `HelpSectionCard` y la ayuda operativa previa si su comportamiento coincide con la versión real. Migrar contenido útil mediante mapeo ID–pantalla–tarea–rol; no copiar los 619 renglones sin depurar. En Studio, checkout, Mi Aprendizaje y Mi Acompañamiento, la ayuda breve no debe bloquear el proceso y el enlace completo debe permitir retornar con seguridad. No incluir tokens, códigos de reservas, identidad de usuario ni detalles de expediente en URLs de ayuda, parámetros de analítica o referers.

### 8.2. Búsqueda L0

Adoptar primero búsqueda textual normalizada en español (tildes, plurales, alias y términos antiguos), facetas de categoría y audiencia, ranking simple por título/tarea y glosario. Reutilizar el buscador existente si puede limitarse a una proyección pública aprobada. PostgreSQL FTS o índice local son candidatos, no decisión física definitiva. No exigir Qdrant, embeddings ni un servicio adicional para L0. Indexar solo revisiones públicas vigentes; despublicar/invalidar entradas y caché ante cambio. Las versiones históricas de políticas tienen acceso explícito y no se mezclan con resultados de actualidad por defecto.

Los filtros de rol son ayudas de descubrimiento; no confieren permisos. Sin resultados: mostrar alternativas de términos, categorías pertinentes y canal de atención. Las consultas de búsqueda pueden contener información privada; minimizar/depurar antes de retener o agregar, no enviarlas a terceros sin justificación.

### 8.3. Soporte

```mermaid
flowchart TD
  A[Necesidad] --> B[Ayuda contextual o busqueda]
  B --> C{Resuelto por autoservicio?}
  C -- Si --> D[Feedback voluntario]
  C -- No --> E[Canal humano y radicacion]
  E --> F[Clasificar y asignar responsable]
  F --> G[Resolver en dominio autorizado]
  G --> H[Notificar y cerrar con evidencia]
  H --> I[Patrones anonimizados de mejora]
  D --> I
  I --> J[Backlog editorial y de producto]
```

Chatwoot es candidato a canal existente, no autoridad automáticamente válida de PQR. Comprobar disponibilidad, roles, webhooks, exportación, radicado, relojes, seguimiento privado, retención y contingencia. Si no cubre requisitos, agregar un registro mínimo de casos con adaptación al canal, sin duplicar tickets ni exponer radicados. No condicionar reclamaciones legales al voto del artículo, autenticación o conversación con IA.

## 9. Centro de Confianza y políticas versionadas

### 9.1. Jerarquía de aplicación

```mermaid
flowchart TD
  N[Normativa aplicable y derechos irrenunciables] --> G[Marco general del operador Iwage]
  G --> P[Politicas del portal y avisos por finalidad]
  P --> C[Condiciones particulares de oferta y prestacion]
  C --> S[Snapshot y aceptacion aplicable a la adquisicion]
  S --> O[Controles y procedimientos de cumplimiento]
```

La jerarquía no permite que una condición particular restrinja derechos irrenunciables. Una modificación legal puede afectar contratos históricos según decisión jurídica; preservar el texto aceptado no equivale a congelar la ley. Resolver conflictos, jurisdicción y responsables antes de publicar. Política pública legible + texto completo + vigencia + versiones anteriores + canal operativo. No publicar una exención genérica de devoluciones de bienes digitales ni declarar certificación educativa por defecto.

### 9.2. Consolidación de documentos

| CF | Documento | POL | Revisor líder propuesto |
|---|---|---|---|
| CF-01 | Términos generales y condiciones de uso | 01,25 | JUR/DIR |
| CF-02 | Tratamiento de datos y aviso de privacidad | 02,03,06 | JUR/DAT |
| CF-03 | Cookies, almacenamiento y preferencias | 04 | DAT/TEC |
| CF-04 | Condiciones de compra y acceso | 07,09,11 | COM/FIN/JUR |
| CF-05 | Retracto, devoluciones, reversión y reclamaciones | 08 | JUR/SOP/FIN |
| CF-06 | Acompañamientos, cancelación y reprogramación | 10,14 | COM/PED/JUR |
| CF-07 | Calidad, evaluación y reconocimientos | 12,13 | PED/JUR |
| CF-08 | Evidencias, proyectos y portafolio | 15 | PED/DAT |
| CF-09 | Autoría, propiedad intelectual y licencias | 17,19 | ED/JUR |
| CF-10 | Comunidad, moderación y prestadores | 18,20,21 | COMU/JUR |
| CF-11 | Seguridad, IA e interoperabilidad | 05,22,23 | TEC/DAT/JUR |
| CF-12 | Accesibilidad, inclusión y participación | 16,24 | ED/TEC/JUR |

Conservar mapeo detallado MCN→CF del §5 de MCN-IC-001. La consolidación no impide avisos breves, anexos particulares, contratos de autores, acuerdos con prestadores u otros documentos jurídicamente diferenciados.

### 9.3. Publicación y resolución de versión

- Identidad estable CF y clave de ámbito (operador, marca, jurisdicción, tipo de oferta y audiencia si afecta condiciones). Versiones únicas; vigencia UTC y zona de presentación. Resolver exactamente una versión aplicable por ámbito o declarar error explícito, nunca elegir arbitrariamente una versión.
- Aprobación competente y hash del contenido canónico reproducible, incluyendo anexos contractuales referenciados. Definir serialización y normalización del hash; no computarlo sobre HTML mutable de presentación.
- Publicación atómica de versión y puntero vigente, con historial de aprobación, comunicación y fecha. Si el mecanismo no puede resolver versión aplicable, bloquear la acción contractual afectada y generar incidencia; la lectura de versiones públicas puede continuar.
- Mantener URL estable al texto vigente y URL permanente por versión. Históricos accesibles sin exponer aceptaciones individuales; excluir versiones reemplazadas del sitemap general y del índice de respuestas actuales. No canonicalizar una versión histórica como si su texto fuera idéntico al vigente.
- Una política en borrador, vencida, revocada o aplicable a otra marca no puede utilizarse en una adquisición nueva. La aceptación de una compra anterior se resuelve por referencia histórica, no por versión actual.

### 9.4. De política a control

| Promesa / condición | Regla y autoridad | Evidencia |
|---|---|---|
| Vigencia y acceso a un recurso | Oferta y snapshot Reservas; concesión Formación | NC-02/03; compra y acceso histórico |
| Cancelación/reprogramación | Política congelada; fecha real de agenda; derechos vinculados | NC-08, R1-03/04/05/12/13 |
| Devolución procedente | Caso autorizado y operación real de pago/finanzas | NC-04/05/06/22; constancia y conciliación |
| Privacidad de expediente | ACL y asignación real, consentimiento por finalidad | NC-10/12/13; R1-02/07 |
| Reconocimiento educativo | Clasificación de oferta y criterios pedagógicos | NC-17/23, GN-5 |
| Licencia y autoría | Licencia por versión y derechos documentados | NC-19 |
| Atención de reclamaciones | Radicado, seguimiento y plazos | NC-07/11 |
| Accesibilidad | Recorrido probado, alternativa y canal de barreras | NC-20; no declarar conformidad sin auditoría |

## 10. Aceptaciones contractuales, autorizaciones y preferencias

La interfaz diferencia (a) aceptación de condiciones necesarias para un contrato, (b) autorización de tratamiento cuando corresponda, (c) consentimientos específicos de evidencias, portafolio o grabaciones, y (d) preferencias opcionales de marketing, analítica y cookies. La aceptación de términos no autoriza usos de datos ilimitados. Las bases o excepciones de tratamiento deben documentarse cuando no corresponda autorización; no inventar un consentimiento como remedio técnico.

| Registro | Momento | Reglas |
|---|---|---|
| Aceptación contractual | Antes de confirmar la acción que la requiere | Versión, alcance, identidad, instante, acción inequívoca y evidencia; sin casillas premarcadas |
| Autorización de datos | Antes del tratamiento que la requiere | Finalidad separada, aviso aplicable, evidencia y revocación |
| Marketing / analítica opcional | Por selección explícita según aplicabilidad | Rechazo no impide funciones no relacionadas; baja efectiva |
| Publicación de portafolio/evidencia | Antes de exposición autorizada | Titularidad, alcance, destinatarios, revocación y retirada de proyecciones |
| Grabación | Fuera de piloto por defecto | No habilitar hasta procedimiento y autorización verificables |

Registro privado, recuperable y auditado. Minimizar IP, dispositivo y otras señales: conservar solo si necesidad y plazo aprobados. No almacenar tokens o secretos. Un cambio de preferencia revoca usos futuros según alcance y se propaga a integraciones; no borra automáticamente evidencia contractual o registros cuya conservación sea obligatoria. Registrar decisión de conservación, eliminación o anonimización, incluyendo backups y legal hold. Si la propagación falla, bloquear el uso opcional hasta reconciliar.

### 10.1. Snapshot comercial y consistencia entre aplicaciones

Reservas conserva la autoridad de la adquisición. Al crear la orden, valida las condiciones comerciales y referencias de política provenientes de fuentes de servidor, y congela identidad del operador/vendedor, oferta, líneas/componentes, moneda, importes, licencias, vigencias y condiciones aplicables. La aceptación se vincula al snapshot exacto; no se vuelve a consultar el precio o política actual para reconstruir una compra histórica. Mantener ADR-009 para derechos/ledger y ADR-010 para rutas, sin sustituir sus invariantes.

```mermaid
sequenceDiagram
  participant U as Usuario
  participant F as Formacion
  participant P as Registro politicas
  participant R as Reservas
  participant W as Pasarela
  U->>F: Selecciona oferta
  F->>P: Resolver version aplicable
  P-->>F: Versiones y hash
  F->>R: Cotizacion autenticada y referencias
  R-->>U: Resumen total y condiciones
  U->>R: Confirmacion y aceptacion expresa
  R->>R: Persistir orden snapshot y prueba
  R->>W: Iniciar pago autorizado
  W-->>R: Evento verificado de pago
  R->>R: Pago y outbox durable
  R-->>F: Evento por linea/componente
  F->>F: Activar derechos idempotentes
```

Si cambia la oferta/política antes de aceptación, renovar resumen y pedir nueva confirmación cuando corresponda; no modificar silenciosamente la orden aceptada. Si el registro de aceptación no puede persistirse, no iniciar pago; si el resultado del pago es ambiguo, reconciliar antes de reintentar. Para versiones anteriores no reconstruir evidencia inexistente: marcar legado y someter discrepancias a revisión.

## 11. Radicación, atención, reclamaciones y derechos de datos

El Centro de Confianza y Ayuda deben conducir a un procedimiento operativo real. No exigir una cuenta activa para recibir solicitudes cuando la obligación o el tipo de trámite requieran acceso sin autenticación. La radicación pública recoge únicamente datos necesarios, aplica protección antiabuso accesible y entrega número, fecha y hora; la consulta de detalles exige autenticación o mecanismo de verificación seguro. No usar un radicado secuencial como credencial.

### 11.1. Clasificación y estado

El caso puede contener varios motivos concurrentes; registrar relojes y decisiones por trámite cuando corresponda. Distinguir soporte técnico, reclamación directa, retracto, reversión por causal, incumplimiento, garantía, cancelación contractual, consulta/reclamo de datos, moderación, propiedad intelectual y reporte de seguridad. El operador autorizado puede reclasificar motivadamente sin perder fecha de recepción ni reiniciar indebidamente el plazo. Casos que incluyen datos sensibles o seguridad se asignan a un ámbito restringido.

```mermaid
stateDiagram-v2
  [*] --> radicado
  radicado --> clasificado
  clasificado --> en_atencion
  en_atencion --> requiere_informacion
  requiere_informacion --> en_atencion
  en_atencion --> decision_motivada
  decision_motivada --> ejecucion_pendiente: remedio aplicable
  decision_motivada --> notificado: sin ejecucion adicional
  ejecucion_pendiente --> conciliado
  conciliado --> notificado
  notificado --> cerrado
  cerrado --> en_atencion: reapertura justificada
```

La máquina de estados representa el procedimiento interno, no modifica términos legales ni habilita suspensiones automáticas. La respuesta y el remedio pueden tener vencimientos independientes. Un reembolso aprobado pero no ejecutado no cuenta como conciliado; preservar referencia de la operación financiera, resultado y notificación. Una solicitud de reversión requiere coordinación con los participantes que correspondan; no garantizar una decisión ajena a Iwagé.

### 11.2. Reloj jurídico configurable

Los plazos del §4 de MCN-IC-001 son referencia de diseño y requieren revisión jurídica antes de parametrizar. Conservar tipo de trámite, norma/version de regla, instante de recepción, evento legal de inicio, calendario y versión, zona civil, fecha límite, prórroga o subsanación autorizada con motivo, responsable y notificación. Usar instantes UTC y cómputo civil `America/Bogota`, con calendario de días hábiles colombianos validado. No equiparar días hábiles a días calendario ni cancelación de 24 horas del piloto a derecho legal de retracto.

| Trámite de referencia | Parámetro a validar | Prueba |
|---|---|---|
| Retracto procedente | Ejercicio en 5 días hábiles; devolución en máximo 15 días calendario cuando corresponda según norma y requisitos aplicables | NC-05 |
| Reversión | Ventana de 5 días hábiles para queja/aviso según causal y reglas de participantes | NC-06 |
| Reclamación directa | Respuesta en 15 días hábiles | NC-07 |
| Consulta de datos | 10 días hábiles; extensión legal motivada de hasta 5 adicionales si procede | NC-11 |
| Reclamo de datos | 15 días hábiles según regla de inicio; extensión motivada de hasta 8 si procede | NC-11 |
| Acuse de pedido | A más tardar día calendario siguiente al pedido, según MCN | NC-03 |
| Incidentes, retraso/indisponibilidad y otros | Revisar supuesto y regla específicos de MCN | NC-04/14 |

No convertir esta tabla en una política jurídica definitiva. Deben verificarse las fuentes oficiales vigentes, hechos del caso, excepciones, eventos de inicio y extensiones antes de comercializar. El motor alerta por vencimientos, registra incumplimientos y permite intervención humana; la caída del sistema no reinicia plazos. Debe existir procedimiento de contingencia, recepción alternativa y registro posterior sin falsificar hora de recepción.

### 11.3. Operación y escalamiento

SOP recibe y asigna; JUR valida excepciones y clasificación; FIN ejecuta y concilia remedios económicos; DAT atiende derechos de titulares; PED/OP valida prestación; TEC corrige incidentes técnicos. Asignar nombres, suplentes, contacto y SLA en KH-13.0. Un caso de soporte no puede acceder automáticamente al expediente pedagógico. Los agentes de atención no mutan un ledger, una reserva o un pago fuera de los procedimientos autorizados. La ejecución se delega a la autoridad del dominio, con referencia de caso, control de permisos e idempotencia.

## 12. Contratos lógicos e interoperabilidad

Los nombres siguientes representan capacidades, no endpoints existentes. En KH-13.0 se inventarían o reutilizarían rutas siguiendo contratos vigentes y ADR-009/010. Evitar duplicar APIs de Reservas. Los componentes del portal consumen una vista de lectura pública que no entrega borradores ni atributos privados.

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

### 12.1. Ejemplo sintético de referencia de políticas en snapshot

```json
{
  "schema_version": "1.0",
  "snapshot_ref": "example-snapshot-not-a-real-order",
  "offer_ref": "example-offer-version",
  "seller_ref": "pending-legal-identity",
  "policy_refs": [
    {"document_id": "CF-01", "version": "1.0.0", "content_hash": "<hash-of-approved-document>", "scope": "formacion"},
    {"document_id": "CF-04", "version": "1.0.0", "content_hash": "<hash-of-approved-document>", "scope": "purchase"}
  ],
  "acceptance_ref": "<durable-private-evidence-reference>",
  "correlation_id": "<unique-transaction-correlation>"
}
```

Ejemplo exclusivamente ilustrativo; los placeholders no son datos reales ni versiones aprobadas. El contrato físico se reconciliará con snapshot comercial vigente y referencias de orden/línea/componente. Firmar solicitudes entre sistemas con el mecanismo existente validado; fijar versión, emisor, audiencia, timestamp, nonce/replay protection y semántica de idempotencia. HMAC autentica al sistema, no autoriza al usuario individual. Resolver sujeto, pertenencia y permisos de cada operación desde fuentes confiables. No exponer payloads privados en el frontend.

### 12.2. Eventos candidatos

`editorial.revision_published`, `policy.version_effective`, `policy.acceptance_recorded`, `privacy.authorization_changed`, `support.case_registered`, `support.case_resolved`, `support.remedy_reconciled` representan necesidades lógicas de sincronización. Solo implementar eventos con consumidor real; preferir lectura directa autorizada si evita infraestructura innecesaria. Si un evento afecta un derecho, autorización, compromiso u obligación entre dominios, persistirlo durablemente con la transición local, idempotencia, entrega reintentable, reconciliación y detección de eventos fuera de orden. No anunciar éxito definitivo tras una transición remota ambigua. Para eventos de publicación, invalidar índice y caché y monitorear divergencias. Contratos contienen referencias mínimas, no copias de expedientes ni identificadores innecesarios.

## 13. Portal institucional: identidad y comunicación

WP-IC-001 es la fuente narrativa propuesta, MMC conserva los IDs INS. Cada página tiene propósito, público, afirmaciones comprobables, relaciones y CTA. El relato de origen debe diferenciar historia documentada, motivación del fundador y visión. La misión y visión requieren aprobación; no inventar cronología, cifras, alianzas, acreditaciones ni impacto. Evidencias de aprendizaje y portafolio se publican únicamente con permisos y consentimiento aplicable.

| Dimensión | Regla editorial |
|---|---|
| Identidad | Conocimiento adquirido y aplicado; aprender, experimentar, aplicar y compartir |
| Origen | Bitácoras, documentos y testimonio autorizado, fechas solo verificadas |
| Metodología | Distinguir recurso, oferta, ruta, objetivo, proyecto, actividad y evidencia |
| Laboratorio vivo | Experimentos y resultados verificables; límites de generalización |
| Ecosistema | Seis negocios y recursos transversales; estado real de cada integración |
| Calidad | Explicar curaduría, fuentes y revisión; no confundir método con certificación |
| Impacto | Evidencia y método; diferenciar resultado, hipótesis y atribución causal |
| Futuro | Hoja de ruta claramente identificada, no CTA de capacidades no liberadas |

Integrar entradas desde catálogo, home, recursos y footer; permitir que una persona comprenda la propuesta antes de crear cuenta. Relacionar metodología con ejemplos de recursos y rutas existentes, sin obligar a pasar por marketing para llegar a Ayuda o Confianza.

## 14. Gobernanza editorial, Studio y seguridad

### 14.1. Roles y responsabilidades

| Rol lógico | Responsabilidad |
|---|---|
| DIR | Aprobación institucional, asignación de propietarios, decisión de liberación |
| ED | Inventario, redacción, taxonomía, relaciones, SEO y mantenimiento |
| TEC | Validación de UI, comportamiento, contratos, seguridad y despliegue |
| PED | Validación pedagógica, recursos, rutas, reconocimientos y especialistas |
| JUR | Revisión normativa, contratos, políticas, excepciones y clasificación |
| DAT | Inventario de tratamientos, autorizaciones, derechos y privacidad |
| COM/FIN | Oferta, pago, facturación, devoluciones y liquidación según competencia |
| SOP/OP | Procedimientos, atención, casos y validación operativa |
| COMU | Conducta, moderación y comunidad |

Estos son roles de responsabilidad, no enums ni permisos ya existentes. Mapearlos a RBAC real. Reutilizar patrones de Studio guiado con un espacio editorial diferenciado. Un especialista habilitado para acompañamiento no adquiere permiso para editar políticas, gestionar casos ajenos o publicar institucional. Evitar autoaprobación de políticas y procedimientos críticos; equipos pequeños pueden utilizar revisión externa documentada en lugar de inventar cuentas ficticias. La API aplica RBAC/ACL, no solo la navegación.

### 14.2. Flujo de publicación

Inventario → fuentes y ámbito verificados → borrador → revisión técnica/pedagógica → jurídica/operativa si corresponde → aprobación → gate de dependencias → publicación → revisión periódica. La revisión incluye referencia al commit o versión funcional y prueba ejecutada; el aprobador valida específicamente el alcance que conoce. Cambios en interfaces, rutas, contratos, políticas, taxonomía o proveedores abren tarea de revisión. Un release que afecta una instrucción crítica exige actualizarla o restringir la funcionalidad afectada. Integrar esta regla en el sistema de validación del proyecto previa reconciliación de `validation-policy.yaml` y CI.

### 14.3. Controles mínimos de seguridad

- Separación estricta de proyección pública, borradores y registros privados; permisos Strapi mínimos y API server-side. No token de administración en el navegador. No confiar en `populate=*` o filtros de cliente para impedir fuga de campos.
- Sanitización de Markdown/HTML, enlaces, embeds, archivos, imágenes y metadatos; evitar scripts, XSS, contenido activo no autorizado y enlaces con datos personales. Validar entradas y restricciones de publicación.
- Protección CSRF cuando aplique, cookies de sesión seguras, autenticación y autorización por objeto, rate limiting y gestión de errores sin revelar información sensible. La radicación sin cuenta requiere mecanismo antiabuso compatible con accesibilidad.
- Registros de auditoría con acceso restringido, control de retención, referencias pseudonimizadas cuando sea suficiente y preservación de evidencia. No almacenar solicitudes, consentimientos, información de pagos o expedientes en analytics, Qdrant público, Git o capturas sin sanitización.
- Caché pública solo de contenido público; rutas autenticadas y seguimiento privado con políticas apropiadas de no almacenamiento compartido. `robots.txt` y `noindex` no constituyen autorización. Verificar usuarios distintos, cambio de sesión y modo offline.
- Inventario de proveedores, scripts, cookies y datos transferidos; protección de menores y sensibles según DN-06/07/08/11. No habilitar funciones opcionales con base en consentimiento implícito o estado de SSO.

## 15. SEO, accesibilidad y rendimiento

Astro debe ofrecer HTML legible por usuarios y rastreadores para las páginas públicas; reutilizar layouts y componentes SEO existentes cuando se confirme su implementación. SEO es propiedad del contenido y su publicación, no de las aceptaciones ni casos privados.

| Control | Resultado exigido |
|---|---|
| Canonical y slug | URL estable, única por contenido; redirecciones permanentes verificadas al cambiar rutas; alias no duplican páginas |
| Sitemap | Solo páginas públicas, indexables, canónicas y vigentes; actualizar tras publicación/retiro |
| Históricos | Acceso por versión estable, fuera de búsqueda vigente y sitemap general; no eliminar evidencia contractual |
| Metadatos | Title, description, Open Graph y breadcrumbs coherentes, sin promesas falsas |
| Datos estructurados | Organization, Article, BreadcrumbList u otros pertinentes al contenido real; no prometer rich results FAQ |
| Enlazado | Catálogo ↔ Ayuda ↔ Confianza ↔ Nosotros; enlaces contextuales a soporte y políticas; detectar huérfanos y rotos |
| Privacidad | Rutas privadas protegidas por autorización, fuera de sitemap e índice; pruebas de fugas y caché |
| Accesibilidad | Objetivo WCAG 2.2 AA sujeto a verificación de aplicabilidad, pruebas teclado, foco, lector, contraste, semántica, formularios, alternativas a PDF |
| Rendimiento | Presupuestos y métricas móviles definidos en KH-13.0; evitar cargas pesadas y scripts innecesarios; medir conexiones limitadas |
| Divulgación | Search Console/Bing según disponibilidad, medición minimizada; indexación no garantizada |

El footer facilita acceso a los tres centros, contacto, datos del operador, derechos de datos, reclamaciones y referencias a autoridad competente cuando proceda. En el checkout mostrar las condiciones específicas y los enlaces pertinentes antes de confirmar; no depender del footer para obligaciones precontractuales. Los recorridos críticos deben ser navegables sin conocimientos técnicos y sin IA.

## 16. Analítica, revisión continua y asistente futuro

Métricas L0: cobertura de tareas críticas; piezas aplicables aprobadas; búsquedas sin resultados; utilidad voluntaria de artículos (no equivale a resolución); escalamiento y vencimientos; tiempo de actualización tras cambios; enlaces rotos; páginas públicas válidas indexadas; incidencias por divergencia política/UI. Establecer línea base antes de fijar metas, propietario y frecuencia. No rastrear indefinidamente consultas con datos personales ni convertir ayuda en captación comercial sin autorización.

La IA de ayuda se difiere a KH-13.12 (P1). Debe utilizar un corpus acotado de revisiones aprobadas y políticas vigentes, con ámbito y versión, citas verificables, mecanismo de retirada, abstención y escalamiento. No consultar expedientes, pagos individuales, casos privados o perfiles no autorizados. No tomar decisiones de retracto, devolución, habilitación o clasificación jurídica. Resistencia a instrucciones maliciosas en documentos y pruebas de acceso cruzado; si no puede determinar versión aplicable, derivar a atención humana. No habilitar funciones por el mero hecho de existir Qdrant/RAG.

## 17. Reconciliación, migración y rollout

1. **Inventario KH-13.0:** confirmar ramas/SHA, ADR-010 y taxonomía efectiva, ayuda operativa, schemas, roles, páginas, layouts, SEO, búsqueda, soporte, contratos de Reservas, autenticación, cookies, tratamientos, recursos de staging y estado de R1. Registrar brechas, responsables, versiones y evidencia; no revertir trabajo local.
2. **Diseño detallado:** acordar entidades físicas mínimas, índices, ACL, semántica de versiones, autoridad de registros, contrato de snapshot y PQR, calendario legal revisado y procedimientos. Comparar alternativas de soporte; no crear colecciones por inercia.
3. **Migración aditiva:** introducir capacidades sin renombrar recursos ni modificar IDs de compras previas; mapear ayuda existente a AY; preservar alias, redirecciones, contenido y permisos. Importar Markdown idempotentemente con validación de estructura, relaciones, slug y versión. Importaciones de borradores no equivalen a aprobación.
4. **Staging:** datos sintéticos, respaldos, ensayo de restore, pruebas de contratos y UI, revisión de políticas y de publicación, verificación de no fuga. Separar flags de edición, publicación informativa, checkout y rutas F2.
5. **Publicación informativa:** únicamente páginas aprobadas con controles aplicables; no captar datos ni anunciar ventas no habilitadas. Mantener canal de atención efectivo según alcance. Revisar términos y privacidad incluso si no hay compra.
6. **Comercialización:** autorización separada GN-4; demostrar cierre de P0, condiciones jurídicas, pago real autorizado, conciliación, atención, factura y derechos. No usar Wompi Sandbox como venta pública.
7. **Rollback:** desactivar nuevas publicaciones/adquisiciones afectadas sin perder radicados, aceptaciones, versiones de políticas, obligaciones, derechos o casos activos. Preservar rutas históricas, ejecutar invalidación de caché e índice, no borrar movimientos. Restore de datos solo con plan de reconciliación para obligaciones generadas después del backup.

## 18. Roadmap de referencia KH-13

| Bloque | Capacidad | Dependencia de cierre | Prioridad |
|---|---|---|---|
| KH-13.0 | Reconciliación técnica, normativa, editorial y numeración | Aprobación para diagnóstico | P0 |
| KH-13.1 | Arquitectura de información, tipos, relaciones e infraestructura | Gate de entrada | P0 |
| KH-13.2 | Centro de Ayuda y búsqueda | 13.1 | P0 |
| KH-13.3 | Ayuda contextual y migración | 13.1/2 | P0 |
| KH-13.4 | Centro de Confianza, versiones y relación control/evidencia | 13.1, decisiones jurídicas de diseño | P0 |
| KH-13.5 | Aceptaciones, autorizaciones y trazabilidad con Reservas | 13.4, contratos aprobados | P0 |
| KH-13.6 | Portal institucional, glosario y narrativa | 13.1, WP aprobado por alcance | P0 |
| KH-13.7 | Studio editorial, roles y workflow | 13.1; transversal a 2–6 | P0 |
| KH-13.8 | Navegación, SEO, accesibilidad y privacidad | 13.2/4/6/7 | P0 |
| KH-13.9 | Atención, PQR, reloj, soporte y retroalimentación | 13.4/5 para cierre, diseño desde 13.0 | P0 |
| KH-13.10 | Producción y validación de contenidos | Paralela; cierre con dependencias de cada unidad | P0 |
| KH-13.11 | Gate integral, publicación y autorización de lanzamiento | Todos los P0 aplicables; GN según modalidad | P0 |
| KH-13.12 | Asistente de ayuda fundamentado | 13.11, evaluación de privacidad y seguridad | P1 |

No interpretar el orden como mandato para posponer PQR o legal hasta finalizar la interfaz: contratos, atención, privacidad, controles y revisión normativa se trabajan desde el diseño. El plan maestro posterior detallará tareas, responsables, pruebas y dependencias. ADR-010 sigue siendo un programa independiente de composición; GN-5 aplica al alcance nuevo sin impedir la publicación de capacidades anteriores efectivamente autorizadas.

## 19. Gates y aceptación

| Gate | Condición verificable | Estado inicial |
|---|---|---|
| GN-0 Identidad y aplicabilidad | Operador, vendedores, responsables de datos, régimen y clasificación de ofertas; DN registrados | Pendiente |
| GN-1 Diseño y aprobación | ADR-011 y contratos, políticas/procedimientos aprobados por competencia, responsabilidades y modelo físico | Pendiente |
| GN-2 Controles efectivos | Pruebas NC aplicables, ACL, persistencia, PQR, obligaciones comerciales y R1 de KH-11 según alcance | Pendiente |
| GN-3 Publicación informativa | Identidad/ayuda/confianza validadas, contacto, privacidad y accesibilidad; sin promesas de funciones no liberadas | Pendiente |
| GN-4 Comercialización pública | Pagos reales autorizados, factura, reclamaciones, devoluciones, prestación, conciliación, aceptación y decisión GO expresa | Pendiente |
| GN-5 Fase 2 e Iwagé Conecta | Clasificación de nuevas ofertas, permisos, contratos, prácticas de reconocimiento de derechos, datos y relación de actores | Pendiente para ampliaciones |

Los gates se aplican por alcance: GN-3 no exige necesariamente un checkout real si la divulgación no vende, pero sí los controles aplicables al sitio informativo. GN-4 no puede superarse mediante un texto publicado o acta de sandbox. GN-5 no autoriza Conecta ni cambios de autoridad de dominio. Cualquier exclusión de aplicabilidad debe justificarse y aprobarse mediante DN/MCN, no por ausencia de implementación.

### 19.1. Matriz de trazabilidad de requisitos derivados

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

### 19.2. Pruebas de tareas y cobertura editorial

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

### 19.3. Pruebas normativas y de operación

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

### 19.4. Protocolo de aceptación

Las 16 pruebas editoriales y 24 normativas se conservan con sus IDs; son 40 casos de referencia no ejecutados en este ADR. No sustituyen pruebas de seguridad, contratos, concurrencia, recuperación, migración ni regresión de los dominios existentes. El agente deberá registrar entorno, SHA de ambos repositorios, actor, precondiciones, pasos, resultado esperado/observado, PASS/FAIL/BLOCKED o no aplicable motivado, evidencia sanitizada, responsable y fecha. Validar UI con navegador, endpoints con autorización real, persistencia e idempotencia sobre PostgreSQL y comportamiento ante reinicios. No aceptar una aserción sobre la existencia de código como prueba del procedimiento real.

## 20. Decisiones pendientes y riesgos

### 20.1. Decisiones normativas heredadas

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

### 20.2. Decisiones arquitectónicas de reconciliación

| ID | Pendiente | Resultado necesario |
|---|---|---|
| DA-01 | Registrar ADR-011 en KH-13 y conservar ADR-010/KH-12 | Mapa de referencias y corrección localizada |
| DA-02 | Determinar esquema editorial físico mínimo y mecanismo de revisión | Reutilización vs extensiones justificadas, ACL y pruebas |
| DA-03 | Confirmar fuente de identidad y registros privados de consentimiento | Contrato y responsables, evitar duplicidad |
| DA-04 | Confirmar autoridad de radicado y canal Chatwoot u otro | PQR sin cuenta cuando corresponda, seguimiento y reloj probados |
| DA-05 | Resolver políticas aplicables y su referencia en snapshot vigente | Contratos compatibles y evidencia recuperable |
| DA-06 | Elegir búsqueda e invalidación según infraestructura | Índice exclusivamente público y recuperación tras fallo |
| DA-07 | Confirmar estado de TAX-01, ADR-010 y R1 | Matriz de funcionalidad liberada vs futura; no alterar contratos históricos |
| DA-08 | Establecer roles nominales, revisión, indicadores y presupuesto editorial | Responsables y mecanismos de gate aprobados |

### 20.3. Riesgos y controles

| Riesgo | Mitigación | Bloqueo |
|---|---|---|
| Ayuda obsoleta frente a UI | Mapeo contextual, SHA y prueba por recorrido, gate de release | Procedimiento crítico no validado |
| Política mutable invalida evidencia | Versión inmutable y snapshot/aceptación correlacionados | Compra sin versión inequívoca |
| Publicar condiciones incumplibles | MCN→CF→control→prueba; revisión jurídica y operativa | Promesa material sin mecanismo |
| PQR sin respuesta o sin trazabilidad | Radicado durable, reloj legal, suplentes y contingencia | Comercialización sin canal efectivo |
| Filtración de expedientes o aceptaciones | Proyección pública explícita, ACL, caché, pruebas negativas | Cualquier fuga material |
| Duplicidad de identidad entre aplicaciones | Reutilizar SSO y referencias de dominio; no fusionar por correo | Integración sin autorización |
| Rutas vendidas sin clasificación | Gate GN-5, clasificación por oferta completa | Oferta afectada |
| Automatización jurídica incorrecta | Revisión humana, motivos y excepciones, plazos verificados | Remedio no ejecutable o decisión no autorizada |
| Sobredimensionamiento CMS/GRC | Mínimo físico y criterios de extracción; P1 IA diferida | Diseño con duplicación injustificada |
| Relato institucional exagerado | Evidencia, revisión WP y etiquetas presente/futuro | Afirmaciones materiales no verificadas |
| Rollback pierde obligaciones | Flags por capacidad, compatibilidad y reconciliación | Sin recuperación ensayada |
| SEO expone datos | Autorización real, sitemaps/índice públicos, pruebas de dos usuarios | Datos privados accesibles |

## 21. Consecuencias de la decisión

**Positivas:** autonomía del usuario, coherencia institucional, menor duplicidad de contenidos, trazabilidad de condiciones comerciales, mantenimiento asociado a cambios funcionales y una base para interoperabilidad futura. El lanzamiento puede realizarse por alcance sin confundir publicación informativa con venta pública.

**Costos:** requiere revisión editorial permanente, responsables jurídicos y operativos, pruebas de atención y consentimiento, contratos entre dominios y disciplina de publicación. Un CMS por sí solo no resuelve integridad ni cumplimiento. Los 72 contenidos iniciales requieren fuentes y revisión; su número no demuestra utilidad o cobertura.

**Renuncias conscientes:** no crear un portal independiente por cada centro, no extraer un servicio legal transversal prematuramente, no construir un motor RAG de ayuda para L0, no automatizar decisiones jurídicas, no reemplazar ADR-010, no convertir toda política o artículo en recurso comercial. La generalización a otros proyectos se evaluará con evidencia de necesidad y ADR posterior.

## 22. Entregables y condición de aprobación

```text
docs/
  kh-00/adr/
    ADR-009-...md
    ADR-010-...md  # rutas por objetivo/proyecto; nombre efectivo por verificar
  kh-13/
    ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md
    01-white-paper-identidad-iwage-conocimiento.md
    02-benchmark-ayuda-confianza-comunicacion-institucional.md
    03-matriz-maestra-contenidos.md
    04-matriz-cumplimiento-normativo.md
    05-informe-reconciliacion-kh-13-0.md
    README.md  # plan maestro KH-13
    GATE-ENTRADA-KH13.md
    GATE-KH-13-EVIDENCIAS.md
    CHANGELOG.md
```

Ubicaciones sugeridas; revisar convención real. El informe KH-13.0 deberá verificar fuentes de verdad, diferencias AS-IS/TO-BE, requisitos REQ/MCN, dependencias de ADR-009/010, inventario de tratamientos y soportes, alcance físico mínimo, R1 y riesgos, responsables y evidencias de regresión. El plan KH-13 se derivará de ese informe, no sustituye aprobación. Este ADR puede aprobarse como decisión conceptual sin aprobar automáticamente todas las políticas o habilitar operaciones comerciales.

| Aprobación | Alcance | Estado |
|---|---|---|
| Responsable del proyecto | Identidad, alcance, numeración y arquitectura | Pendiente |
| Responsable técnico | Reconciliación, contratos, esquema, seguridad y migración | Pendiente |
| Responsable editorial/pedagógico | Taxonomía, contenidos y naturaleza de oferta | Pendiente |
| Jurídico / protección de datos | Aplicabilidad, políticas, contratos y tratamientos | Pendiente |
| Operación / finanzas | Atención, remedios, facturación, conciliación | Pendiente |
| Gate de implementación | Autorización separada tras diseño y reconciliación | Pendiente |
| Gate de lanzamiento | GN-3/4/5 según alcance | Pendiente |

## 23. Referencias y control de versiones

### 23.1. Documentación rectora

- `White-Paper-Identidad-Iwage-Conocimiento-v0.1.0.md` — WP-IC-001, secciones 2–8, 12–16 y 19–23.
- `Benchmark-centros-ayuda-confianza-identidad-Iwage-v0.1.0.md` — BM-IC-001, secciones 7–16, requisitos REQ-01–16 y registro de fuentes §18.
- `Matriz-Maestra-Contenidos-Iwage-Conocimiento-v0.1.0.md` — MMC-IC-001, TAX-01, inventarios AY/CF/POL/INS/GLO, flujo editorial, lotes y pruebas T.
- `Matriz-Cumplimiento-Normativo-Iwage-Conocimiento-v0.1.0.md` — MCN-IC-001, matriz de obligaciones §3, plazos §4, políticas §5, arquitectura §6, pruebas §8, DN/GN §9 y registro oficial de fuentes §11.
- ADR-009 v0.2.0 y KH-11 / KH-11.10-R1 — antecedentes de acompañamiento, reglas comerciales congeladas y correcciones bilaterales.
- ADR-010 — rutas de conocimiento aplicado asociadas a objetivos/proyectos (identificador y propósito establecidos por el titular; cotejar texto vigente en KH-13.0).

### 23.2. Referentes normativos y técnicos de diseño

Se remite al registro N01–N22 de MCN-IC-001 para URLs, artículos, límites de verificación y fecha de consulta. En particular, Ley 1480 de 2011 y Ley 2439 de 2024, Ley 1581 de 2012 y Decreto 1074 de 2015, Ley 527 de 1999, Decreto 1075 de 2015, régimen de autoría y licenciamiento, facturación, atención y comunicaciones comerciales. La sentencia C-192 de 2026 y demás referencias de MCN requieren validación del texto y aplicabilidad por asesor competente; este ADR no realiza una nueva interpretación jurídica ni certifica su vigencia. La lista no sustituye inventario normativo actualizado.

Referentes técnicos heredados del benchmark: [Diátaxis](https://diataxis.fr/), [Google Search Central](https://developers.google.com/search/docs), [WCAG 2.2](https://www.w3.org/TR/WCAG22/). Se adoptan como orientación de diseño y calidad, no como certificación ni como obligación uniforme para todos los operadores. El uso de una recomendación técnica deberá traducirse a un control verificable.

### 23.3. Historial

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1.0 | 2026-12-06 | Decisión inicial reconciliada con cuatro entregables de KH-13; reserva ADR-010 para rutas y asigna ADR-011 a capa editorial, ayuda, confianza e identidad; 18 decisiones, contratos, riesgos, gates y pruebas heredadas. |

**Estado de cierre documental:** Propuesto. **Ejecución técnica:** no realizada. **Siguiente acción:** aprobar alcance conceptual y realizar KH-13.0, verificando el entorno efectivo y las decisiones de aplicabilidad antes de implementar. No se autoriza apertura comercial ni se considera satisfecho ningún requisito normativo por la existencia de este ADR.
