---
id: IC-UX-003
titulo: Arquitectura de experiencia
producto: Iwagé Conocimiento
version: 0.2.0
fecha: 2026-12-07
estado: Propuesto — pendiente de validación y reconciliación arquitectónica
precedentes: [IC-UX-001, IC-UX-002]
relaciones: [IC-UX-004, IC-UX-005, ADR-010, ADR-011, KH-13, Iwagé Reservas, BioCorral, Iwagé Conecta]
---

# IC-UX-003 — Arquitectura de experiencia

> Del saber al campo. De la idea a la obra.

## 0. Resumen ejecutivo

Iwagé Conocimiento debe ofrecer una experiencia que permita tanto resolver una necesidad puntual como construir un proyecto acompañado. Su arquitectura de experiencia no debe replicar las categorías de un CMS ni imponer el recorrido lineal de un LMS. Debe organizar el acceso a conocimiento, herramientas, práctica, evidencia y personas alrededor de propósitos humanos, conservando el modelo de dominio vigente.

Se propone una arquitectura de tres espacios: **descubrimiento público**, **aplicación personal** y **continuidad territorial**; este último es transversal y no requiere un nuevo portal. Se mantienen tres expresiones de interfaz definidas en IC-UX-002: editorial para inspirar, instrumental para orientar y operativa para ejecutar. Knowledge Studio es la dirección de experiencia, no una nueva marca ni un módulo de autoría.

La intervención de lanzamiento debe proteger el acceso a recursos, permisos, pagos, matrícula, avance, evidencia, acompañamiento y reglas de rutas. Resolver primero los bloqueos UX-05 de dependencias obligatorias y UX-04 de pertinencia de recomendaciones. No ofrecer un proyecto como ejecutable si no se puede verificar su acceso, ni confundir compra con matrícula, lectura con competencia o evidencia privada con publicación.

**Decisiones propuestas:** separar experimentación a pequeña escala e implementación; documentación transversal e iteración basada en evidencia; una entrada por intención; acceso directo por búsqueda; rutas de proyecto reconocibles; jerarquía de ficha según tarea; un espacio personal orientado a la siguiente acción; transiciones explícitas entre portales; contratos de interacción y estados verificables. Los nombres, mapas y rutas de navegación son hipótesis sujetas a reconciliación, no cambios de esquema aprobados.

## 1. Alcance, insumos y restricciones

| Insumo | Aplicación en este documento |
|---|---|
| IC-UX-001 v0.1.0 | Hallazgos UX-01 a UX-14, evidencia E01–E07, journeys J01–J04 y metas iniciales. |
| IC-UX-002 v0.1.0 | Knowledge Studio, intensidades editorial/instrumental/operativa y lenguaje de confianza. |
| ADR-010 | Conservar recursos y composiciones por objetivo; verificar taxonomía y contratos vigentes. |
| ADR-011 / KH-13 | Orientación editorial, centro de ayuda, confianza y transparencia sin duplicación de políticas. |
| Reservas / BioCorral / Conecta | Continuidad entre dominios, sin replicar sus datos ni asumir capacidades no verificadas. |

Se leyeron los dos documentos UX precedentes. Las observaciones de producto se heredan de IC-UX-001, no son una nueva auditoría del sitio. No se inspeccionaron el código actual, las ADR completas, los esquemas CMS, APIs, rutas privadas, los permisos ni el estado de KH-13. No se realizaron pruebas con usuarios ni autenticación. Los nombres conceptuales de capacidades y estados no son enums ni endpoints. Las referencias públicas de URL se incluyen como puntos de partida de reconciliación.

**Fuera de alcance:** nueva lógica de negocio, sustitución del SSO, pasarela de pago, reescritura del CMS, sistema de diseño definitivo, prototipos de alta fidelidad, migraciones, implementación de offline, edición del repositorio o cambios de alcance institucional.

### 1.1 Convenciones

- O: observación documental heredada de IC-UX-001; R: propuesta; NV: no verificado.
- P0: bloqueo de la tarea afectada; P1: prioridad de lanzamiento; P2: evolución importante; P3: exploratorio.
- Sxx: superficie; Jxx: journey; IXxx: contrato de interacción; AXxx: decisión arquitectónica; Vxx: escenario de validación.
- No convertir cada capacidad en una entidad nueva. El agente debe mapearla primero a implementación existente y clasificarla como conservar, adaptar, reutilizar o incorporar mediante aprobación separada.

## 2. Modelo de experiencia y principios

```mermaid
flowchart LR
  A[Explorar] --> B[Comprender]
  B --> C[Preparar]
  C --> D[Experimentar: probar pequeño]
  D --> I[Observar, iterar y mejorar]
  I --> J{Evidencia y condiciones suficientes}
  J -->|No: ajustar o detener| C
  J -->|Sí: según riesgo y criterio| E[Implementar]
  E --> F[Compartir]
  F --> A
  E -. seguimiento y mejora .-> D
  B -. consulta puntual .-> E
  T[Documentación transversal: registro, reflexión, evidencia] -.-> A & B & C & D & I & J & E & F
  G[Orientación y acompañamiento] -.-> C & D & E
```

| Momento | Pregunta | Respuesta de experiencia | Resultado observable |
|---|---|---|---|
| Explorar | ¿Qué puedo hacer? | Búsqueda, colecciones, áreas y objetivos | Encuentra una posibilidad pertinente |
| Comprender | ¿Qué debo saber? | Cursos, guías, casos, referencias | Entiende alcance y limitaciones |
| Preparar | ¿Qué necesito? | Plantillas, planos, herramientas, requisitos, línea base y criterios de éxito cuando proceda | Reconoce condiciones y recursos |
| Experimentar | ¿Funciona en mi contexto? | Prueba acotada, observación, comparación, iteración, orientación | Identifica qué funciona, qué no y qué ajustar |
| Implementar | ¿Cómo lo pongo en operación? | Ruta, actividades, despliegue gradual, herramientas y acompañamiento | Solución aplicada con seguimiento y criterios acordados |
| Compartir | ¿Cómo aprendo con otros? | Comunidad, clínica, portafolio, aliados | Obtiene orientación o contribuye con autorización |
| Documentación (transversal) | ¿Qué observo, decido y aprendo? | Notas, bitácora, registros, evidencias, revisión y decisiones | Memoria trazable desde la exploración hasta la operación |

### 2.1 Experimentar antes de escalar

Experimentar significa formular una hipótesis o pregunta práctica, delimitar una prueba segura y de bajo compromiso, establecer condiciones y criterio de éxito, observar resultados, registrar hallazgos y decidir si repetir, ajustar, detener o implementar. Implementar significa poner en operación una solución bajo condiciones verificadas, con recursos, responsabilidades, seguimiento y mejora continua. No equivale necesariamente a aumentar tamaño: una solución pequeña puede ser la implementación definitiva. No confundir un ensayo con validación técnica o certificación. Cuando existan requisitos sanitarios, constructivos, ambientales, de bienestar, seguridad o aprobación profesional, la prueba no los sustituye ni habilita prácticas inseguras. Si una práctica ya está validada, es rutinaria o no requiere ensayo, permitir avanzar directamente según reglas vigentes. Si la prueba no es viable, mostrar alternativas de consulta, simulación o acompañamiento cuando existan.

### 2.2 Documentar como componente transversal

La documentación acompaña cada momento: guardar preguntas y referencias al explorar; registrar notas al comprender; dejar supuestos y línea base al preparar; conservar método, resultados y ajustes al experimentar; registrar ejecución y desempeño al implementar; seleccionar aprendizajes autorizados al compartir. Separar observación, interpretación, evidencia, decisión y publicación. Los registros de prueba y de implementación deben ser distinguibles; los hitos solo se verifican mediante reglas autorizadas. La documentación debe ser proporcional al propósito y riesgo: no imponer bitácoras a consultas puntuales. Reutilizar capacidades existentes de notas, evidencia, actividades y bitácora; no crear una entidad experimental ni replicar registros de otros dominios sin reconciliación y aprobación. Mantener privacidad por defecto, minimizar datos y obtener consentimiento independiente para publicar.

No todos los usuarios recorrerán todos los momentos. No exigir crear cuenta para explorar contenido público ni crear un proyecto para consultar una guía. Una compra no demuestra aprendizaje; una lección finalizada no demuestra práctica; publicar no es condición para recibir retroalimentación. El ciclo de prueba es una hipótesis de experiencia, no un nuevo requisito universal de ruta.

| Principio | Regla de arquitectura |
|---|---|
| Intención antes que taxonomía | Entrada por pregunta, objetivo o búsqueda; tipo y área como refinamientos. |
| Una acción principal | Cada pantalla tiene una tarea dominante; secundarias no compiten con ella. |
| Divulgación progresiva | Mostrar lo necesario para decidir; detallar al solicitarlo, sin ocultar condiciones relevantes. |
| Siguiente acción clara | Retomar en contexto, con estado y requisitos visibles. |
| Un inventario, distintas vistas | Las colecciones y modos no duplican contenidos ni derechos. |
| Veracidad del estado | No inventar disponibilidad, plazos, cupos, precios, madurez o progreso. |
| Continuidad segura | Preservar destino autorizado y retorno; no duplicar cuenta ni permisos. |
| Privacidad por defecto | Evidencias privadas; visibilidad, revisión y consentimiento son decisiones independientes. |
| Accesibilidad situada | Interfaz usable en móvil, campo y escritorio; no depender solo del color o del gesto. |

## 3. Arquitectura de información

### 3.1 Mapa conceptual de navegación

```mermaid
flowchart TD
  H[Iwagé Conocimiento] --> P[Descubrimiento público]
  H --> M[Mi espacio]
  H --> T[Continuidad territorial]
  P --> I[Inicio]
  P --> X[Explorar conocimiento]
  P --> R[Rutas por objetivos]
  P --> C[Comunidad y encuentros]
  P --> V[Portafolio público]
  P --> A[Ayuda y confianza]
  X --> F[Ficha de recurso]
  R --> D[Ficha de ruta]
  M --> Q[Continuar aprendizaje]
  M --> J[Mis proyectos y rutas]
  M --> B[Biblioteca personal]
  M --> E[Bitácora y evidencias]
  M --> K[Acompañamiento y encuentros]
  Q --> L[Aula o lector]
  J --> U[Mapa de implementación]
  T --> S[Reservas]
  T --> O[BioCorral]
  T --> N[Conecta]
  T --> Z[Otros destinos autorizados]
```

El mapa agrupa capacidades, no establece que todas deban ser páginas nuevas. Portafolio público puede estar dentro de Comunidad y existir además como destino directo. Ayuda es transversal. El usuario no necesita conocer el organigrama del ecosistema para elegir una acción.

### 3.2 Navegación global pública

| Elemento | Destino o comportamiento | Escritorio | Móvil |
|---|---|---|---|
| Marca Iwagé Conocimiento | Inicio; firma institucional coherente | Visible | Visible |
| Explorar | Explorador, búsqueda y biblioteca técnica | Nivel 1 | Acceso directo en menú |
| Rutas | Objetivos y proyectos | Nivel 1 | Acceso directo en menú |
| Comunidad | Encuentros, clínica, casos y portafolio | Nivel 1 | Acceso directo en menú |
| Buscar | Búsqueda global de contenidos públicos | Icono con etiqueta accesible o campo | Acceso visible, sin depender de menú profundo |
| Mi espacio / Ingresar | Cuenta única y continuidad personal | Acción distinguible | Acción distinguible |
| Ayuda | Centro de ayuda, acceso contextual | Cabecera o pie estable | Menú y enlaces contextuales |
| Ecosistema | Selector o enlaces a productos, con destino explícito | Secundario | Menú secundario |

No poner todos los tipos de recurso como navegación de primer nivel. Evitar mega menús en lanzamiento si no reducen el tiempo de descubrimiento. Mantener el acceso directo a URL antiguas y revisar enlaces de SEO, QR y compartidos antes de cualquier cambio. El dominio formacion.iwage.co permanece salvo decisión explícita posterior.

### 3.3 Navegación personal

Propuesta de etiqueta pública **Mi espacio**, reconciliable con la denominación existente «Mi aprendizaje». No sustituir automáticamente URL ni capacidades. En escritorio, navegación lateral solo dentro del contexto autenticado; en móvil, menú compacto y una acción de continuidad prominente. Si se evalúa navegación inferior, limitarla a las acciones más frecuentes y verificar conflictos con teclado, foco, controles y safe areas.

| Sección | Qué muestra | Regla |
|---|---|---|
| Resumen | Próxima acción, progreso relevante, encuentros y bloqueos | Ordenar por continuidad y urgencia real, no por volumen de registros |
| Aprendizaje | Cursos y recursos accesibles, avance y retorno | Respetar derechos, versiones y regla de progreso vigente |
| Proyectos y rutas | Objetivos iniciados, hitos, dependencias | No exigir proyecto para usar un recurso individual |
| Biblioteca | Guardados y accesos; distinguir ambos | Guardar no concede acceso ni garantiza disponibilidad futura |
| Bitácora y evidencias | Borradores, envíos, revisión y visibilidad | No publicar automáticamente ni mostrar datos ajenos |
| Acompañamiento y encuentros | Solicitudes, sesiones, estado y canales | No asumir agenda ni cupos locales; consultar fuente responsable |
| Cuenta y preferencias | Acceso, privacidad, ajustes y ayuda | Derivar a cuenta central cuando corresponda |

### 3.4 Facetas y relaciones semánticas

| Dimensión | Uso en UX | Restricción |
|---|---|---|
| Intención/necesidad | Empezar, resolver, aplicar, mejorar | Mapear a taxonomía existente; no crear valores sin reconciliación |
| Área temática | Seis mundos identificados en IC-UX-001 | No convertir el área en una escuela o permiso |
| Tipo de objeto | Curso, guía, formato/plantilla, plano, encuentro, etc. | Nombres de interfaz sujetos al catálogo real |
| Contexto | Campo, taller, hogar, aula u otro | Diferenciar de modalidad |
| Modalidad | A tu ritmo, presencial, virtual sincrónica u otras | Usar solo opciones realmente soportadas |
| Disponibilidad | Utilizable ahora, próximo, no disponible, etc. | Derivar de fuente; no confundir con derecho individual |
| Acceso | Público, autenticado, adquirido/inscrito, restringido | No exponer estados personales sin autorización |
| Relación | Prerrequisito, complemento pertinente, alternativa, componente de ruta, caso aplicado | No inferir equivalencia ni obligatoriedad por etiquetas compartidas |

La selección de facetas no cambia el objeto. Tres vistas del mismo inventario: **Explorador** (descubrimiento editorial), **Biblioteca** (consulta instrumental compacta) y **Rutas** (objetivos). Inicialmente puede resolverse mediante modos dentro del explorador y una entrada de rutas destacada; evitar servicios de búsqueda duplicados.

### 3.5 URL, retorno y navegación local

Conservar URLs públicas existentes verificadas documentalmente: `/`, `/explorar`, `/p/escuela-operacion-biocorral`, `/rutas/implementar-mi-meliponario`, `/portafolio`, `/comunidad` y el acceso `/auth/login?volver=%2Fmi-aprendizaje` (E01–E07). No tomar ejemplos como inventario exhaustivo. Mantener filtros compartibles cuando proceda, sin incluir datos personales; recargar o volver no debe borrar el contexto de búsqueda. Usar breadcrumbs en páginas profundas si aportan orientación, no como única navegación. El historial del navegador y la navegación interna deben comportarse de forma predecible. Retorno autenticado validado por mecanismo vigente; no aceptar destinos abiertos arbitrarios ni transmitir tokens por URLs públicas.

## 4. Perfiles y trabajos por resolver

Son hipótesis de uso derivadas de IC-UX-001; no personas entrevistadas ni segmentos medidos.

| Perfil | Trabajo por resolver | Entrada probable | Criterio de éxito |
|---|---|---|---|
| Explorador de posibilidades | Saber por dónde empezar | Inicio, rutas, buscador | Identifica objetivo y primer paso viable |
| Operador de campo/taller | Resolver una necesidad inmediata | Búsqueda, biblioteca, QR | Encuentra instrucción útil sin recorrido innecesario |
| Constructor de proyecto | Organizar recursos, etapas y apoyo | Ruta, ficha, Mi espacio | Comprende dependencias, costos y siguiente hito |
| Aprendiz recurrente | Retomar una actividad | Mi espacio, acceso directo | Recupera contexto y avanza sin duplicar trabajo |
| Participante de encuentro | Conocer y reservar práctica | Comunidad, ficha, Reservas | Entiende condiciones y estado real de reserva |
| Facilitador o aliado | Orientar y aportar conocimiento | Solicitud, caso, canal autorizado | Comprende alcance y responsabilidades |
| Autor/editor | Mantener contenido pertinente y trazable | Herramientas de gestión vigentes | Publica con procedencia y relaciones revisadas |

Los dos últimos perfiles son necesarios para el servicio, pero sus consolas administrativas quedan fuera del rediseño público inicial salvo inventario y aprobación específicos.

## 5. Journeys prioritarios

### J01 — Implementar mi meliponario

```mermaid
flowchart TD
  A[Inicio o búsqueda por objetivo] --> B[Ficha de ruta y resultado]
  B --> C{Requisitos y acceso verificables}
  C -->|Bloqueado o incierto| D[Explicar condición y opciones reales]
  D --> B
  C -->|Viable| E[Iniciar o retomar según derechos]
  E --> F[Consultar recurso o preparar insumo]
  F --> P{¿Prueba pertinente y autorizada?}
  P -->|Sí| Q[Ensayo acotado y registro]
  Q --> R{¿Criterio de paso satisfecho?}
  R -->|No| T[Ajustar, repetir o detener]
  T --> Q
  R -->|Sí| G[Implementar y registrar evidencia]
  P -->|No: práctica directa autorizada| G
  G --> H{Regla de hito satisfecha}
  H -->|No| I[Corrección u orientación]
  I --> G
  H -->|Sí| J[Siguiente hito o cierre]
  J --> K[Compartir opcional con consentimiento]
```

| Momento | Interfaz | Riesgo | Contrato |
|---|---|---|---|
| Descubrimiento | S01/S03 | No reconoce la ruta | IX01 |
| Decisión | S05 | Guía PRAE y curso de cosecha no disponibles según E02/E04; acceso efectivo NV | IX04 |
| Inicio | S12/S13 | Cuenta, acceso y pago confundidos | IX03/IX07 |
| Experimentación (si procede) | S07/S08 | Ensayo confundido con solución verificada o práctica insegura | IX13/IX06 |
| Implementación | S07 | Dependencia, servicio recomendado o hito interpretados como iguales | IX04/IX13 |
| Evidencia | S08 | Publicación involuntaria | IX06 |
| Continuidad | S09/S10 | Clínica vacía o servicio externo | IX08/IX09 |

**Caso de aceptación crítico:** la ruta no aparece como iniciable sin que el sistema confirme condiciones requeridas o alternativa autorizada. Un recurso accesible solo dentro de la ruta podría ser válido si el contrato lo demuestra. No inferir bloqueo definitivo solo por el estado público; reconciliar ambos.

### J02 — Mejorar la alimentación del corral

Problema de campo → búsqueda por necesidad → curso/guía pertinente → consulta de lección, con reglas de acceso → prueba acotada si procede y es segura → ajuste o implementación → registro de operación en BioCorral cuando corresponda → retorno al aprendizaje o ayuda. Priorizar búsqueda directa, lectura rápida y referencias; no exigir terminar un curso para consultar una lección públicamente disponible. No duplicar registros operativos del corral en el portal formativo. La demostración pedagógica y el registro operacional pueden relacionarse si existen contratos autorizados, sin equipararlos.

### J03 — Descargar una guía, formato o plano

Búsqueda → filtro de formato/alcance → ficha con licencia, versión, compatibilidad y limitaciones → acceso directo o adquisición → descarga/consulta → recuperación desde biblioteca si corresponde. Probar archivo inexistente, descarga interrumpida, enlace expirado, actualización de versión y derechos denegados. No exigir cuenta a recursos públicos salvo regla vigente justificada; no presentar un plano como apto para cualquier situación sin advertencias.

### J04 — Reservar un encuentro y continuar aprendiendo

Comunidad → ficha de encuentro → condiciones, lugar, fecha y disponibilidad verificable → transición a Reservas → confirmación, pendiente o cancelación → retorno a contexto de origen → consulta de preparación. No inferir cupo o reserva confirmada por retorno del navegador. Mostrar qué servicio gestiona la reserva, cambios y soporte.

### J05 — Retomar un proyecto interrumpido

Mi espacio → siguiente acción y bloqueo si aplica → mapa de ruta → actividad o recurso → restauración de contexto → guardado confirmado o fallo recuperable → nuevo estado. No reabrir por defecto un recurso cuyo derecho expiró; conservar información que la política permite consultar y mostrar la recuperación real.

### J06 — Solicitar acompañamiento

Ayuda contextual o ficha → seleccionar propósito → distinguir orientación, clínica, sesión incluida u opcional, y servicio contratado → conocer canal, alcance y condiciones → solicitud en sistema responsable → estado y preparación → cierre y seguimiento conforme a reglas. No convertir solicitud en cita confirmada. No inventar disponibilidad de un experto; si no existe oferta, explicar estado y canal general si está habilitado.

### J07 — Registrar, revisar y compartir evidencia

Actividad → requisitos/rúbrica vigente → borrador o registro → envío → recepción confirmada → revisión/retroalimentación → hito según regla → publicación opcional separada → revocación conforme a política. No exigir publicación para completar un hito ni exposición de ubicación precisa. Si el flujo de borrador o revisión no existe, documentar brecha y limitar alcance antes de prometerlo.

## 6. Inventario maestro de superficies

| ID | Superficie | Expresión | Acción dominante | Reutilización / estado | Pri. |
|---|---|---|---|---|---|
| S01 | Inicio | Editorial | Encontrar propósito o buscar | O E01; adaptar | P1 |
| S02 | Explorador / biblioteca | Instrumental | Encontrar recurso | O E02; adaptar | P1 |
| S03 | Colección de rutas | Editorial/instrumental | Elegir objetivo | O E02; evaluar vista propia | P1 |
| S04 | Ficha de recurso | Instrumental | Decidir y acceder | O E03; variantes | P1 |
| S05 | Ficha de ruta | Instrumental/operativa | Evaluar viabilidad | O E04; adaptar | P0/P1 |
| S06 | Aula / lector | Operativa | Continuar actividad | NV actual; inventariar | P1 |
| S07 | Mapa personal de ruta | Operativa | Probar, ajustar o implementar según siguiente paso | NV; reconciliar con ADR-010 | P1 |
| S08 | Evidencia / bitácora (transversal) | Operativa | Registrar y revisar en contexto | NV autenticado | P1 |
| S09 | Acompañamiento | Operativa | Pedir o retomar apoyo | NV autenticado | P1 |
| S10 | Comunidad y encuentros | Editorial/instrumental | Encontrar encuentro o ayuda | O E07 | P1 |
| S11 | Portafolio público | Editorial | Explorar casos autorizados | O E05 | P1 |
| S12 | Acceso / cuenta | Instrumental | Ingresar o recuperar | O E06; transacción NV | P0/P1 |
| S13 | Acceso económico y retorno | Instrumental | Confirmar condiciones y estado | NV transaccional | P0 |
| S14 | Mi espacio | Operativa | Retomar | NV autenticado | P1/P2 |
| S15 | Centro de ayuda y confianza | Instrumental | Resolver duda | NV KH-13 | P1 |
| S16 | Estado transversal | Según superficie | Recuperar o comprender | NV | P0/P1 |
| S17 | Biblioteca personal | Instrumental | Recuperar recurso | NV | P2 si requiere nueva función |

Los P0 se refieren a bloquear únicamente el flujo afectado cuando existe riesgo real. El rediseño de todas las superficies no es condición para liberar mejoras independientes y verificadas.

## 7. Jerarquías de pantalla y navegación contextual

Wireframes textuales: orden funcional, no diseños finales ni nuevas URLs. En móvil, el orden de lectura debe preservar el de la tarea y del foco.

### S01 — Inicio: editorial orientado por propósito

```text
[Marca] [Explorar] [Rutas] [Comunidad] [Buscar] [Mi espacio]
--------------------------------------------------------
[Promesa concreta + búsqueda por necesidad] [Proceso real]
[Quiero empezar | Quiero hacer | Necesito resolver | Mejorar]
[Proyecto destacado: resultado + estado + explorar ruta]
[Selección de recursos utilizables ahora]
[Mundos de conocimiento / colecciones temáticas]
[Casos reales y encuentros si están disponibles]
[Cómo funciona / apoyo / procedencia y confianza]
[Ayuda + políticas + ecosistema]
```

Orden propuesto: promesa, intención, rutas, recursos disponibles, áreas, comunidad/evidencias, confianza. La fotografía complementa, no reemplaza el texto. Si no hay rutas ejecutables, mostrar exploración honesta o recursos alternativos en lugar de CTA engañoso. No publicar testimonios simulados. Probar comprensión en cinco segundos y primer clic.

### S02/S03 — Exploración

```text
[Breadcrumb opcional] [Título y búsqueda]
[Explorar | Biblioteca | Rutas]   [Ordenar]
[Facetas y disponibilidad]   [N resultados + filtros activos]
                              [Colecciones o lista de recursos]
                              [Paginación / cargar más]
                              [Reformular si no hay resultados]
```

En móvil, búsqueda y filtros activos visibles; panel de filtros con título, aplicar/limpiar y retorno de foco. Si se aplica automáticamente, no forzar saltos ni pérdida de control. Conservar selección en URL cuando sea adecuado. Separar cero resultados de error y de catálogo aún sin contenido. La vista Rutas muestra objetivos y estado, no las mismas tarjetas de curso bajo otro título.

### S04 — Ficha adaptable

```text
[Área / tipo] [Título] [Resultado / utilidad] [Guardar opcional]
[Portada o representación técnica] [Panel de acceso y condiciones]
[Alcance, nivel, formato, vigencia y disponibilidad pertinentes]
[Resumen] [Contenido] [Aplicación] [Confianza]
[Requisitos y advertencias relevantes antes de acceder]
[Autoría, licencia, versión, procedencia y fecha de revisión]
[Complementos justificados y ayuda]
```

Panel de acceso no oculta precio, restricciones ni información esencial en móvil. La divulgación progresiva puede ser mediante secciones o pestañas accesibles; si son pestañas, respetar semántica y teclado. No separar una advertencia crítica de la decisión a la que aplica. No ocultar licencia en un modal obligatorio para saber condiciones.

| Variante | Primera pregunta | Atributos y acción principal |
|---|---|---|
| Curso | ¿Qué aprenderé y aplicaré? | Objetivos, modalidad, tiempo, nivel, temario, práctica; iniciar/retomar/consultar acceso |
| Guía/protocolo | ¿Qué puedo resolver? | Contexto, alcance, pasos, riesgo, versión; consultar/descargar |
| Formato/plantilla | ¿Qué puedo completar o adaptar? | Formato, compatibilidad, muestra, licencia; obtener o abrir |
| Plano | ¿Qué puedo construir y con qué supuestos? | Dimensiones, materiales, alcance y restricciones; consultar/obtener |
| Encuentro/taller | ¿Puedo participar? | Fecha, zona horaria, lugar, logística, condiciones, cupo real si disponible; reservar en destino |
| Ruta | ¿Qué resultado puedo lograr? | Etapas, requisitos, estado, hitos y costos; explorar/iniciar/retomar |

Los tipos son variantes conceptuales. No reintroducir «kit» como tipo de contenido ni tratar «ruta» de proyecto como curso por defecto; respetar la distinción entre cursos y rutas compuestas de ADR-010 tras inspección.

### S05/S07 — Ruta: mapa de implementación

```text
[Objetivo] [Resultado esperado] [Estado / duración orientativa]
[Viabilidad: requisitos y alcance] [Costos conocidos / faltantes]
[Acción: explorar / iniciar / continuar / resolver bloqueo]
[Etapa 1 / momento según ruta]
  [Recurso obligatorio] [Bien físico] [Hito verificable]
[Etapa 2]
  [Recurso obligatorio] [Servicio opcional] [Hito verificable]
[Apoyo disponible y procedencia] [Registro contextual en cada actividad]
[Prueba, decisión e implementación diferenciadas si la ruta las contempla]
```

La ficha pública enfatiza la decisión; el mapa personal prioriza siguiente acción y progreso real. Mostrar cada tipo de elemento con verbo y estado. Una dependencia opcional no bloquea. Un insumo externo no es automáticamente comprado al abrir enlace. Separar costo total confirmado, costo parcial conocido y costos por definir; no mostrar un total ficticio. Si hay una ruta con etapas paralelas, no imponer orden artificial. Los hitos deben describir condiciones verificables, no un porcentaje decorativo. Cuando la ruta contemple experimentación, mostrar propósito, escala, condiciones, observaciones, iteración y decisión (ajustar, repetir, detener o implementar). No convertir estos momentos conceptuales en etapas obligatorias ni modificar las dependencias existentes. Mostrar acceso contextual a documentación en cada momento donde exista soporte.

### S06 — Aula o lector

```text
[Curso / sección] [Progreso de aprendizaje] [Modo enfoque]
[Temario]   [Objetivo y contenido]     [Herramientas contextuales]
            [Demostración / lectura]   [Recursos y referencias]
            [Actividad o reto]         [Notas/evidencia si existen]
            [Anterior | Siguiente]     [Ayuda]
```

El contenido tiene prioridad sobre paneles. En móvil, temario y herramientas pasan a controles accesibles que no esconden la actividad. Mantener alternativa textual para información indispensable en video. Mostrar guardado confirmado o error. No confundir modo enfoque con eliminación de ayuda, salida o controles accesibles. Preservar estaciones, cápsulas y retos existentes si se verifican.

### S14 — Mi espacio

```text
[Continuar: una acción concreta / bloqueo explicado]
[Proyectos y rutas activas: preparación / prueba / implementación si aplica] [Aprendizaje en curso]
[Biblioteca y recursos guardados] [Evidencias y retroalimentación]
[Próximos encuentros / acompañamiento si hay estado verificable]
[Ayuda y cuenta]
```

Sin actividades: orientar a explorar o recuperar accesos; sin coincidencias: indicar qué consulta se hizo. No gamificar por defecto. El avance de lectura, entregas, hitos y revisión se muestran separados. El estado de proyecto y acceso debe provenir de la fuente correspondiente, no de conteos calculados sobre datos incompletos.

### S08/S09/S10/S11/S15 — Superficies complementarias

| Superficie | Orden recomendado | Regla de salida |
|---|---|---|
| Evidencia | Momento y propósito → requisitos → registro/observación → estado → devolución → visibilidad | Confirmación explícita, privacidad independiente |
| Acompañamiento | Necesidad → modalidad y alcance → condiciones → canal → estado | Volver a recurso o proyecto; no prometer atención no confirmada |
| Comunidad | Propósito → encuentros activos → clínica → casos/actores → participación | Destino y disponibilidad claros, vacíos honestos |
| Portafolio | Contexto → casos autorizados → detalle con procedencia → acciones permitidas | No mostrar información privada ni ejemplos ficticios como reales |
| Ayuda | Búsqueda/pregunta → orientación por necesidad → respuesta → contacto responsable | Retorno al contexto, una fuente editorial de políticas |

## 8. Contratos de interacción

Contratos UX: precondición, respuesta visible, recuperación y evidencia de éxito. No representan especificación de API. Cada IX se debe mapear a componentes, operaciones y permisos vigentes.

| ID | Evento / precondición | Respuesta esperada | Fallo y recuperación | Confirmación |
|---|---|---|---|---|
| IX01 | Buscar o cambiar filtros | Resultados pertinentes, conteo si confiable, filtros activos | Diferenciar vacío/error, reintentar o limpiar | Resultado y URL/contexto recuperables |
| IX02 | Abrir ficha/guardar recurso | Tipo, alcance, estado, CTA; guardado solo si permitido | Sin sesión, orientar; no afirmar guardado sin persistencia | Estado leído de fuente autorizada |
| IX03 | Ingresar/adquirir/acceder | Diferenciar sesión, derecho, matrícula y pago; mostrar condiciones | Pendiente, expirado, denegado, cancelar o recuperar según política | Derecho vigente, no simple retorno de pago |
| IX04 | Iniciar/retomar ruta | Viabilidad, dependencias y próximo paso | Bloqueo concreto, alternativa aprobada o exploración | Inicio/avance persistido según contrato |
| IX05 | Continuar lección o actividad | Contexto, instrucciones, estado y avance | Error de guardado, pérdida de conexión; reintento sin duplicación si soportado | Confirmación de servidor o estado explícito local no sincronizado |
| IX06 | Enviar/revisar/publicar evidencia | Requisitos, progreso de carga, estado y visibilidad | Archivo inválido, rechazo, fallo; corregir o reintentar | Recepción/revisión/publicación separadas y autorizadas |
| IX07 | Iniciar transición de cuenta/pago | Destino y condiciones claros | Cancelación, sesión expirada, retorno inválido; ayuda segura | Estado consultado a fuente de verdad |
| IX08 | Solicitar acompañamiento | Tipo, alcance, canal y estado | Sin oferta/cupo, informar opciones reales | Solicitud recibida no equivale a cita |
| IX09 | Abrir destino de ecosistema | Identidad y acción esperada, retorno disponible | Destino caído o acceso denegado; no perder contexto | Confirmar estado solo si integración lo permite |
| IX10 | Consultar ayuda | Respuesta vigente y contacto responsable | Sin resultado, alternativa accesible | Usuario puede retornar al contexto |
| IX11 | Descargar recurso | Versión, formato y permisos | Enlace vencido o red caída; solicitar nuevo acceso | Descarga iniciada/servida, sin asumir lectura |
| IX12 | Cambiar privacidad o retirar consentimiento | Consecuencia, alcance y estado explícitos | Operación fallida, no afirmar revocación | Confirmación según política y permisos |
| IX13 | Probar, iterar o decidir implementación cuando proceda | Propósito, escala, condiciones seguras, criterio de éxito y registro contextual; decisión explícita y siguiente acción | Resultado insuficiente: ajustar, repetir, detener o solicitar apoyo; no afirmar validación ni saltar requisitos | Decisión y evidencia persistidas según capacidades y reglas vigentes; sin publicación automática |

### 8.1 Recomendaciones pertinentes (UX-04)

Priorizar relación editorial o de dominio explícita: prerrequisito, componente de ruta, complemento útil para el mismo propósito, caso aplicado, alternativa compatible. Filtros de elegibilidad: acceso/estado comunicado, contexto, licencia o condiciones relevantes y permisos. Un tema compartido no basta para recomendar. No mezclar ventas cruzadas con requisitos pedagógicos. Si falta relación confiable, omitir o mostrar exploración general claramente separada. Antes de cambiar algoritmo, auditar fuentes y fixtures. Fixture obligatorio: BioCorral no debe presentar catación, barnizado o valoración predial como complementos sin una justificación concreta aprobada; revisar también la oferta de inscripción.

### 8.2 Estado, derechos y CTA

| Condición conceptual | CTA principal | Mensaje de apoyo |
|---|---|---|
| Público y utilizable | Consultar | Alcance y condiciones |
| Requiere autenticación | Ingresar para continuar | Explicar por qué y destino de retorno |
| Requiere adquisición | Consultar condiciones / adquirir | Precio, moneda, inclusiones, restricciones y políticas aplicables |
| Pago o autorización pendiente | Consultar estado | No duplicar operación ni declarar éxito |
| Derecho vigente | Iniciar / continuar | Contexto y próximo paso |
| Derecho vencido o revocado | Consultar opciones de acceso | Motivo comunicable, ayuda; no exponer información restringida |
| Próximo / no disponible | Conocer estado | Fecha solo si está confirmada; no prometer acceso |
| Dependencia bloqueada | Revisar requisitos | Qué falta y alternativa autorizada si existe |
| Estado desconocido / error | Reintentar / consultar ayuda | No confundir error técnico con indisponibilidad comercial |

No derivar permisos de un CTA oculto: el backend conserva control de acceso. La UI nunca debe recibir o renderizar contenido restringido para ocultarlo con CSS. Mantener precios y moneda de la fuente responsable; no introducir descuentos ni condiciones no aprobados.

## 9. Modelo de estados y recuperación

Los estados siguientes son semántica de presentación, no cambios a la máquina de estados de dominio. Combinar dimensiones sin colapsarlas en una sola etiqueta.

| Dimensión | Ejemplos de significado | Fuente a reconciliar |
|---|---|---|
| Publicación/madurez | Borrador, publicado, en revisión; madurez editorial declarada | CMS y reglas editoriales |
| Disponibilidad de oferta | Disponible, próximo, no disponible, desconocido | Oferta/catálogo responsable |
| Autenticación | Anónimo, sesión válida, expirada | Cuenta central / sesión vigente |
| Derecho | Elegible, activo, pendiente, expirado, revocado | Autorización existente |
| Aprendizaje | No iniciado, en curso, completado según regla | LMS o módulo formativo |
| Hito de aplicación | Pendiente, evidencia registrada, revisión, verificado según regla | Dominio de ruta/práctica |
| Visibilidad de evidencia | Privada, acceso de revisión autorizado, publicación autorizada | Permisos y consentimiento |
| Acompañamiento | Sin solicitud, recibida, sesión confirmada, cierre | Sistema responsable |
| Conectividad | Cargando, sin red, error, dato desactualizado si conocido | Cliente y respuesta de servicio |

```mermaid
stateDiagram-v2
  [*] --> Consulta
  Consulta --> Bloqueado: requisito no satisfecho
  Consulta --> Disponible: condiciones verificadas
  Bloqueado --> Consulta: revalidar o alternativa
  Disponible --> EnCurso: inicio confirmado
  EnCurso --> EnRevision: entrega confirmada cuando aplica
  EnRevision --> EnCurso: corrección requerida
  EnRevision --> HitoVerificado: regla satisfecha
  EnCurso --> HitoVerificado: regla sin revisión humana
  HitoVerificado --> EnCurso: siguiente elemento
  HitoVerificado --> Cierre: requisitos finales satisfechos
```

No todas las rutas usan revisión humana. Publicación no pertenece al estado de hito: requiere decisión separada. La pérdida de acceso durante un proyecto no borra automáticamente el historial; aplicar reglas de dominio y comunicar qué puede recuperarse.

| Situación | Diseño de recuperación |
|---|---|
| Carga inicial | Indicador anunciado, preservar layout; no falsificar resultados |
| Sin resultados | Filtros activos, reformular o limpiar; no recomendar contenido irrelevante |
| Sin contenidos en comunidad | Explicar estado, ofrecer canal o recurso existente |
| Error parcial | Conservar contenido confiable; marcar sección fallida y reintentar |
| Sesión expirada | Informar, recuperar sesión y destino autorizado; no perder borrador si existe soporte |
| Sin red | Distinguir contenido accesible localmente del que requiere red; no prometer sincronización |
| Acción pendiente | Mostrar pendiente; evitar doble envío; reconciliar estado real |
| Permiso denegado | Explicar lo comunicable, no revelar objeto ajeno; acceso o ayuda según regla |
| Cambio de versión | Informar qué versión se consulta y compatibilidad; no sobreescribir evidencia histórica |

## 10. Continuidad del ecosistema y límites de dominio

```mermaid
flowchart LR
  K[Iwagé Conocimiento] -->|Cuenta, encuentro o transacción según contrato vigente| R[Reservas]
  K -->|Contexto pedagógico y acción operativa autorizada| B[BioCorral]
  K -.->|Derivación futura a actores o servicios| C[Iwagé Conecta]
  K -->|Recurso o servicio externo identificado| O[Otros destinos]
  R -.->|Estado y retorno autorizados| K
  B -.->|Retorno y referencia si existe contrato| K
  C -.->|Estado y retorno si se habilitan| K
```

Las flechas son responsabilidades de experiencia, no evidencia de APIs disponibles. No crear integraciones nuevas por diseño visual.

| Dominio | Responsabilidad propuesta de UX | Fuente de verdad a verificar | Prohibición |
|---|---|---|---|
| Conocimiento | Descubrimiento, ficha, aula, rutas y contexto pedagógico | CMS y servicios del portal | Duplicar cuentas, cobros o registros operativos |
| Reservas | Cuenta central/encuentros/transacciones según implementación vigente | Servicios existentes de Reservas y pasarela | Simular confirmaciones por parámetros de retorno |
| BioCorral | Operación y registro del corral | Aplicación operativa | Duplicar registros o convertirlos automáticamente en evidencia pública |
| Conecta | Red territorial y articulación de actores/servicios; integración futura condicionada | Modelo y arquitectura de Conecta por verificar | Presentar directorio, reputación o disponibilidad no implementados |
| Otros proveedores | Bien o servicio específico, condiciones propias | Sistema del proveedor | Atribuir garantía, precio o stock sin fuente |

### 10.1 Secuencia de derivación

```mermaid
sequenceDiagram
  participant U as Usuario
  participant K as Conocimiento
  participant D as Dominio responsable
  U->>K: Selecciona acción externa
  K-->>U: Destino, condiciones y propósito
  U->>D: Continúa por mecanismo autorizado
  D-->>U: Estado de operación o cancelación
  U->>K: Regresa a contexto seguro
  K->>D: Verifica estado si contrato existente lo permite
  K-->>U: Estado confirmado o pendiente/desconocido
```

Antes: identificar destino, qué se hará y quién lo gestiona. Durante: usar autenticación y autorización vigentes, no pasar información sensible en URL, no prometer que mantiene sesión si no se verifica. Después: recuperar contexto mediante retorno seguro; consultar estado autorizado, nunca aceptar el navegador como prueba de pago o reserva. Si no hay integración de consulta, indicar dónde verificar sin inventar sincronización.

### 10.2 Mapa de servicio para una ruta

| Capa | Descubrir | Decidir | Ejecutar | Verificar | Continuar |
|---|---|---|---|---|---|
| Usuario | Busca propósito | Revisa condiciones | Consulta/aplica | Entrega evidencia | Pide apoyo o avanza |
| Frontstage | Explorador | Ficha de ruta | Aula/mapa | Estado y revisión | Mi espacio/ayuda |
| Backstage a reconciliar | Índice y relaciones | Disponibilidad y derechos | Persistencia y actividad | Validación, permisos | Estado y derivación |
| Dependencia externa | Ninguna obligatoria para explorar | Oferta si aplica | Insumo/sesión/registro | Confirmación autorizada | Reservas/aliado si habilitado |
| Evidencia de servicio | Resultado pertinente | Ruta viable o bloqueo | Acción confirmada | Hito según regla | Contexto recuperable |

## 11. Accesibilidad, movilidad y experiencia en campo

Mantener objetivos de IC-UX-001/002: WCAG 2.2 AA dentro del alcance y Core Web Vitals p75 LCP ≤2,5 s, INP ≤200 ms, CLS ≤0,1. Son metas, no resultados medidos. Referencias metodológicas: W3C WCAG 2.2 (https://www.w3.org/TR/WCAG22/) y web.dev Web Vitals (https://web.dev/articles/vitals), heredadas de los entregables precedentes.

| Contexto | Requisito de experiencia | Prueba |
|---|---|---|
| Móvil con una mano | Acción principal alcanzable, controles no superpuestos, retorno visible | Android/iOS representativos; orientación y teclado virtual |
| Pantalla estrecha/zoom | Reflujo a 320 CSS px según criterio aplicable; sin pérdida de contenido | 320, 360, 768 y 1280 CSS px como puntos de prueba, no breakpoints definitivos |
| Teclado y lector | Orden lógico, nombre/rol/valor, foco visible y no oculto, anuncios de estado | Navegación completa sin ratón y lector de pantalla |
| Campo/sol | Contraste, letra legible, estado no dependiente de color | Revisión de IC-UX-002 y prueba situada |
| Red lenta | Priorizar texto, imágenes diferidas no críticas, no autoplay | Perfil de red lento documentado, caché fría y caliente |
| Desconexión | Estado honesto, reintento, evitar pérdida si soporte existente | Desconectar durante lectura/envío y restablecer |
| Táctil | Objetivo 44×44 CSS px cuando viable; mínimo 24×24 o excepciones WCAG 2.2 2.5.8 | Inspección y prueba real |
| Movimiento | Respetar prefers-reduced-motion, no depender de animación | Preferencia activada |

Los paneles colapsables deben anunciar su estado y restaurar foco cuando corresponda. Los errores indican causa y corrección sin depender únicamente de color. Las rutas gráficas requieren equivalente textual y orden semántico. Si se propone almacenamiento offline de evidencias, exige diseño separado de privacidad, cuotas, cifrado cuando corresponda, conflictos y caducidad; no es una capacidad comprometida aquí.

## 12. Matriz de trazabilidad y decisiones

| AX | Decisión propuesta | Hallazgo origen | Superficies | Validación | Prioridad |
|---|---|---|---|---|---|
| AX01 | Identidad consistente y navegación de intención | UX-01/02/08 | S01–S03 | V01/V02 | P1 |
| AX02 | Inventario único con vistas y estado explícito | UX-03 | S02/S03 | V03 | P1 |
| AX03 | Ficha por tarea, detalles progresivos y variantes | UX-09/10 | S04 | V04 | P1 |
| AX04 | Relaciones justificadas para recomendaciones | UX-04 | S04/S06/S13 | V05 | P1 |
| AX05 | Viabilidad de ruta antes de inicio y costos honestos | UX-05 | S05/S07 | V06 | P0 |
| AX06 | Estados vacíos con continuidad real | UX-06 | S10/S11/S14/S16 | V07 | P1 |
| AX07 | Continuidad segura entre dominios | UX-07 | S09/S12/S13 | V08/V09 | P0/P1 |
| AX08 | Accesibilidad y recuperación en campo | UX-11/12 | Todas | V10/V11 | P0/P1 |
| AX09 | Ayuda contextual y política canónica | UX-13 | S15 y transversal | V12 | P1 |
| AX10 | Progreso pedagógico distinto de práctica y publicación | UX-14 | S06–S08/S14 | V13/V14 | P1 |
| AX11 | Espacio personal orientado a siguiente acción | UX-14 | S14/S17 | V15 | P1/P2 |
| AX12 | No alterar taxonomía, permisos ni propiedad de datos sin ADR | Transversal | Todas | V16 | P0 |
| AX13 | Diferenciar prueba acotada, iteración e implementación; documentación transversal proporcional | Refinamiento del promotor 2026-12-07; UX-14 | S06–S08/S14 | V17/V18 | P1 para semántica; P2/ADR si exige capacidades nuevas |

Todas las AX son propuestas, no aprobaciones. Las decisiones que requieran cambios de contrato o nueva capacidad pasan por evaluación técnica y ADR correspondiente; no se implementan implícitamente como parte del rediseño.

## 13. Validación de experiencia

### 13.1 Escenarios de aceptación

| V | Escenario | Aceptación verificable |
|---|---|---|
| V01 | Visitante nuevo | Comprende conocimiento aplicado y distingue rutas de cursos sin explicación del moderador |
| V02 | Primer clic hacia ruta | Encuentra entrada visible desde inicio y menú móvil |
| V03 | Buscar recurso utilizable | Filtra, distingue estado, recupera búsqueda al regresar; cero resultados se explica |
| V04 | Decisión sobre guía/curso/plano | Ubica alcance, licencia, versión, condiciones y CTA; teclado operativo |
| V05 | BioCorral y recomendaciones | Solo relaciones justificadas en ficha y oferta; vacío válido si no existen |
| V06 | Meliponario con dependencia requerida inválida | No permite inicio engañoso; explica bloqueo o alternativa autorizada; prueba también el caso viable |
| V07 | Portafolio y clínica vacíos | Mensaje honesto, acción existente, sin testimonios ni conteos ficticios |
| V08 | Entrada y retorno entre portales | Sesión válida, expirada, cancelación y destino inválido; sin cuenta duplicada ni retorno abierto |
| V09 | Pago/reserva | Aprobado, pendiente, rechazado/cancelado y expiración en sandbox; estado según fuente autorizada, sin doble operación |
| V10 | Accesibilidad | Teclado, lector, zoom, foco, contraste, nombres, errores y equivalentes de diagramas; sin bloqueo crítico |
| V11 | Red lenta/desconexión | Respuesta honesta, reintento, no afirmar guardado o sincronización inexistente |
| V12 | Ayuda contextual | Encuentra política vigente o contacto y retorna sin perder contexto |
| V13 | Aula y avance | Retoma punto correcto; finalización de lección no acredita hito por sí sola |
| V14 | Evidencia y consentimiento | Borrador/entrega/revisión según capacidades, privacidad por defecto, revocación y permisos comprobados |
| V15 | Mi espacio | Siguiente acción válida; derecho vencido y estado vacío orientan sin falsa continuidad |
| V16 | Regresión de contratos | Pruebas existentes de acceso, ACL, pagos, rutas, matrículas, evidencias y editorial pasan; diferencias justificadas |
| V17 | Prueba acotada y decisión | Distingue ensayo de implementación; puede repetir, ajustar, detener o avanzar según criterio y requisitos; no impone ensayo a una consulta o práctica directa autorizada |
| V18 | Documentación contextual | Registra en momentos pertinentes sin duplicar datos; distingue observación, decisión y evidencia, respeta permisos y publicación opcional |

### 13.2 Protocolo

1. Levantar inventario real, versión/commit, rutas, componentes, roles y capturas de línea base en staging sin exponer datos personales.
2. Ejecutar pruebas moderadas de las tareas J01–J07 con 6–8 participantes de perfiles variados como primera ronda exploratoria; usar prototipos antes de modificar producción. Reportar conteos, ayudas, errores, tiempo y comentarios; no interpretar muestra pequeña como representativa estadísticamente.
3. Comparar contra línea base y contra hipótesis Knowledge Studio. Medir primer clic, comprensión de etiquetas y éxito de tarea. Probar tree testing del mapa propuesto para rutas, ayuda, biblioteca y retorno personal.
4. Completar pruebas técnicas y de accesibilidad en staging, con identidades y pagos de prueba, datos sintéticos y fixtures de permisos/errores. Registrar condiciones, navegador, viewport, evidencia y severidad.
5. Priorizar correcciones y repetir casos críticos. Si falta acceso al sistema o datos, marcar NV y no convertirlo en aprobado.

### 13.3 Indicadores

| Indicador | Meta propuesta (heredada o refinada) |
|---|---|
| Éxito sin ayuda en tareas esenciales | ≥80% en ronda exploratoria; informar n y fallos críticos |
| Comprensión de aplicación real | ≥80% de participantes de prueba |
| Tiempo de descubrimiento pertinente | Mejora del 20% en mediana frente a línea base, sin perder exactitud |
| Rutas ofrecidas como iniciables con requisitos válidos | 100% de fixtures críticos |
| Recomendaciones con vínculo justificado | 100% de fixtures críticos |
| Continuidad y retorno seguros | 100% de escenarios críticos |
| Privacidad y autorización | Cero exposición no autorizada en escenarios de prueba |
| Evidencia de aplicación | Medir hitos verificados sobre prácticas elegibles; fijar meta tras línea base |
| Aprendizaje experimental | Medir decisiones trazables en pruebas elegibles (ajustar, repetir, detener, implementar), sin premiar solo el escalamiento; fijar meta tras línea base |
| Rendimiento y accesibilidad | Objetivos de §11; no declarar conformidad sin evaluación completa |

Instrumentación propuesta: reutilizar eventos existentes antes de añadir `search_submitted`, `filter_applied`, `resource_viewed`, `route_viewed`, `route_blocked`, `route_started`, `lesson_resumed`, `practice_submitted`, `milestone_verified`, `handoff_started`, `handoff_returned`, `help_opened`. Diferenciar intención, resultado y fallo; no duplicar eventos al reintentar. No enviar textos de consultas sensibles, correos, evidencias, coordenadas ni identificadores personales a analítica de comportamiento. Conciliar consentimiento y retención con políticas. El éxito de una consulta no debe estimarse simplemente por clic en compra.

## 14. Alcance de lanzamiento y evolución

| Tramo | Prioridad | Incluye | No incluye por defecto |
|---|---|---|---|
| A. Reconciliar y proteger | P0 | Dependencias, derechos, estado de pagos, privacidad, regresión; UX-04/05 | Rehacer servicios |
| B. Descubrir y decidir | P1 | Navegación, inicio, exploración, fichas y rutas, estados | Nuevo motor de búsqueda si no se justifica |
| C. Experimentar, implementar y continuar | P1 | Aula, mapa personal, distinción de prueba/implementación, documentación contextual, ayuda y retorno usando capacidades existentes | Nuevo motor de experimentos, bitácora, sincronización offline o scoring sin aprobación |
| D. Ampliar espacio personal | P2 | Biblioteca y continuidad de proyectos donde falten capacidades | Convertir toda experiencia en tablero administrativo |
| E. Continuidad territorial | P2/P3 | Conecta y otros servicios conforme a contratos aprobados | Directorios y reservas ficticios, duplicación de datos |

No lanzar una función crítica defectuosa solo por completitud visual. Permitir releases incrementales si no rompen los recorridos y sus dependencias.

## 15. Handoff a IC-UX-004 e IC-UX-005

### 15.1 Inventario de patrones requeridos

| Familia | Patrones del futuro IDS | Superficies |
|---|---|---|
| Navegación | Header, navegación local/personal, breadcrumbs, búsqueda, transición interportal | S01–S17 |
| Descubrimiento | Tarjetas diferenciadas, colección editorial, lista técnica, facetas, filtros activos, paginación | S01–S04 |
| Decisión | Resumen de ficha, panel de acceso, metadatos, licencia, disponibilidad, costo conocido | S04/S05/S13 |
| Rutas | Etapa, elemento, dependencia, hito, mapa, próxima acción, indicador de progreso semántico, ciclo de prueba y decisión si procede | S05/S07/S14 |
| Aula | Temario, estación, cápsula, actividad, checklist, recurso contextual, modo enfoque | S06 |
| Evidencia | Registro/carga contextual transversal, observación, resultado y decisión, revisión, estado de entrega, consentimiento, visibilidad | S08/S11 |
| Acompañamiento | Modalidad, condiciones, actor, sesión, solicitud, transición | S09/S10 |
| Confianza y ayuda | Procedencia, madurez declarada, versión, referencia, ayuda contextual | S04/S15 y transversal |
| Estados transversales | Carga, vacío, error, sin red, denegado, expirado, pendiente, confirmación | Todas |

IC-UX-004 especificará tokens de IC-UX-002, anatomía, variantes, estados, reglas de contenido, semántica accesible y comportamiento responsive de estos patrones. No crear componentes por pantalla cuando compartan responsabilidad; no forzar un componente único que elimine atributos de dominio. IC-UX-005 prototipará las superficies S01–S15 priorizadas y estados críticos S16, con datos sintéticos claramente señalados y escenarios de J01–J07.

### 15.2 Gate de salida propuesto

| Criterio | Evidencia requerida | Estado inicial |
|---|---|---|
| G1: coherencia con IC-UX-001/002 | Matriz de trazabilidad AX, revisión del promotor | Documentado; aprobación pendiente |
| G2: arquitectura de información | Mapa, etiquetas y prueba inicial de árbol/primer clic | Propuesto; prueba pendiente |
| G3: reconciliación con ADR-010/011 y KH-13 | Inventario real, rutas, contratos y diferencias | NV |
| G4: viabilidad de UX-05 y pertinencia UX-04 | Fixtures y condiciones verificadas en staging | NV; riesgo heredado |
| G5: continuidad y permisos | Casos de cuenta, pago, retorno y privacidad | NV |
| G6: criterios para IDS | Inventario de familias y estados, responsables de validación | Documentado; reconciliación pendiente |
| G7: protocolo UX | Escenarios, métricas, pruebas y evidencia | Documentado; ejecución pendiente |

El gate documental permite preparar IC-UX-004 como propuesta, pero no aprobar producción. El gate de implementación exige evidencia de pruebas críticas y aceptación de decisiones pendientes. La numeración de ADR/KH posterior se verifica contra el repositorio antes de asignar nuevos códigos.

### 15.3 Primera instrucción propuesta para el agente

> Ejecuta una reconciliación **solo lectura** de IC-UX-001, IC-UX-002 e IC-UX-003 contra el commit actual de Iwagé Conocimiento. Localiza ADR-010/011, KH-13, taxonomía, rutas públicas/privadas, componentes, estados, roles, contratos de cuenta, pagos, derechos, rutas, evidencias y acompañamiento. Para cada S, IX y AX indica ruta/componente/servicio real, evidencia (archivo y referencia), estado existente, diferencia, prioridad y si puede resolverse en presentación o requiere cambio de dominio/ADR. Contrasta específicamente la ruta meliponario y las recomendaciones BioCorral, sin alterar datos ni reglas. Reconcilia AX13/IX13/V17/V18 con actividades, hitos, bitácora y evidencias existentes; identifica cómo diferenciar ensayo e implementación sin nuevos estados o entidades implícitos. Inventaría los puntos de integración con Reservas, BioCorral y Conecta indicando implementado, propuesto o no disponible. Entrega informe de reconciliación, matriz de cobertura, capturas de staging si hay acceso autorizado, y lista de bloqueos y decisiones. No modifiques código, esquema, contratos, contenidos, permisos ni despliegues. No cierres gates sin evidencia. Usa la numeración de documentos vigente y propone siguiente paso para IC-UX-004/005.

## 16. Fuentes, decisiones abiertas y control de cambios

Fuentes internas: IC-UX-001-Auditoria-UX-UI-Benchmark-v0.1.0.md (§3–7, §10, E01–E07), IC-UX-002-Identidad-Visual-Direccion-Artistica-v0.1.0.md (§4, §9–14), tablero visual de IC-UX-002. ADR-010, ADR-011 y KH-13 se referencian por su alcance reportado, no se han leído sus contenidos completos. No se declara haber revisado nuevamente los sitios o repositorios. Las fuentes públicas metodológicas se heredan de los documentos anteriores.

| Decisión abierta | Propuesta de partida | Quién debe validar |
|---|---|---|
| Nombre de área privada | Mi espacio como etiqueta; preservar URLs y modelo | Producto/editorial |
| Entrada de rutas | Nivel 1 o acceso destacado sin inventario duplicado | Producto/UX/arquitectura |
| Tres modos de exploración | Misma fuente, diferencias de presentación | Producto/UX/técnico |
| Taxonomía de variantes | Mapear a esquema real, sin nuevos tipos implícitos | Editorial/técnico |
| Disponibilidad y elegibilidad de ruta | Estado explícito derivado de reglas reales | Producto/arquitectura |
| Recomendaciones | Vínculos justificados; revisar oferta y ficha | Editorial/producto |
| Alcance personal y offline | Priorizar funciones existentes; nuevas capacidades P2/ADR | Producto/técnico |
| Integración Conecta | Solo derivación futura según contrato aprobado | Responsables de dominios |
| Experimentación y documentación | Semántica flexible de prueba, iteración, decisión e implementación con registro contextual; alcance real a reconciliar | Producto/pedagogía/arquitectura |

| Versión | Fecha | Cambio | Estado |
|---|---|---|---|
| 0.1.0 | 2026-12-07 | Arquitectura propuesta, journeys, superficies, contratos UX, estados, integración y gate de salida | Pendiente de validación |
| 0.2.0 | 2026-12-07 | Separa experimentar e implementar, hace transversal la documentación, actualiza J01/J02, S07/S08, IX13, AX13, V17/V18 y handoff a IDS | Propuesta revisada; pendiente de reconciliación |
