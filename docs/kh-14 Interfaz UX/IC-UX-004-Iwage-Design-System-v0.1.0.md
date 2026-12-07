---
id: IC-UX-004
titulo: Iwagé Design System
version: 0.1.0
fecha: 2026-12-07
estado: Propuesto — pendiente de reconciliación
producto_piloto: Iwagé Conocimiento
precedentes: [IC-UX-001 v0.1.0, IC-UX-002 v0.1.0, IC-UX-003 v0.2.0]
---

# IC-UX-004 — Iwagé Design System

## 0. Resumen ejecutivo

IDS es una arquitectura de decisiones visuales, componentes, patrones, documentación y calidad. No es una biblioteca ya instalada ni una nueva marca. Knowledge Studio es la extensión expresiva de Conocimiento, con tres densidades: editorial (inspirar), instrumental (orientar) y operativa (ejecutar). El núcleo podrá adoptarse en otros productos tras revisión de sus contratos. El piloto debe demostrar identidad, utilidad y continuidad, no uniformar todo el ecosistema.

**Insumos leídos localmente:** IC-UX-001 v0.1.0 (hallazgos UX-01–14); IC-UX-002 v0.1.0 (dirección y paleta); IC-UX-003 v0.2.0 (S01–17, IX01–13, AX01–13, V01–18). No se inspeccionó código, tokens actuales, manual institucional ni sesiones privadas; los gates heredados siguen abiertos. No se selecciona framework, biblioteca ni plataforma de diseño antes del inventario técnico. No se modificó GitHub.

## 1. Capas y propiedad

```mermaid
flowchart TD
  F[IDS Foundations] --> C[IDS Core]
  C --> P[IDS Patterns]
  P --> K[IDS Knowledge]
  K --> T[Templates Conocimiento]
  P -. adopción futura .-> R[Reservas / Conecta / BioCorral]
  G[Governance y calidad] -. controla .-> F
  G -. controla .-> T
```

| Capa | Responsabilidad | Límite |
|---|---|---|
| Foundations | Primitivos, roles semánticos, tipografía, espacio, movimiento | Sin lógica de negocio |
| Core | Controles, feedback, navegación elemental | Sin acceso directo a APIs de dominio |
| Patterns | Acceso, identidad, confianza, continuidad, filtros | Contratos explícitos; no autoriza por sí mismo |
| Knowledge | Recursos, rutas, aula, experimentación, evidencia, acompañamiento | Consume contratos del producto, no impone entidades nuevas |
| Templates | Composición S01–S17, densidades y responsive | No duplica componentes por pantalla |
| Governance | Versiones, documentación, revisión y pruebas | Propuesta de roles, no organigrama aprobado |

## 2. Principios de diseño

1. Propósito antes que inventario: orientar por necesidad y resultado sin impedir búsqueda directa.
2. Diferenciación editorial donde aporta sentido; precisión instrumental y foco operativo donde importa la tarea.
3. Semántica antes que decoración: disponibilidad, madurez, derecho, avance, verificación y privacidad separados.
4. Una acción dominante por bloque de decisión; verbos inequívocos; sin acción ficticia.
5. Accesibilidad incorporada en anatomía y estados, no como corrección posterior.
6. Campo primero: texto útil antes que medios, recuperación honesta, móvil y redes limitadas.
7. Documentar de manera proporcional y transversal; no obligar experimentación en consultas o técnicas directas autorizadas.
8. Reutilizar lo existente; no cambiar contratos, permisos, datos o reglas de negocio sin evaluación y ADR.

## 3. Tokens: arquitectura y distribución

```mermaid
flowchart LR
  A[Primitivos: forest, paper, space 16] --> B[Semánticos: action.primary, surface.page]
  B --> C[Componente: button.background]
  C --> D[Patrón / plantilla]
```

El JSON anexo utiliza `$type`, `$value`, alias de ruta y tipos de dimensión/color en la estructura del formato DTCG 2025.10 [R1]. Es un archivo candidato, no una certificación de compatibilidad con Figma o herramientas concretas. La nomenclatura CSS de referencia es `--ids-` + ruta con guiones; por ejemplo `--ids-semantic-action-primary`. Consumir roles semánticos, no hexadecimales en componentes. Los primitivos se reservan para definición y gráficos no semánticos. Generar CSS a partir de una fuente de verdad tras reconciliar el stack. Los breakpoints son referencias de build (CSS variables no sustituyen directamente valores de media queries). No introducir dependencias para un cambio que el stack existente resuelva.

### 3.1 Color

| Primitivo | Valor | Semántica principal |
|---|---|---|
| `paper` | `#F5F3EB` | surface.page |
| `white` | `#FFFFFF` | surface.reading, text.on-action, focus.inner |
| `ink` | `#262C29` | text.primary |
| `forest` | `#294C38` | text.brand, action.primary, focus.outer |
| `sage` | `#829477` | accent.sage |
| `clay` | `#BA7858` | accent.clay |
| `sand` | `#D9C9A7` | Primitivo auxiliar |
| `muted` | `#59665A` | text.secondary, status.neutral |
| `clay-deep` | `#8C4B32` | text.accent |
| `border` | `#758371` | border.control |
| `link` | `#375E47` | text.link |
| `success` | `#356044` | status.success |
| `warning` | `#795210` | status.warning |
| `danger` | `#9D3432` | status.error |
| `info` | `#315E78` | status.info |
| `forest-hover` | `#203C2C` | action.hover |
| `forest-pressed` | `#183124` | action.pressed |
| `soft-green` | `#E3E9DE` | surface.selected |
| `soft-warm` | `#EDE4D4` | surface.annotation |
| `soft-red` | `#F8E7E5` | surface.error |
| `soft-blue` | `#E8EFF4` | surface.info |

La paleta principal conserva IC-UX-002; hover, pressed y fondos suaves son ampliaciones propuestas. Estado temático no equivale a estado semántico. Fondos claros de salvia y arcilla no deben utilizarse como texto normal. Iconos, texto y motivo acompañan estado. El foco utiliza anillo blanco interior y bosque exterior; probar fondos oscuros, imágenes y contenedores con overflow. En deshabilitado, explicar el motivo cuando sea relevante fuera del control; no depender de tooltip en un control no enfocable. No usar opacidad global para estados.

### 3.2 Pares de contraste calculados

Luminancia sRGB, sin transparencias. WCAG 2.2 AA exige 4.5:1 para texto normal, 3:1 para texto grande y 3:1 para componentes/indicadores no textuales aplicables [R2]. Las pruebas de render real, foco y contraste sobre imágenes siguen pendientes.

| Primer plano | Fondo | Ratio | Umbral | Resultado |
|---|---|---:|---:|---|
| ink | paper | 12.82:1 | 4.5:1 | Cumple par |
| muted | paper | 5.44:1 | 4.5:1 | Cumple par |
| forest | paper | 8.65:1 | 4.5:1 | Cumple par |
| white | forest | 9.61:1 | 4.5:1 | Cumple par |
| white | forest-hover | 12.04:1 | 4.5:1 | Cumple par |
| white | forest-pressed | 13.97:1 | 4.5:1 | Cumple par |
| link | white | 7.36:1 | 4.5:1 | Cumple par |
| link | paper | 6.62:1 | 4.5:1 | Cumple par |
| clay-deep | paper | 5.97:1 | 4.5:1 | Cumple par |
| ink | soft-green | 11.51:1 | 4.5:1 | Cumple par |
| ink | soft-warm | 11.29:1 | 4.5:1 | Cumple par |
| border | paper | 3.61:1 | 3:1 | Cumple par |
| border | white | 4.01:1 | 3:1 | Cumple par |
| forest | white | 9.61:1 | 3:1 | Cumple par |
| forest | paper | 8.65:1 | 3:1 | Cumple par |
| success | paper | 6.50:1 | 4.5:1 | Cumple par |
| warning | paper | 6.24:1 | 4.5:1 | Cumple par |
| danger | soft-red | 5.91:1 | 4.5:1 | Cumple par |
| info | soft-blue | 6.02:1 | 4.5:1 | Cumple par |
| sage | paper | 2.93:1 | 4.5:1 | No usar para este fin |
| clay | paper | 3.20:1 | 4.5:1 | No usar para este fin |

### 3.3 Tipografía y retícula

| Rol | Móvil / escritorio | Interlineado | Familia |
|---|---|---|---|
| Hero editorial | 36–44 / 56–72 px | 1.1 | Fraunces |
| H1 | 28–36 / 40–48 px | 1.15 | Fraunces o Manrope según expresión |
| H2 | 24–28 / 28–36 px | 1.2 | Manrope / Fraunces editorial |
| H3 | 20–22 / 20–24 px | 1.3 | Manrope |
| Lectura | 16–18 / 17–18 px | 1.6 | Manrope |
| UI | 15–16 px | 1.45 | Manrope |
| Metadatos | 13–14 px | 1.45 | Manrope |

Usar rem, escalas fluidas y jerarquía HTML independiente del tamaño. Cuerpo 65ch orientativo. Fuentes candidatas de IC-UX-002, con fallback Georgia/system-ui; verificar licencia y WOFF2 local, cobertura español y rendimiento. No se incluyen fuentes. Números tabulares para medidas y precios cuando estén soportados. No cortar títulos esenciales con altura fija.

| Rango de viewport propuesto | Columnas | Margen | Uso |
|---|---:|---:|---|
| <640 CSS px | 4 | 16 px | Apilado; filtros desplegables; herramientas contextuales |
| 640–1023 | 8 | 24 px | Dos columnas según contenido |
| ≥1024 | 12 | 32 px | Paneles si dejan lectura cómoda |
| ≥1280 | 12 | 32 px | Contenedor máximo 1360 px |

Escala 4/8/12/16/24/32/48/64/96; radio editorial 0–4, controles 8, tarjetas 8–12. Control táctil objetivo 44×44 CSS px; mínimo WCAG 2.2 AA 24×24 o excepciones de 2.5.8. Evitar separadores redundantes; sombra solo superposición. Motion 120–240 ms para cambios discretos, 0 para reduced motion; no parallax ni autoplay. Gráficos y mapas con equivalente textual y orden de lectura lógico. Los valores son candidatos, no obligación de densidad fija.

## 4. Gramática de composición

| Expresión | Jerarquía | Superficies | Antipatrón |
|---|---|---|---|
| Editorial | Título expresivo, fotografía propia, colecciones curadas, espacio | S01/S03/S10/S11 | Mosaico interminable, héroe que oculta CTA |
| Instrumental | Búsqueda, facetas, título funcional, metadatos, acceso | S02/S04/S05/S12/S13/S15/S17 | Tarjetas idénticas y filtros ocultos |
| Operativa | Siguiente acción, estado, pasos, registro contextual | S06/S07/S08/S09/S14 | Paneles permanentes que saturan móvil |

La composición no es un selector de temas. Sin modo oscuro nuevo hasta validar fondos y estados. Materialidad mediante imágenes, planos y filetes; no simular papel con ruido que reduzca legibilidad. Fotografías reales autorizadas y descritas, sin stock como evidencia. Gina es acompañamiento contextual opcional: no sustituye ayuda, no interrumpe el foco ni introduce autoridad técnica ficticia.

## 5. Inventario y contratos de componentes

Cada fila establece anatomía mínima, variantes/estados, adaptación/accesibilidad y trazabilidad. P0 protege contratos críticos; P1 es piloto prioritario; P2 requiere evolución o ADR si faltan capacidades. Los IDs son estables en documentación, no rutas ni nombres definitivos de clases. Ver CSV para matriz procesable. Todos los componentes son propuestos; un componente real puede cubrir varias filas o requerir composición de primitivas existentes.

| ID | Componente / capa | Anatomía y reglas | Estados | Responsive y accesibilidad | Trazabilidad | Prioridad |
|---|---|---|---|---|---|---|
| B01 | Button / Link · Core | Verbo + objeto; botón para acción, enlace para navegación; primario/secundario/terciario/destructivo | reposo, hover, foco, pressed, ocupado, deshabilitado | 44px objetivo; foco doble; nombre accesible; no botón dentro de enlace | IX01–IX13; V10 | P0 |
| B02 | TextField / SearchField · Core | Etiqueta persistente, entrada, ayuda, error; búsqueda con limpiar y enviar | vacío, lleno, inválido, ocupado, solo lectura | label asociado, error descrito; teclado apropiado; no placeholder como etiqueta | IX01/06/08; V03/V10 | P0 |
| B03 | Select / Checkbox / Radio · Core | Preferir controles nativos; grupo con leyenda y opciones | seleccionado, parcial si aplica, inválido, deshabilitado | fieldset/legend; targets separados; no selección solo color | IX01/12; V03/V14 | P0 |
| B04 | FieldGroup / FormActions · Core | Instrucción, campos, error resumen, acción principal; datos mínimos | pristine, modificado, enviando, error, éxito confirmado | foco a resumen en fallo; conserva campos no sensibles según política | IX06/08/12/13; V14/V18 | P0 |
| B05 | StatusLabel / Notice · Core | Icono opcional + estado exacto + explicación; severidad independiente de temática | info, advertencia, error, confirmado, neutral | texto visible; role=status para actualización no urgente; alert solo urgente | IX03/04/06/07; V06/V09 | P0 |
| B06 | Dialog / Drawer · Core | Título, contenido, cierre, acciones; confirmación solo si necesaria | abierto, cerrado, procesando | dialog nativo o patrón APG; foco inicial, Escape, retorno; fondo inerte modal | IX01/06/12; V10/V14 | P0 |
| B07 | Disclosure / Tabs · Core | Detalles progresivos; pestañas para paneles hermanos, no pasos obligatorios | expandido, contraído, activo | details/summary nativo; tabs con flechas y foco; paneles largos como navegación si URL | IX02/05/10; V04/V10 | P1 |
| B08 | Table / DataList · Core | Encabezados, unidades, filas, orden y fuente; no rejilla ARIA sin necesidad | vacío, ordenado, paginado, error | caption, th scope; scroll localizado con nombre; alternativa compacta sin perder datos | IX01/13; V03/V17 | P1 |
| B09 | Progress / StepList · Core | Nombre, unidad, numerador y denominador si conocidos | determinado, indeterminado, sin datos | progress nativo si procede; texto equivalente; pasos como lista ordenada | IX04/05/06; V13 | P1 |
| B10 | Media / DocumentPreview · Core | Imagen o vista técnica, pie, autoría cuando aplique, alternativa | carga, ausente, error, listo | alt pertinente; dimensiones reservadas; subtítulos/transcripción; sin autoplay | IX02/11; V04/V11 | P1 |
| B11 | Feedback / Skeleton · Core | Carga localizada, vacío orientado, error y reintento; no simular datos | loading, empty, error, offline, stale, success | aria-busy cuando proceda; mensajes no repetitivos; sin movimiento reducido | IX01–IX13; V07/V11 | P0 |
| P01 | GlobalHeader / Footer · Patterns | Marca institucional, destinos, búsqueda, cuenta, ayuda y enlaces legales canónicos | anónimo, sesión, menú abierto, sesión expirada | skip link, landmarks, nav; menú móvil accesible; conservar foco | AX01/07/09; V01/V02/V08 | P1 |
| P02 | LocalNav / Breadcrumb · Patterns | Ubicación, retorno y navegación entre vistas; URL vigente | actual, anterior, no disponible | aria-current; orden DOM; breadcrumb no único acceso | IX01/05/09; V03/V08 | P1 |
| P03 | FilterBar / ResultList · Patterns | Facetas, filtros activos, conteo fiable, ordenar, paginación | aplicado, cero, error, carga | drawer móvil; aplicar/limpiar; conserva contexto y foco | IX01; V03 | P1 |
| P04 | AccessPanel / TransactionStatus · Patterns | Condiciones, precio/moneda fuente, sesión y derecho separados, CTA elegible | anónimo, elegible, activo, pendiente, vencido, revocado, error | explicar bloqueo; no ocultar error; consultar fuente de verdad | IX03/07/11; V06/V09/V16 | P0 |
| P05 | TrustBlock / SourceReference · Patterns | Autor, fuente, licencia, versión, revisión y madurez declarada por separado | conocido, ausente, desactualizado | texto y enlaces descriptivos; no inventar certificación | IX02/10/11; V04/V12 | P1 |
| P06 | InterportalHandoff · Patterns | Destino, finalidad, condiciones, retorno seguro y estado si integrado | disponible, sesión expirada, retorno inválido, error | enlace real y destino anunciado; no token en URL; no cuenta duplicada | IX07/09; V08/V09 | P0 |
| P07 | ContextHelp / Gina · Patterns | Pregunta contextual, política o canal real; Gina opcional, no obstáculo | respuesta, sin respuesta, canal no disponible | texto alternativo y canal accesible; no burbuja que oculte foco | IX10; V12 | P1 |
| P08 | PrivacyControl / Consent · Patterns | Visibilidad, finalidad, alcance, decisión independiente y consecuencias | privado, autorizado, retirada pendiente, error | sin preselección de publicación; confirmación de fuente | IX06/12; V14 | P0 |
| K01 | IntentTile / EditorialCollection · Knowledge | Propósito, resultado, vínculo a explorador o ruta; imagen opcional | disponible, sin contenido | enlace único, no CTA ficticio; apilado móvil | AX01/02; V01/V02 | P1 |
| K02 | ResourceCard / ResourceRow · Knowledge | Tipo, título, utilidad, estado y acción; variantes curso/guía/formato/plantilla/plano/taller según taxonomía | disponible, próximo, no disponible, desconocido, guardado | título enlace y guardar separado; miniatura opcional, estado textual | IX01/02; V03/V04 | P1 |
| K03 | ResourceDetail · Knowledge | Resultado, alcance, condiciones, requisitos, contenido, aplicación, confianza | recurso abierto, restringido, sin activos, no disponible | lectura semántica; acceso antes de detalles largos; pestañas opcionales | IX02/03/11; V04 | P1 |
| K04 | RelatedResource · Knowledge | Relación justificada + utilidad + estado; complemento/prerrequisito/alternativa explícitos | elegible, sin relación útil, bloqueado | no carrusel obligatorio; omitir si no hay pertinencia | AX04; V05 | P1 |
| K05 | RouteCard / RouteOverview · Knowledge | Objetivo, etapas, elementos, requisitos, costo conocido, disponibilidad | explorable, viable, bloqueada, desconocida | resumen textual; CTA según elegibilidad; no afirmar viabilidad por progreso | IX04; V06 | P0 |
| K06 | RouteMap / Stage / RouteItem · Knowledge | Etapa, tipo de elemento, dependencia, obligatorio/opcional, siguiente acción | pendiente, disponible, bloqueado, completado según fuente | lista ordenada equivalente a mapa; no depender de arrastrar; motivo de bloqueo | IX04/13; V06/V17 | P0 |
| K07 | Milestone / ProgressSummary · Knowledge | Avance aprendizaje, ejecución y verificación como medidas independientes | sin datos, pendiente, entregado, revisado, verificado según regla | numeradores y denominadores etiquetados; no equiparar completado y verificado | IX04/05/06; V13/V14 | P1 |
| K08 | LessonShell / Station / Capsule · Knowledge | Temario, objetivo, contenido, siguiente acción, herramientas contextuales | en curso, completo, restricción, red lenta | modo enfoque; paneles móviles; lectura 65ch; sin perder punto | IX05; V13/V11 | P1 |
| K09 | Activity / Checklist · Knowledge | Instrucción, materiales, seguridad, criterio, registro si permitido | pendiente, marcado, envío, error, completado | checklist nativa; alternativas accesibles; no equiparar check con validación | IX05/06/13; V13/V17 | P1 |
| K10 | ExperimentBrief · Knowledge | Hipótesis, escala, línea base, protocolo, criterio, condiciones y parada | propuesto, en prueba, detenido; solo semántica, mapear estado real | datos estructurados y texto; ayuda y requisitos antes de probar | IX13; V17 | P1/P2 |
| K11 | IterationLog / ResultComparison · Knowledge | Versión/fecha, cambio, observación, medida/unidad, resultado vs criterio, incertidumbre | sin datos, registrado, resultado insuficiente, no concluyente | tabla accesible; gráficos con equivalente; no verde como prueba de eficacia | IX13/06; V17/V18 | P2 |
| K12 | DecisionPoint · Knowledge | Criterio, evidencia, requisitos, decisión: repetir/ajustar/detener/avanzar/solicitar apoyo | pendiente, propuesta, confirmada según permisos, bloqueada | radio o acciones explícitas; explicación; sin avance automático; registro confirmado | IX13; V17 | P1/P2 |
| K13 | ImplementationFollowup · Knowledge | Siguiente actividad, protocolo vigente, indicador, incidencia, hito, enlace a sistema responsable | pendiente, en ejecución, bloqueado, revisión | lista y datos; separar aplicación y verificación; no duplicar operación | IX04/09/13; V13/V17 | P1/P2 |
| K14 | ContextJournal / EvidenceComposer · Knowledge | Contexto de momento, observación/decisión/evidencia, adjunto opcional, visibilidad | local no sincronizado si soportado, enviando, recibido, fallo | etiquetas, progreso textual, privacidad por defecto; confirmar persistencia | IX06/12/13; V14/V18 | P0/P1 |
| K15 | EvidenceReview / PortfolioCase · Knowledge | Evidencia, revisión, resultado, autoría autorizada, estado publicación independiente | privado, recibido, revisión, corrección, autorizado, publicado según fuente | texto equivalente y permisos; nunca mostrar contenido privado en DOM público | IX06/12; V14 | P0/P1 |
| K16 | MentoringOffer / SessionCard · Knowledge | Actor, modalidad, condiciones, disponibilidad, solicitud y fecha confirmada | sin oferta, solicitud recibida, confirmada, cancelada | distinguir solicitud de cita; zona horaria explícita; canal real | IX08/09; V08/V12 | P1 |
| K17 | NextAction / PersonalWorkspace · Knowledge | Acción elegible, motivo, acceso, progreso, recuperación, contexto | sin actividad, activa, bloqueada, vencida | priorizar una acción; no inventar recomendación; móvil primero | IX04/05; V15 | P1/P2 |
| K18 | ResourceDownload · Knowledge | Formato, versión, tamaño si conocido, licencia, derecho y acción | disponible, enlace expirado, fallo, servido | enlace descriptivo; acceso servidor; descarga no equivale a lectura | IX11; V04/V16 | P1 |

## 6. Patrones de dominio: conocimiento aplicado

### 6.1 Tarjetas según objeto, no según plantilla genérica

| Tipo (reconciliar taxonomía) | Elemento protagonista | Metadatos específicos si existen | Acción |
|---|---|---|---|
| Curso | Competencia o resultado | Módulos, modalidad, duración orientativa | Consultar programa / continuar |
| Guía | Problema resuelto | Versión, formato, licencia | Consultar guía |
| Formato/plantilla | Trabajo que facilita | Formato editable, versión, licencia | Consultar / descargar si autorizado |
| Plano | Representación técnica | Escala, alcance, revisión, formato | Consultar plano |
| Taller/encuentro | Actividad y contexto | Modalidad, fecha confirmada, lugar, condiciones | Consultar / reservar según fuente |
| Ruta | Objetivo y resultado | Etapas, dependencias, disponibilidad, costo conocido | Evaluar requisitos / iniciar si viable |

Base común K02; las variantes muestran información relevante, no cajas uniformes rellenas de atributos vacíos. Las rutas son composiciones por objetivos, no un nuevo tipo de curso. No renombrar taxonomía sin reconciliación. Una tarjeta no es un botón gigante con controles anidados: título como enlace, guardar como botón separado.

### 6.2 Ciclo de experiencia y decisión

```mermaid
flowchart LR
  E[Explorar] --> C[Comprender] --> P[Preparar]
  P --> X[Experimentar a pequeña escala]
  X --> D{Criterio y requisitos}
  D -->|Ajustar o repetir| X
  D -->|Detener| A[Consultar apoyo / cerrar prueba]
  D -->|Cumple y está autorizado| I[Implementar]
  P -->|Práctica directa autorizada| I
  I --> S[Compartir si se autoriza]
  I -->|Mejora necesaria| X
  J[Documentación transversal] -.-> E
  J -.-> C
  J -.-> P
  J -.-> X
  J -.-> I
  J -.-> S
```

No hay paso obligatorio por los seis momentos. El usuario de consulta puede salir con una respuesta. La experimentación no habilita prácticas inseguras, ni reemplaza revisión profesional, requisitos regulatorios o condiciones de bienestar. Detener es una decisión válida; no penalizar al usuario por un resultado negativo. Un resultado insuficiente no habilita escalamiento.

**Anatomía de K10–K13:**

- K10: propósito, hipótesis, ámbito, línea base, insumos, riesgos y condiciones de parada, criterio observable, responsable cuando corresponda. La interfaz comunica cuáles datos están disponibles, no presupone que todos existan en backend.
- K11: una iteración por entrada con fecha, modificación, comparación, unidad, observación e incertidumbre. No usar comparación porcentual cuando no hay línea base válida. No convertir observación en causalidad.
- K12: decisión explícita, criterio y resultado, requisitos de escalamiento, motivo, siguiente acción. Si decisión no persistida, mostrar «propuesta» o estado local, nunca «confirmada». No permitir que una elección visual salte controles reales.
- K13: implementación como ejecución de solución autorizada, protocolo vigente, seguimiento, incidencias y mejora. El indicador de operación no sustituye la verificación de hitos.

**Ejemplo sintético de prueba de germinación:** dos bandejas con condiciones documentadas, criterio predefinido de germinación mínima de 80%; una observación de 7/10 (70%) es insuficiente para ese criterio. La tarjeta presenta «Ajustar o repetir» como opción, no declara eficacia ni prescribe escalamiento. Este ejemplo solo demuestra el patrón de UI.

### 6.3 Documentación contextual K14

| Momento | Registro sugerido | UI |
|---|---|---|
| Explorar | pregunta o referencia | Guardar referencia / nota si soportado |
| Comprender | aprendizaje y duda | Nota contextual |
| Preparar | línea base, diagnóstico, supuestos | Registro estructurado según capacidad |
| Experimentar | hipótesis, observación, iteración, resultado | Bitácora, adjuntos y decisión |
| Implementar | actividad, incidencia, indicador | Registro o enlace a sistema responsable |
| Compartir | caso, reflexión, aprendizaje transferible | Vista previa y consentimiento separado |

La misma capacidad se presenta en contexto; no crear seis copias del registro. Propuesta de modelo de presentación (no esquema ni API): `contextRef`, `kind`, `displayState`, `visibility`, `sourceRef`, `actions`. Estos campos deben mapearse a contratos reales, no persistirse sin aprobación. Evidencia privada por defecto; los cambios de visibilidad requieren autorización y confirmación; el retiro de consentimiento se gestiona conforme a políticas y alcance. No guardar datos sensibles en URL, telemetría ni caché insegura. Sin soporte offline verificado, informar desconexión y reintentar sin afirmar guardado.

### 6.4 Estados independientes y CTAs

| Dimensión | Ejemplo | Componente | Regla |
|---|---|---|---|
| Publicación / madurez | Publicado / madurez declarada | P05 | No acredita acceso o validación de persona |
| Oferta | Disponible / próximo / no disponible / desconocido | K02/K05 | Desconocido no equivale a no disponible |
| Derecho | Activo / pendiente / vencido / revocado | P04 | Backend decide; no inferir de pago o login |
| Transacción | Pendiente / confirmada / cancelada según fuente | P04 | Retorno no confirma derecho; evitar duplicación |
| Aprendizaje | 3 de 14 módulos completados (ejemplo) | K07 | No implica práctica ejecutada |
| Implementación | 2 de 6 elementos (ejemplo) | K07/K13 | No sumar bienes, cursos e hitos como una sola competencia |
| Verificación | 0 de 2 hitos (ejemplo) | K07 | Solo regla y evidencia autorizada |
| Evidencia | recibida / revisada / publicada | K14/K15 | Visibilidad y revisión independientes |
| Acompañamiento | solicitud recibida / cita confirmada | K16 | No confundir solicitud y reserva |
| Conectividad | cargando / sin red / error / dato antiguo | B11 | Mostrar recuperación y última actualización si conocida |

| Contexto | CTA primario | Alternativa |
|---|---|---|
| Recurso disponible, sin derecho confirmado | Consultar condiciones / obtener acceso según contrato | Ayuda |
| Derecho activo | Iniciar / continuar / descargar | Ver condiciones |
| Pago pendiente | Consultar estado | Ayuda, sin repetir cobro |
| Ruta bloqueada | Revisar requisito | Explorar alternativa autorizada |
| Ensayo insuficiente | Ajustar o repetir | Detener / solicitar apoyo |
| Ensayo cumple | Evaluar implementación | Revisar requisitos, sin avance automático |
| Evidencia privada recibida | Consultar registro | Solicitar revisión si disponible |
| Sin red | Reintentar | Consultar información ya accesible, sin prometer sincronización |

## 7. Contrato de documentación de cada componente

Toda ficha implementada deberá documentar: ID estable, propósito y cuándo no usar, anatomía, variantes, entradas de presentación, eventos, fuente de estado, permisos (si aplica), ejemplos de contenido, estados de carga/vacío/error y recuperación, responsive, semántica HTML/ARIA, foco y teclado, tokens, pruebas, superficies, dependencias, versión, propietario y nivel de madurez. No documentar APIs ficticias como existentes.

Ejemplo de contrato de presentación, neutral respecto al framework:

```ts
// Ilustrativo: no es API, esquema ni contrato de autorización existente.
type ActionView = {
  label: string;
  availability: 'available' | 'blocked' | 'unknown';
  reason?: string;
  intent: 'navigate' | 'request';
};
type RouteOverviewView = {
  title: string;
  objective: string;
  viability: 'eligible' | 'blocked' | 'unknown';
  requirements: ReadonlyArray<{ label: string; required: boolean; explanation?: string }>;
  primaryAction: ActionView;
};
```

El adaptador de dominio deberá construir esta vista desde datos autorizados y validar cada acción contra backend. `eligible` es un estado de presentación, nunca un permiso. Reconciliar vocabulario y estados con fuentes reales antes de escribir código. Evitar convertir variantes en decenas de booleanos contradictorios; documentar combinaciones válidas e inválidas. No renderizar contenido sensible para después ocultarlo.

## 8. Plantillas y cobertura S01–S17

| Superficie | Expresión | Composición principal | Caso crítico |
|---|---|---|---|
| S01 Inicio | Editorial | P01 K01 K05 K02 P05 | Ruta no viable, recursos utilizables primero |
| S02 Explorador | Instrumental | P02 P03 K02 K04 B11 | Filtros, vacío, error y retorno |
| S03 Rutas | Editorial/instrumental | K01 K05 P03 | Objetivo frente a curso |
| S04 Ficha | Instrumental | K03 P04 P05 K04 K18 | Derechos y relaciones pertinentes |
| S05 Ficha ruta | Instrumental/operativa | K05 K06 P04 | Dependencia obligatoria bloqueada |
| S06 Aula | Operativa | K08 K09 K07 K14 P07 | Retomar, práctica, sin red |
| S07 Mapa personal | Operativa | K06 K07 K10–K14 K17 | Probar, decidir o implementar |
| S08 Bitácora/evidencia | Operativa | K14 K15 P08 B04 | Fallo de envío, privacidad |
| S09 Acompañamiento | Operativa | K16 P06 P07 | Solicitud no confirmada |
| S10 Comunidad | Editorial/instrumental | K16 K01 B11 | Vacío honesto, encuentro real |
| S11 Portafolio | Editorial | K15 P05 | Solo publicación autorizada |
| S12 Acceso/cuenta | Instrumental | B02 B04 P04 P06 | Sesión expirada y retorno seguro |
| S13 Transacción/retorno | Instrumental | P04 P06 B05 | Pago pendiente, acceso no confirmado |
| S14 Mi espacio | Operativa | K17 K07 K14 K16 | Siguiente acción elegible |
| S15 Ayuda | Instrumental | P07 P05 B02 B11 | Política canónica y retorno |
| S16 Estados | Transversal | B05 B11 P04 | Denegado, sin red, error y recuperación |
| S17 Biblioteca personal | Instrumental | K02 P03 K18 | Derecho vencido o recurso retirado |

No se exige construir 17 plantillas nuevas. Componer con el inventario real. IC-UX-005 debe prototipar primero los flujos de mayor impacto, no declarar ya aprobadas pantallas nuevas.

## 9. Accesibilidad, calidad y rendimiento

| Prueba | Criterio de aceptación piloto |
|---|---|
| Contraste | WCAG 2.2 AA aplicable; evaluar tokens y todos los estados renderizados, incluidos foco, iconos y fondos compuestos |
| Teclado | Todas las acciones esenciales; orden lógico, skip link, Escape y retorno de foco en modal; foco no oculto por sticky o Gina |
| Lector de pantalla | Nombres, roles, estados, encabezados, mensajes de error, orden; probar NVDA/VoiceOver o equivalente documentado |
| Reflow | 320 CSS px y zoom 400% cuando aplique; 200% texto; sin scroll horizontal general salvo contenido bidimensional legítimo |
| Táctil | Objetivo 44px; criterio mínimo y excepciones WCAG 2.2; sin acciones exclusivamente por hover o gesto complejo |
| Movimiento | prefers-reduced-motion, sin dependencia de transiciones, sin destellos; vídeo no automático |
| Diagramas/datos | Descripción, unidades, equivalentes textuales, navegación sin arrastrar |
| Formularios | Error asociado, corrección sugerida, no pedir dos veces datos que sistema pueda recuperar con seguridad |
| Red | Caché fría/caliente, perfil móvil lento, corte durante envío y retorno; nunca declarar sincronización inexistente |
| Desempeño | Medir línea base y después en staging móvil; meta inicial p75 LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 como objetivos, no resultados; no degradar flujo crítico |
| Seguridad | Regresión de ACL, matrícula, pagos, permisos, consentimiento y retorno; datos sintéticos y sandbox |

Referencias [R2–R4]. Automatización ayuda pero no reemplaza pruebas manuales y con usuarios. No introducir imágenes pesadas, múltiples fuentes remotas ni un framework adicional sin justificar impacto. Definir presupuesto por ruta con línea base real; imágenes responsivas con dimensiones, diferir medios no críticos. Los objetivos de rendimiento requieren medición representativa, no una sola corrida de laboratorio.

## 10. Trazabilidad y escenarios de IC-UX-005

| Escenario previo | Componentes principales | Fixture propuesto |
|---|---|---|
| V01/V02 | P01 K01 K05 | Nuevo visitante, primer clic ruta |
| V03 | P03 K02 B11 | Resultado, cero, fallo, volver con filtros |
| V04 | K03 P04 P05 K18 | Guía, curso, plano con condiciones |
| V05 | K04 | BioCorral sin complementos impertinentes |
| V06 | K05 K06 P04 | Meliponario con requisito obligatorio no disponible; caso viable separado |
| V07 | B11 K15 K16 | Comunidad y portafolio sin contenido |
| V08/V09 | P04 P06 | Retorno inválido, pago pendiente y derecho activo separados |
| V10/V11 | Todas, B01–B11 | Teclado, 320/390/768/1280 px, red lenta/desconexión |
| V12 | P07 P05 | Política vigente y retorno |
| V13 | K07 K08 K09 K13 | Lección completa, hito aún no verificado |
| V14 | K14 K15 P08 | Privado, corrección, fallo de publicación |
| V15 | K17 | Sin actividad, próxima acción, derecho vencido |
| V16 | P04 P06 P08 y adaptadores | Regresión backend sin cambios silenciosos |
| V17 | K10–K13 | Criterio insuficiente, repetir, detener, avanzar autorizado; práctica directa |
| V18 | K14 K15 | Nota contextual, evidencia, visibilidad y decisión distintas |

## 11. Gobernanza y adopción

Roles propuestos: responsable de producto valida intención y alcance; responsable de diseño custodia tokens y anatomía; responsable técnico verifica adaptación y regresiones; responsable de dominio valida significado pedagógico/operativo; QA y accesibilidad verifican escenarios; responsable editorial y privacidad revisa comunicación y consentimiento. Una persona puede asumir varios roles; asignación pendiente. Flujo: solicitud con caso → verificar reutilización → especificar contrato y riesgo → prototipo → revisión de diseño/dominio/técnica → implementación aislada → pruebas y evidencia → publicación versionada. Cambios incompatibles pasan por ADR y migración. Versionado semántico tras estabilización; en 0.x explicitar incompatibilidades, no asumir estabilidad. Marcar experimental, candidato, estable, obsoleto; una variante pasa a estable solo con evidencias. Inventario con fecha, commit, propietario, estado, pruebas y consumidores. No modificar otros productos por efecto colateral.

## 12. Paquete de entrega y estrategia técnica

| Archivo | Uso |
|---|---|
| `IC-UX-004-Iwage-Design-System-v0.1.0.md` | Fuente documental |
| `IC-UX-004-IDS-Tokens-v0.1.0.tokens.json` | Tokens candidatos, estructura DTCG |
| `IC-UX-004-IDS-Tokens-v0.1.0.css` | Variables generadas de referencia, sin dependencia de librería |
| `IC-UX-004-Inventario-Componentes-v0.1.0.csv` | Backlog e inventario de componentes trazable |
| `IC-UX-004-Catalogo-Visual-v0.1.0.html` | Muestras autónomas, datos sintéticos, no componentes de producción |

El HTML contiene CSS incorporado y no realiza llamadas externas. No es una librería funcional ni una prueba de conformidad. El CSS generado es material de referencia: reconciliar nombres, temas y build actuales. Organizar documentación en la carpeta vigente del frente UX según repositorio; decidir ubicación de tokens y componentes tras inventario, no crear un monorepo nuevo por defecto. Si ya hay biblioteca de componentes o Storybook equivalente, evaluar extensión. Las pruebas visuales se pueden realizar con herramientas existentes, fixtures y capturas comparables. No imponer tecnología.

## 13. Gate de salida y primera instrucción para el agente

| Gate | Evidencia requerida | Estado inicial |
|---|---|---|
| G1 | Coherencia documental con IC-UX-001/002/003 v0.2.0 y aceptación del promotor | Especificado; pendiente aprobación |
| G2 | Inventario de tokens/componentes reales, comparación y estrategia de adopción | No verificado |
| G3 | Pares de contraste, estados, semántica, responsive y pruebas reales | Cálculos preliminares; pruebas pendientes |
| G4 | Cobertura S, IX, AX y V, en especial V17/V18 | Matriz propuesta |
| G5 | Derechos, recomendaciones y dependencias resueltos en sus flujos | Riesgos heredados abiertos |
| G6 | Artefactos de prototipo con fixtures, no datos reales | Anexo de muestra; pendiente IC-UX-005 |
| G7 | Aprobación y versionado, plan de adopción reversible | Pendiente |

**Primera instrucción propuesta, solo lectura:**

> Reconciliar IC-UX-004 con el commit actual del repositorio y los documentos IC-UX-001/002/003 v0.2.0. Inventariar sistema de estilos, tokens, componentes, variantes, dependencias, tipografías, accesibilidad, contratos y consumidores. Mapear B01–B11, P01–P08 y K01–K18 a archivos/componentes reales, con evidencia y estado: reutilizar, adaptar, componer, crear, no aplica o bloqueado por dominio. Identificar fuente autorizada de cada estado y mapear S01–17, IX01–13, AX01–13 y V01–18; revisar específicamente los patrones de experimentación, implementación y documentación contextual sin crear entidades nuevas por defecto. Comparar los tokens candidatos con la identidad institucional y el build actual, verificar alias y contraste, levantar capturas autorizadas de staging a 320/390/768/1280 px con datos sintéticos. Reportar diferencias, impacto, riesgos y decisiones, especialmente dependencia de meliponario, recomendación BioCorral, derechos, privacidad y retorno interportal. Proponer secuencia de prototipos IC-UX-005 y criterios de aceptación. No cambiar código, datos, permisos, ADR, dependencias, despliegues ni otros portales. No cerrar gates sin evidencia.

## 14. Referencias y control de cambios

- IC-UX-001 v0.1.0: auditoría y benchmark.
- IC-UX-002 v0.1.0: identidad y dirección artística.
- IC-UX-003 v0.2.0: arquitectura de experiencia revisada (Experimentar / Implementar; documentación transversal).
- ADR-010, ADR-011, KH-13: referencias heredadas pendientes de contraste con repositorio.
- [R1] Design Tokens Community Group, Format Module 2025.10: https://www.designtokens.org/tr/2025.10/format/ (informe de grupo comunitario, no recomendación W3C).
- [R2] W3C, WCAG 2.2: https://www.w3.org/TR/WCAG22/.
- [R3] WAI, ARIA Authoring Practices Guide: https://www.w3.org/WAI/ARIA/apg/ (orientación de patrones, no sustituto de HTML semántico).
- [R4] Web Vitals: https://web.dev/articles/vitals (objetivos de rendimiento propuestos, no medición de Iwagé).

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1.0 | 2026-12-07 | Primera propuesta: fundamentos, 37 familias de componentes, tokens, estados, patrones de dominio, cobertura, gobernanza y gate hacia IC-UX-005 |
