---
id: ADR-014
title: Arquitectura de experiencia y sistema de diseño de Iwagé Conocimiento
version: 0.1.0
status: Aceptada — G014-0 constancia promotor (2026-12-07); G014-1 en cierre documental (KH-14.1)
date: 2026-12-07
product: Iwagé Conocimiento
scope: experiencia, presentación, componentes y continuidad del ecosistema
depends_on:
  - IC-UX-001@0.1.0
  - IC-UX-002@0.1.0
  - IC-UX-003@0.2.0
  - IC-UX-004@0.1.0
  - IC-UX-005@0.1.0
---

# ADR-014 — Arquitectura de experiencia y sistema de diseño

**Estado:** Aceptada como marco de trabajo por el promotor el 2026-12-07 (constancia G014-0). La aceptación autoriza **documentar** la reconciliación KH-14 (I0 + I0.1) y **preparar** la adopción mediante Plan Maestro (KH-14.2). **No autoriza** todavía cambios de código, datos, infraestructura, despliegue, permisos ni contratos. Las decisiones DEC-EXP (opción E), DEC-IDS (opción B), DEC-SCOPE (opción A) y la autorización de I0.5 como pre-IDS quedaron registradas en `REC-06-Decisiones.csv` y `REC-06-Acta.md`. Numeración indicada por el promotor; sin colisión con ADR previas. No reemplaza automáticamente ADR anteriores.

## 0. Resumen de la decisión

Se propone adoptar una arquitectura de experiencia orientada al conocimiento aplicado, bajo la dirección creativa **Knowledge Studio (Estudio de conocimiento aplicado)** y soportada por el **Iwagé Design System (IDS)**, con un núcleo compartible y una extensión especializada en Conocimiento. La experiencia articula seis momentos flexibles: explorar, comprender, preparar, experimentar, implementar y compartir. Documentar, reflexionar y aprender atraviesan todos los momentos. Se preserva el acceso puntual a recursos, sin imponer proyectos o experimentos a todo visitante.

La interfaz traduce los contratos existentes a estados, acciones y composiciones comprensibles; nunca sustituye la autoridad del dominio. Se adopta una estrategia incremental sobre el producto actual, con reconciliación previa, reutilización de componentes y validación en staging. La construcción de capacidades nuevas se decide y planifica aparte si modifica el dominio, su seguridad o los contratos interportal.

**Decisión solicitada al promotor:** aprobar esta arquitectura como marco de trabajo y autorizar posteriormente una reconciliación de solo lectura. La aprobación de la ADR no constituye aprobación de cada token, prototipo o funcionalidad nueva, ni autorización de lanzamiento.

## 1. Contexto, evidencia y problema

El portal evolucionó desde una oferta de recursos y cursos hacia conocimiento aplicado, rutas por objetivos, acompañamiento, evidencias y articulación territorial. La experiencia debe reflejar este modelo sin convertirse en un marketplace genérico ni en un gestor de proyectos obligatorio. IC-UX-001 registra hallazgos de identidad, disponibilidad, recomendaciones, viabilidad de rutas, estados vacíos, continuidad, confianza, accesibilidad y percepción generalista. La observación pública es una línea base fechada, no una afirmación sobre el estado actual de producción.

En particular, la oferta de una ruta con dependencias requeridas no disponibles y las relaciones poco pertinentes observadas en BioCorral evidencian que un cambio cosmético no basta. Deben comprobarse contra los datos y reglas actuales antes de corregir. No se debe alterar disponibilidad o inventar contenido para que una pantalla coincida con el prototipo.

| Insumo | Versión vigente para esta ADR | Papel |
|---|---|---|
| IC-UX-001 | 0.1.0 | UX-01–14; diagnóstico y benchmark |
| IC-UX-002 | 0.1.0 | Dirección artística, tres expresiones, criterios visuales |
| IC-UX-003 | **0.2.0** | AX01–13, IX01–13, S01–17, J01–07, V01–18 |
| IC-UX-004 | 0.1.0 | IDS, B01–11, P01–08, K01–18, 101 tokens candidatos |
| IC-UX-005 | 0.1.0 | Prototipo navegable, fixtures, evidencia de pruebas locales y límites |

**Precedentes a reconciliar:** ADR-010 (rutas por objetivos), ADR-011 (arquitectura editorial, orientación, confianza y transparencia), KH-13 (implementación editorial), contratos de cuenta/pagos/ACL y otras ADR/KH vigentes. Las denominaciones de ADR-010/011 se toman de la conversación y los IC-UX; no se ha inspeccionado su texto completo ni el árbol actual del repositorio. Incluir ADR-012/013 y cualquier ADR posterior o paralela en el inventario, sin asumir su contenido.

## 2. Fuerzas y restricciones

| Fuerza | Implicación |
|---|---|
| Diferenciación de Iwagé | Identidad territorial, editorial, técnica y humana |
| Aplicación real | Resultados, requisitos y evidencias, no solamente consumo de cursos |
| Consulta puntual | No forzar inscripción, proyecto o secuencia para una pregunta simple |
| Confianza | Mostrar procedencia, licencia, versión, madurez y disponibilidad cuando corresponda |
| Continuidad | Respetar cuenta, pagos, reservas, permisos y fuente de verdad existentes |
| Evolución sostenible | Reutilizar antes de adaptar o crear; evitar duplicación y migraciones innecesarias |
| Campo y movilidad | Legibilidad, red degradada, teclado, móvil y recuperación explícita |
| Gobernanza | Decisiones, componentes, tokens y excepciones trazables y versionados |

Fuera de alcance: cambiar modelo comercial, licencias o taxonomías por iniciativa del rediseño; migrar frameworks; construir un gestor experimental universal; imponer nuevas integraciones, PWA/offline, IA, pagos o cuentas a otros productos; modificar infraestructura o datos de producción; declarar certificación de accesibilidad. Tampoco se exige reproducir literalmente el HTML de IC-UX-005.

## 3. Alternativas consideradas

| Alternativa | Ventajas | Límites y costos | Resolución propuesta |
|---|---|---|---|
| A. Mantener interfaz, aplicar cambios cosméticos | Menor alcance inicial | No resuelve intención, estados, rutas ni recomendaciones | Descartar como estrategia global; permitir ajustes puntuales |
| B. Marketplace/LMS convencional | Patrones familiares y rapidez de catálogo | Reduce aprendizaje aplicado a compra, curso y certificado | Descartar como modelo dominante; conservar patrones útiles |
| C. Knowledge Studio con IDS modular y evolución incremental | Identidad diferenciada, contratos trazables y reutilización futura | Exige disciplina de componentes, revisión y pruebas | **Seleccionada como propuesta** |
| D. Reescritura de frontend o plataforma integral del ecosistema | Libertad de arquitectura | Riesgo alto de regresión y duplicación; sin evidencia de necesidad | No autorizada; ADR separada si inventario demuestra necesidad |

La selección C prioriza calidad de experiencia y continuidad operativa sobre una renovación visual aislada o una reescritura. La elección no presupone librería de componentes, framework, monorepo ni organización de paquetes específica.

## 4. Decisiones arquitectónicas

Se usan identificadores `D014-xx` para decisiones de esta ADR, sin sustituir los identificadores de los entregables. Todas quedan propuestas hasta aprobación. **N** = principio normativo al aprobar la ADR; **C** = candidato sujeto a reconciliación; **E** = evolución condicionada por capacidad de dominio.

| ID | Decisión | Clase | Trazabilidad principal |
|---|---|---|---|
| D014-01 | Iwagé Conocimiento es la identidad institucional; Knowledge Studio es dirección creativa, no marca adicional | N | UX-01/08; AX01; PX01 |
| D014-02 | Seis momentos flexibles y documentación transversal proporcional; no workflow universal | N | AX13; IX13; V17/18 |
| D014-03 | Separar descubrimiento público y operación personal, con continuidad contextual | N | AX01/07/11; S01–17 |
| D014-04 | Inventario lógico único; vistas editorial, biblioteca y rutas sin duplicar contenido | N | AX02/03/04; IX01/02 |
| D014-05 | Tres expresiones de interfaz con identidad común | N | IC-UX-002; PX08 |
| D014-06 | IDS modular: fundamentos, componentes base, patrones compartidos, dominio, plantillas y gobernanza | N | IC-UX-004; B/P/K |
| D014-07 | Tokens primitivos → semánticos → componente; JSON/CSS candidatos reconciliados con build e identidad | C | IC-UX-004; G2/G3 |
| D014-08 | Estado de interfaz derivado de fuente autorizada; bloqueo y CTA honestos | N | AX05/07/12; IX03/04/07; V06/08/09 |
| D014-09 | Progreso pedagógico, implementación, hitos y publicación independientes | N | AX10; IX05/06/12; V13/14 |
| D014-10 | Experimentación y decisión de escalamiento explícitas cuando proceda; nuevas capacidades no implícitas | N/E | AX13; K10–14; V17/18 |
| D014-11 | Recomendaciones justificadas por propósito y relación; vacío válido | N | AX04; K04; V05 |
| D014-12 | Continuidad interportal sin cuentas, permisos, pagos o registros duplicados | N | AX07/12; P04/06; V08/09/16 |
| D014-13 | Confianza, privacidad, ayuda y recuperación transversales; no publicación automática | N | AX06/08/09; P05/07/08; V07/10–12/14 |
| D014-14 | Objetivo WCAG 2.2 AA, rendimiento y diseño para campo; pruebas antes de liberar | N | AX08; V10/11; IC-UX-004 §9 |
| D014-15 | Prototipo como contrato de intención visual, no arquitectura de ejecución | N | IC-UX-005; PX02/04/05 |
| D014-16 | Reutilización incremental, gobernanza del IDS, reconciliación, staging y rollback | N | AX12; V16; gates IC-UX-004/005 |

## 5. Arquitectura de experiencia

```mermaid
flowchart LR
  E[Explorar] --> C[Comprender] --> P[Preparar] --> X[Experimentar]
  X --> D{Evaluar resultados y requisitos}
  D -->|Repetir o ajustar| X
  D -->|Detener o pedir apoyo| P
  D -->|Condiciones satisfechas| I[Implementar]
  P -.->|Práctica directa autorizada| I
  I --> S[Compartir voluntariamente]
  S -.-> E
  M[Documentar · reflexionar · aprender] --- E
  M --- C
  M --- P
  M --- X
  M --- I
  M --- S
```

El grafo expresa relaciones de experiencia, no una máquina de estados obligatoria ni una autorización automática. Una consulta puntual puede finalizar tras comprender o preparar. Un procedimiento conocido puede pasar a implementación si cumple criterios técnicos, legales y de seguridad. El escalamiento de ensayos depende de condiciones de dominio, no del color o estado de un componente UI.

| Momento | Resultado | Patrones candidatos |
|---|---|---|
| Explorar | Oportunidad o recurso pertinente | K01/K02, P03 |
| Comprender | Conocimiento y contexto | K03/K08, P05 |
| Preparar | Diagnóstico, requisitos y plan | K05/K06/K09 |
| Experimentar | Ensayo acotado y decisión trazable | K10/K11/K12/K14 |
| Implementar | Ejecución y seguimiento | K06/K07/K13/K14 |
| Compartir | Transferencia o caso autorizado | K15/K16, P08 |
| Transversal | Memoria privada por defecto, según permisos | K14, P08, K17 |

### 5.1 Experimentación e implementación

Cuando resulte pertinente, el diseño debe permitir explicitar hipótesis, escala y condiciones, criterio de aceptación, observaciones, iteraciones y decisión (repetir, ajustar, detener, pedir apoyo o evaluar implementación). No universalizar umbrales de la demo ni considerar un resultado numérico como aprobación técnica. Revisar riesgos, requisitos y autorizaciones aplicables antes de escalar. Separar evidencias de prueba de registros operativos e hitos de implementación. Si las capacidades actuales no permiten persistir estos conceptos, reutilizar actividades y bitácoras solo si representan fielmente su semántica; de lo contrario, diferir la funcionalidad y abrir decisión de dominio. No introducir tablas, endpoints ni motores de workflow solo por este documento.

### 5.2 Documentación transversal

La documentación contextual debe relacionarse con el recurso, actividad, ruta o proyecto pertinente, respetar autoría, procedencia, versión, permisos, conservación y consentimiento. No exigir una bitácora para cada lectura ni duplicar el mismo registro entre sistemas. Distinguir observación, decisión, evidencia, entrega, revisión, verificación y publicación. La visibilidad pública requiere decisión y autorización separadas. Cualquier almacenamiento local/offline, sincronización o tratamiento adicional de datos exige evaluación propia.

## 6. Arquitectura de información y superficies

```mermaid
flowchart TD
  K[Iwagé Conocimiento] --> PUB[Descubrimiento público]
  K --> PRI[Mi espacio y operación personal]
  PUB --> HOME[Inicio / explorador / biblioteca]
  PUB --> OBJ[Rutas / fichas / proyectos]
  PUB --> COM[Comunidad / portafolio / ayuda]
  PRI --> ACT[Aula / proyecto / siguiente acción]
  PRI --> DOC[Bitácora / evidencias / biblioteca personal]
  PRI --> APO[Acompañamiento / encuentros / cuenta]
  K --> INT[Continuidad contextual con ecosistema]
  INT --> R[Reservas]
  INT --> B[BioCorral]
  INT --> C[Conecta y otros productos]
```

Un único inventario lógico no implica una base de datos física única. Las vistas deben consultar fuentes autorizadas con la proyección que corresponda. No cambiar URLs, slugs, indexación, navegación del navegador o enlaces compartidos sin inventario y estrategia de compatibilidad. Mantener retorno a contexto y filtros cuando resulte viable, sin incluir tokens o datos privados en URL.

| Superficies IC-UX-003 | Expresión predominante | Acción principal |
|---|---|---|
| S01 inicio, S03 colección de rutas | Editorial | Descubrir propósito y elegir objetivo |
| S02 explorador, S04 ficha | Instrumental | Encontrar y decidir sobre un recurso |
| S05 ficha de ruta | Instrumental/operativa | Evaluar viabilidad |
| S06 aula, S07 proyecto | Operativa | Aprender, probar, implementar o retomar |
| S08 bitácora/evidencia, S09 acompañamiento | Operativa | Registrar, revisar o recibir apoyo |
| S10 comunidad, S11 portafolio | Editorial/instrumental | Participar y conocer casos autorizados |
| S12 cuenta, S13 acceso económico | Instrumental | Acceder y confirmar estado |
| S14 Mi espacio | Operativa | Retomar acción pertinente |
| S15 ayuda, S17 biblioteca personal | Instrumental | Resolver o recuperar |
| S16 estados y recuperación | Transversal | Comprender y recuperar la acción |

Las 17 superficies son un mapa de capacidades; no implican 17 páginas nuevas. J01–J07 se mantienen como casos representativos: meliponario, alimentación del corral, descarga, encuentro, retomar proyecto, acompañamiento y evidencia. La interfaz pública no debe prometer acceso a experiencias inexistentes; la privada no debe mostrar recursos ajenos.

## 7. Arquitectura IDS y límites técnicos

```mermaid
flowchart TD
  F[IDS Foundations: tokens, tipografía, retícula] --> B[IDS Core: B01–B11]
  B --> P[IDS Patterns: P01–P08]
  P --> K[IDS Knowledge: K01–K18]
  K --> T[Plantillas S01–S17]
  T --> UI[Interfaz de Conocimiento]
  P -.-> O[Extensiones futuras de otros productos]
  G[Governance: documentación, versiones, pruebas] -.-> F
  G -.-> B
  G -.-> K
  D[Servicios y contratos de dominio existentes] --> A[Adaptadores de presentación / proyecciones autorizadas]
  A --> UI
```

| Capa | Responsabilidad | Restricción |
|---|---|---|
| Foundations | Colores, escalas, tipografía, espaciado, movimiento | No codificar estados de negocio en colores de marca |
| Core | Botones, formularios, tablas, diálogos y estados | Semántica HTML y accesibilidad por defecto |
| Patterns | Navegación, acceso, confianza, continuidad, ayuda, privacidad | No consultar permisos por heurística visual |
| Knowledge | Recursos, rutas, estaciones, ensayos, hitos, evidencia y acompañamiento | Proyecciones fieles al dominio; no contener lógica transaccional |
| Templates | Composición editorial, instrumental y operativa | No duplicar componentes ni imponer diseño homogéneo |
| Governance | Inventario, versiones, responsables, pruebas, excepciones | Ningún cambio colateral en otros productos |

El IDS será compartible por diseño; Conocimiento es su primer consumidor. El mecanismo de distribución se decide después de inventariar el frontend: reutilizar biblioteca existente, módulos locales o paquete versionado solo si se justifica. No imponer Storybook, Tailwind, framework o monorepo. Las extensiones de Reservas, Conecta, BioCorral y otros productos son optativas y requieren su propio acuerdo de adopción.

### 7.1 Tokens y activos

Usar `IC-UX-004-IDS-Tokens-v0.1.0.tokens.json` como conjunto candidato de referencia y `IC-UX-004-IDS-Tokens-v0.1.0.css` como derivado, no como dos fuentes editables divergentes. Reconciliar alias, nombres, temas y generación con el build actual; detectar referencias rotas/ciclos. La estructura DTCG es candidata de intercambio, no dependencia obligatoria.

| Rol candidato | Valor de referencia |
|---|---|
| Marca / acción primaria | #294C38 |
| Superficie papel | #F5F3EB |
| Texto carbón | #262C29 |
| Acentos salvia, arcilla, arena | #829477, #BA7858, #D9C9A7 |
| Tipografía | Fraunces editorial, Manrope funcional, pendientes de activos y compatibilidad |

No usar salvia o arcilla como texto pequeño sobre papel sin verificar contraste. Estados semánticos necesitan etiqueta y, cuando ayude, iconografía; no depender solo del color. La foto documental propia de Iwagé será preferente, con derechos, consentimiento, texto alternativo y tamaños responsivos. Los SVG de demo no se consideran evidencia de campo. Validar identidad institucional, logotipos y papel de Gina antes de aprobar activos. El modo oscuro no se compromete en esta fase.

### 7.2 Contrato de componente

Cada familia B/P/K mantiene ID, propietario, versión, estado de madurez, propósito, anatomía, variantes, entradas de presentación, eventos, estados, comportamiento responsive, accesibilidad, ejemplos, límites de dominio, consumidores, pruebas y trazabilidad S/IX/V. Componentes puros reciben datos ya autorizados y emiten intenciones; operaciones mutantes y decisiones de acceso corresponden a servicios/controladores vigentes. No se prescribe una firma de API. El CSV de IC-UX-004 es inventario candidato, no declaración de componentes implementados.

## 8. Contratos de interacción y fuente de verdad

Se preservan IX01–IX13 de IC-UX-003 v0.2.0. La capa de presentación debe representar estados conocidos y desconocidos sin inventar resultados, indicar carga/error/reintento y evitar doble envío. Un estado de éxito se muestra solo tras confirmación conforme al contrato aplicable.

| Dimensión | Fuente a reconciliar | Invariante de experiencia |
|---|---|---|
| Publicación, versión, madurez | CMS/editorial | Publicado no implica disponible ni validado técnicamente |
| Oferta, dependencia y costos | Catálogo/ruta/servicio responsable | Desconocido no equivale a gratuito; requisito obligatorio inválido bloquea inicio engañoso |
| Sesión | Cuenta central y sesión vigente | Sesión válida no implica matrícula ni derecho |
| Transacción | Pasarela/orden y reconciliación vigente | Retorno o pago pendiente no activa acceso por sí mismo |
| Derecho/matrícula | Autorización y LMS existentes | Expiración o revocación respeta ACL; no acceso por caché del cliente |
| Aprendizaje | Reglas formativas vigentes | Completar lección no verifica un hito |
| Implementación y verificación | Dominio de práctica/ruta | Ejecutado, revisado y verificado son distintos |
| Evidencia y publicación | ACL y consentimiento | Privacidad y visibilidad independientes de avance |
| Acompañamiento | Oferta y sistema responsable | Solicitud recibida no equivale a cita confirmada |
| Conectividad | Cliente y respuesta de servicio | Sin red o pendiente no equivale a guardado confirmado |

```mermaid
sequenceDiagram
  actor U as Usuario
  participant UI as Interfaz IDS
  participant A as Adaptador de presentación
  participant S as Servicio autorizado existente
  U->>UI: Intención de acceso o avance
  UI->>A: Acción contextual
  A->>S: Consultar/ejecutar según contrato
  S-->>A: Estado y resultado autorizado
  A-->>UI: Proyección de estado y CTA permitido
  UI-->>U: Confirmación, bloqueo, pendiente o recuperación
```

El diagrama es lógico y no crea endpoints. La validación del servidor sigue siendo obligatoria aunque el CTA esté deshabilitado. Los errores no deben revelar existencia o datos de objetos no autorizados. Se prohíbe usar fixtures como respuestas de producción.

### 8.1 Relaciones y recomendación

Reutilizar relaciones editoriales o de dominio pertinentes antes de introducir ranking nuevo. Considerar propósito, tema, contexto, tipo, dependencia, disponibilidad y autorización según reglas existentes. Una recomendación sin relación justificable debe omitirse; el estado vacío honesto es aceptable. Si la lógica exige nuevos campos, algoritmo o tratamiento de datos, abrir decisión separada. No promover contenido no disponible como ejecutable. Preservar resultados y enlaces válidos al aplicar filtros.

### 8.2 Continuidad interportal

| Producto | Responsabilidad lógica a reconciliar | Límite |
|---|---|---|
| Conocimiento | Recursos, contexto pedagógico, rutas y orientación | No duplica checkout ni registros de operación ajenos |
| Reservas | Cuenta, órdenes y encuentros conforme a contratos vigentes | No inferir derecho desde un redirect |
| BioCorral | Datos y operación de corral | No replicar registros operativos en una bitácora sin necesidad autorizada |
| Conecta | Actores, capacidades y servicios territoriales | No prometer integración o proveedor activo sin verificación |

Los handoffs deben indicar destino, propósito, condiciones y retorno permitido. Revalidar sesión, permisos y destino según contrato; prevenir retorno abierto y fuga de credenciales. No introducir nuevo SSO ni copiar PII entre aplicaciones. La ADR no declara integraciones existentes como verificadas. Si no existe integración autorizada, usar enlaces o información legítima donde proceda y comunicar límites.

## 9. Requisitos no funcionales y observabilidad

| Área | Criterio de aceptación propuesto |
|---|---|
| Accesibilidad | WCAG 2.2 AA aplicable; contraste texto normal 4,5:1, grande y no textual cuando aplique 3:1; teclado, foco, lector, mensajes, equivalentes de diagramas |
| Reflow | Verificar 320 CSS px, zoom 400% cuando aplique, 200% texto; 390/768/1280 como puntos adicionales de prueba |
| Táctil | Objetivo 44×44 CSS px, mínimo 24×24 o excepciones de WCAG 2.2 2.5.8 |
| Campo | Red lenta, caché fría/caliente, desconexión durante envío y recuperación sin promesas falsas |
| Rendimiento | Objetivos p75 LCP ≤2,5 s; INP ≤200 ms; CLS ≤0,1; establecer presupuesto con línea base y medición representativa |
| Seguridad | Cero exposición no autorizada en pruebas críticas; regresión de ACL, cuenta, pagos, matrícula, evidencia y retorno |
| Privacidad | Minimización, consentimiento y retención vigentes; analítica sin contenido de evidencias, texto sensible, correos ni coordenadas |
| Observabilidad | Distinguir intención, confirmación, error y reintento; reutilizar eventos existentes; no duplicar métricas por reenvío |

La navegación, objetivos, estados y fotografías no deben depender de animación, hover o color. Respetar movimiento reducido. No declarar conformidad WCAG o métricas de campo a partir de capturas o una prueba de laboratorio. Referencias heredadas: https://www.w3.org/TR/WCAG22/ y https://web.dev/articles/vitals.

## 10. Consecuencias y riesgos

**Positivas:** identidad coherente y diferenciada, menor repetición de componentes, mejor comprensión de propósitos, estados y rutas, experiencia de campo más clara y base para futuras extensiones del ecosistema.

**Costos y compromisos:** inventario y reconciliación inicial, disciplina de tokens, pruebas de regresión y accesibilidad, adquisición de activos propios y gobernanza continua. La modularidad no justifica crear abstracciones prematuras; extraer componentes compartidos solo con casos de uso comprobados.

| Riesgo | Severidad inicial | Mitigación / evidencia |
|---|---|---|
| Regresión en acceso, pagos o permisos | P0 | V08/09/16; fixtures y sandbox; rollback antes de liberar |
| Ruta presentada como viable sin requisitos | P0 | V06; caso viable y bloqueado, revalidación autorizada |
| Publicación o exposición de evidencia | P0 | V14/18; privacidad, ACL y consentimiento |
| Transformar el prototipo en nuevas reglas de negocio | P0 | D014-08/10/15; mapa contrato y ADR adicional |
| Degradación de accesibilidad o rendimiento | P0/P1 | Línea base, pruebas manuales/automáticas y dispositivos reales |
| Desalineación con KH-13 y ADR-010/011 | P1 | Matriz de conflictos; preservar funcionalidades editoriales y rutas |
| Sobrecosto por reescritura o sistema compartido prematuro | P1 | Reutilizar/adaptar antes de crear; adopción por incrementos |
| Identidad sin activos propios | P1 | Shot list, permisos, licencias y validación visual |
| Confusión entre avance y logro real | P1 | V13/17/18, indicadores separados |
| Duplicar conocimiento o registro operativo | P1 | Propietario de dato, referencias y contratos explícitos |

P0 bloquea el flujo o incremento afectado, no obliga a detener mejoras independientes comprobadas. Aceptaciones de riesgo no pueden omitir requisitos de seguridad ni privacidad.

## 11. Estrategia de adopción y reversibilidad

```mermaid
flowchart TD
  A[Reconciliar en modo solo lectura] --> B{Conflictos y P0 resueltos?}
  B -->|No| R[Decisiones / correcciones de alcance]
  R --> A
  B -->|Sí| C[Plan maestro y autorización por incremento]
  C --> D[Fundamentos y patrones compartidos]
  D --> E[Inicio, exploración y fichas]
  E --> F[Rutas, aula y continuidad]
  F --> G[Capacidades evolutivas si autorizadas]
  D --> T[Pruebas, staging, evidencia y rollback por incremento]
  E --> T
  F --> T
  G --> T
  T --> H{Gate de liberación}
  H -->|Falla| I[Revertir incremento y corregir]
  H -->|Cumple y autorizado| J[Publicación controlada]
```

| Incremento | Contenido | Condición |
|---|---|---|
| I0 | Reconciliación, línea base, P0 y matriz de cobertura | Solo lectura; sin implementación |
| I1 | Fundamentos IDS, navegación, formularios, estados | Compatibilidad y pruebas existentes |
| I2 | Inicio, explorador, fichas y relaciones | Disponibilidad y pertinencia verificadas |
| I3 | Rutas, aula, continuidad y confianza | Preservación de contratos y regresión transaccional |
| I4 | Mi espacio, experimentación, bitácora contextual ampliada | Solo alcance soportado o nueva ADR y plan de dominio |
| I5 | Consolidación, usuarios, accesibilidad y publicación | Gates, aprobación y seguimiento |

Los incrementos son propuesta, no épicas aprobadas ni orden rígido. Corregir P0 de un flujo antes de exponerlo. Preferir cambios reversibles y pequeños, usando mecanismos existentes de despliegue y control de configuración si son adecuados. Conservar baseline de commit, capturas, pruebas, artefacto desplegable y procedimiento de rollback verificado. No añadir feature flags o migraciones destructivas automáticamente. Si una migración es necesaria, requiere plan de compatibilidad, backup probado, recuperación de datos y aprobación separada. Los cambios de presentación no deben exigir migraciones de datos por defecto.

## 12. Gobernanza, roles y cambio arquitectónico

| Rol lógico (no asignación de personas) | Responsabilidad |
|---|---|
| Promotor/product owner | Aprobar dirección, alcance y trade-offs de producto |
| Responsable de diseño | Custodiar IDS, activos y consistencia de experiencia |
| Responsable pedagógico/editorial | Validar semántica, pertinencia y evidencia de aprendizaje |
| Responsable técnico | Contratos, arquitectura, integración, despliegue y rollback |
| Responsable de seguridad/privacidad | Validar ACL, consentimiento, datos y transiciones |
| QA/validación | Evidencia reproducible, regresión, accesibilidad y pruebas con usuarios |

Componentes: experimental → candidato → estable → obsoleto. La transición exige especificación, uso comprobado, pruebas y propietario; no convertir un componente de una pantalla en estándar sin justificarlo. Cambios incompatibles se documentan, versionan, comunican y migran. Las versiones 0.x de los insumos son propuestas y no garantizan estabilidad. Excepciones visuales documentan motivo y consumidor; excepciones que cambien principios, propiedad de datos, permisos o contratos requieren nueva ADR o revisión formal. Mantener historial sin sobreescribir decisiones aceptadas.

## 13. Validación, evidencia y gates

La aceptación documental, la validación del prototipo y la aceptación de producción son niveles diferentes. Los resultados de IC-UX-005 son evidencia preliminar: 68 comprobaciones de renderizado (17 superficies × 4 anchos), seis grupos de interacción en Chromium/Playwright, sin desbordamientos generales o excepciones reportadas en los recorridos probados. Se cargó HTML directamente por bloqueo de `file://` en el entorno administrado. No equivale a validación del frontend real, acceso, permisos, rendimiento, otros navegadores o usuarios.

| Escenarios heredados | Verificación exigida para el incremento afectado |
|---|---|
| V01/02 | Comprensión de identidad y primer clic hacia ruta, incluyendo móvil |
| V03/04/05 | Filtros, recuperación, ficha, licencia, versión y relaciones pertinentes |
| V06 | Ruta viable y bloqueada; no iniciar sin requisitos autorizados |
| V07 | Vacíos honestos en comunidad y portafolio |
| V08/09 | Cuenta y retorno válidos, expirados y cancelados; sandbox transaccional, separación de pago/derecho |
| V10/11 | Accesibilidad manual/automática y recuperación ante red degradada |
| V12 | Ayuda vigente y retorno contextual |
| V13/14 | Continuidad pedagógica, hitos separados y privacidad de evidencias |
| V15 | Siguiente acción válida, expiración y estado vacío |
| V16 | Regresión de contratos existentes |
| V17/18 | Ensayo acotado, decisión y documentación transversal cuando exista capacidad autorizada |

Si un escenario requiere una capacidad aún no implementada, marcar diferido/no aplicable al incremento con motivo y responsable; no declararlo aprobado. Los escenarios críticos de acceso, seguridad, privacidad y contrato existentes nunca se omiten por conveniencia.

Metas de investigación exploratoria heredadas: 6–8 participantes de perfiles variados; al menos 80% de éxito sin ayuda en tareas esenciales y comprensión de aplicación real, mejora objetivo de 20% en mediana de tiempo de descubrimiento frente a baseline. Reportar n, errores, ayudas y fallos críticos; no generalizar muestras pequeñas. En fixtures críticos, 100% de rutas ofrecidas como iniciables con requisitos válidos, relaciones justificadas y retorno seguro; cero exposiciones no autorizadas. Medir hitos verificados y decisiones experimentales trazables sin premiar solo el escalamiento; fijar metas de resultado tras línea base.

| Gate | Condición y evidencia | Estado inicial |
|---|---|---|
| G014-0 — Aprobación conceptual | Promotor aprueba principios, alcance y dirección; registrar fecha y observaciones | Pendiente |
| G014-1 — Reconciliación | Commit, ADR/KH, inventario de rutas, componentes, datos y contratos, baseline y matriz de discrepancias | NV |
| G014-2 — Decisiones | Conflictos resueltos o diferidos explícitamente; riesgos P0 del alcance resueltos; plan aprobado | Pendiente |
| G014-3 — IDS y experiencia | Tokens y activos reconciliados, pruebas de componentes, journeys y revisión con usuarios | Parcial en demo; NV en portal |
| G014-4 — Regresión | V relevantes, contratos, ACL, transacciones, accesibilidad, rendimiento y dispositivos en staging | NV |
| G014-5 — Liberación | Evidencia reproducible, aprobación explícita, rollback probado, alcance y versión identificados | Pendiente |
| G014-6 — Seguimiento | Métricas posteriores, incidencias, responsables y decisiones de evolución | Pendiente |

NV = no verificado. No cerrar gates por la existencia de documentación, capturas o pruebas de demo. Registrar evidencia con identificador, fecha, commit, entorno, fixture, resultado esperado/observado y responsable, sin exponer datos personales. La aceptación de un gate no implica aceptar los siguientes.

## 14. Mandato para el siguiente ciclo KH: reconciliación de solo lectura

Se propone un ciclo específico de reconciliación arquitectónica, funcional, editorial y UX/UI. **Su número se determinará tras inventariar el repositorio**; no asumir que KH-14.0 o KH-15 siguen disponibles. Separar el cierre de KH existentes del inicio de este nuevo trabajo.

### 14.1 Instrucción de entrada al agente

> Lee ADR-014 v0.1.0 e IC-UX-001–005, usando IC-UX-003 v0.2.0. Trabaja inicialmente en modo solo lectura. Identifica commit, rama, estado de trabajo, arquitectura frontend, rutas, componentes, tokens, dependencias, ADR y KH vigentes; verifica que ADR-014 no colisione con otra decisión. Revisa las ADR-010/011 y KH-13, además de ADR-012/013 y cualquier decisión posterior. Levanta baseline del portal real en entorno autorizado, con capturas desktop/móvil, datos sintéticos y roles de prueba cuando existan. Mapea S01–17, B01–11/P01–08/K01–18, AX01–13, IX01–13, V01–18 y D014-01–16 a archivos y contratos reales. Clasifica cada diferencia: reutilizar, adaptar, componer, crear, diferir, no aplica o conflicto. Identifica fuente de verdad, permisos, disponibilidad, pagos, matrícula, recomendación, evidencia, acompañamiento y continuidad interportal. Analiza si experimentación e implementación requieren cambios de dominio; no los des por aprobados. Reporta riesgos, cobertura de tests, discrepancias, decisiones pendientes y opciones de adopción incremental. No modifiques código, datos, configuración, ADR vigentes, infraestructura, despliegues ni dependencias. No cierres gates sin evidencia. Devuelve informe y propuesta de plan para aprobación.

### 14.2 Entregables mínimos de reconciliación

| ID lógico | Artefacto | Contenido |
|---|---|---|
| REC-01 | Inventario técnico y baseline | Commit, ramas, ADR/KH, rutas, componentes, tokens, contratos, capturas y límites de acceso |
| REC-02 | Matriz de cobertura y discrepancias | S × B/P/K × IX × V × D014, ruta/archivo real, estado, evidencia, impacto y decisión |
| REC-03 | Matriz de compatibilidad arquitectónica | ADR/KH vigente × D014, compatibilidad, conflicto, precedencia y propuesta |
| REC-04 | Registro de riesgos y bloqueos | P0/P1/P2, alcance afectado, mitigación, prueba, responsable y estado |
| REC-05 | Propuesta de adopción | Componentes a reutilizar/adaptar/crear, dependencias, incrementos, estimación relativa y rollback |
| REC-06 | Acta de gate | Evidencia, pendientes, decisiones solicitadas y recomendación de siguiente ciclo |

Estos identificadores son lógicos, no nombres de archivos impuestos. El plan maestro posterior deberá transformar las decisiones reconciliadas en épicas, historias, tareas, pruebas, dependencias y gates. No desarrollar el backlog definitivo antes de REC-01–06 y la decisión de alcance.

### 14.3 Plantilla de matriz de reconciliación

| ID | D014 | S | B/P/K | AX/IX/V | Archivo/contrato real | Evidencia | Estado | Impacto | Acción y responsable |
|---|---|---|---|---|---|---|---|---|---|
| Ejemplo ilustrativo | 08 | S05 | K06 | AX05/IX04/V06 | Por inventariar | Sin evidencia | NV | P0 si requisito real inválido | Verificar dominio antes de diseñar CTA |

## 15. Referencias documentales y decisiones abiertas

Fuentes primarias de esta ADR (archivos de trabajo aportados en conversación, nombres exactos para trazabilidad; ubicación final en repo a reconciliar):

- `IC-UX-001-Auditoria-UX-UI-Benchmark-v0.1.0.md`
- `IC-UX-002-Identidad-Visual-Direccion-Artistica-v0.1.0.md` y `IC-UX-002-Tablero-Visual-v0.1.0.html`
- `IC-UX-003-Arquitectura-Experiencia-v0.2.0.md` (prevalece sobre v0.1.0 en este frente)
- `IC-UX-004-Iwage-Design-System-v0.1.0.md`, `IC-UX-004-IDS-Tokens-v0.1.0.tokens.json`, `IC-UX-004-IDS-Tokens-v0.1.0.css`, `IC-UX-004-Inventario-Componentes-v0.1.0.csv`, `IC-UX-004-Catalogo-Visual-v0.1.0.html`
- `IC-UX-005-Prototipos-Interfaces-v0.1.0.md`, `IC-UX-005-Prototipo-Navegable-v0.1.0.html`, `IC-UX-005-Preview-Inicio-v0.1.0.png`, `IC-UX-005-Preview-Movil-v0.1.0.png`

| Decisión abierta | Quién debe validar | Momento |
|---|---|---|
| Nombre visible, logotipo, paleta y fuentes finales | Promotor/diseño | G014-0/3 |
| Implementación de distribución del IDS | Técnica/diseño | G014-1/2 |
| Compatibilidad con ADR-010/011/012/013 y KH actuales | Técnica/editorial | G014-1/2 |
| Semántica persistida de experimentación e implementación | Dominio/pedagogía/técnica | G014-2 |
| Alcance real de bitácora y biblioteca personal | Producto/privacidad/técnica | G014-2 |
| Integraciones, retorno, disponibilidad y autoridad de estado | Responsables de producto/técnica | G014-1/2 |
| Banco fotográfico, derechos, identidad de Gina | Diseño/editorial | G014-3 |
| Presupuesto de rendimiento, pruebas y línea base | Técnica/QA | G014-1/4 |
| Numeración de ciclos KH y estrategia de liberación | Promotor/técnica | G014-1/2 |

## 16. Control de cambios y aprobación

| Versión | Fecha | Cambio | Estado |
|---|---|---|---|
| 0.1.0 | 2026-12-07 | Creación; consolidación IC-UX-001–005, modelo v0.2.0, IDS, contratos y gates | Propuesta |

**Registro de aprobación:** pendiente. Registrar decisión, fecha, responsables, alcance aprobado, reservas y referencia al informe de reconciliación. La aprobación no debe editar retroactivamente evidencia o estados de validación.

**Fin de ADR-014.**
