---
id: IC-UX-005
titulo: Prototipos de interfaces — Iwagé Conocimiento
version: 0.1.0
fecha: 2026-12-07
estado: Propuesto — prototipo navegable validado parcialmente; pendiente de aprobación
precedentes: [IC-UX-001-v0.1.0, IC-UX-002-v0.1.0, IC-UX-003-v0.2.0, IC-UX-004-v0.1.0]
---

# IC-UX-005 — Prototipos de interfaces

## 0. Resumen ejecutivo

Este entregable traduce Knowledge Studio en una propuesta visual y de interacción coherente con IDS. Integra 17 superficies lógicas en un HTML autónomo navegable. No es una implementación del portal ni un reemplazo del frontend existente. Su objetivo es permitir la revisión temprana de jerarquía, composición, navegación, comportamiento y semántica de estados antes de comprometer cambios técnicos.

**Decisión:** el prototipo usa el CSS de tokens de IC-UX-004 embebido, ilustraciones SVG originales y datos explícitamente ficticios. Fraunces y Manrope se declaran mediante las familias candidatas con fuentes de sustitución locales; no se descargan fuentes. No se incluyen imágenes reales de Iwagé, backend, pagos, credenciales, persistencia entre recargas, publicación, integraciones ni autorización efectiva de campo. La propuesta es de alta fidelidad conceptual de interfaz, no diseño de marca definitivo.

## 1. Paquete y uso

| Archivo | Función |
|---|---|
| `IC-UX-005-Prototipo-Navegable-v0.1.0.html` | Prototipo autónomo, CSS/JS/SVG embebidos; abrir en navegador moderno |
| `IC-UX-005-Preview-Inicio-v0.1.0.png` | Captura del prototipo a 1280 × 900 CSS px |
| `IC-UX-005-Preview-Movil-v0.1.0.png` | Captura del prototipo a 390 × 844 CSS px |
| `IC-UX-005-Prototipos-Interfaces-v0.1.0.md` | Especificación, trazabilidad y plan de validación |

Navegar mediante cabecera, enlaces internos o **Mapa de pantallas**. El control Reiniciar demostración devuelve los datos ficticios a su estado inicial. La recarga también elimina el estado. No ingresar información personal. No se requiere red. La función de exploración puede utilizarse sin completar una ruta. Si la política del navegador impide abrir HTML local, solicitar un entorno de revisión autorizado; no desplegar públicamente por defecto.

## 2. Principios de materialización

- Editorial para inspirar: jerarquía tipográfica, espacio, composición asimétrica, ilustración documental esquemática y curaduría por propósito.
- Instrumental para orientar: inventario único, filtros explícitos, vista compacta, condiciones y divulgación progresiva.
- Operativa para ejecutar: contexto persistente durante la sesión simulada, tarea dominante, herramientas, decisiones y seguimiento.
- Identidad compartida: bosque, papel, carbón, salvia y arcilla; roles semánticos separados de los colores de marca; estados siempre etiquetados.
- Una acción principal por contexto cuando exista una acción viable; bloqueo honesto cuando no existe.
- Documentar no es una etapa final ni una obligación para todas las consultas. Es una capacidad contextual transversal.

```mermaid
flowchart LR
 A[Explorar] --> B[Comprender] --> C[Preparar]
 C --> D[Experimentar] --> E[Implementar] --> F[Compartir]
 D -->|Ajustar y repetir| D
 C -. práctica directa autorizada .-> E
 G[Documentación contextual] --- A
 G --- B
 G --- C
 G --- D
 G --- E
 G --- F
```

El flujo es flexible; los permisos, requisitos y criterios técnicos reales determinan cuándo procede cada acción. El prototipo no crea nuevos contratos de negocio.

## 3. Arquitectura de navegación y superficies

Los identificadores S01–S17 conservan la arquitectura IC-UX-003 v0.2.0. Las rutas hash son locales al HTML y no prescriben URLs de producción.

| ID | Hash | Expresión | Composición y acción principal | IDS principal |
|---|---|---|---|---|
| S01 | #inicio | Editorial | Hero, búsqueda, momentos, proyectos, biblioteca y comunidad | P01 K01 K02 K05 |
| S02 | #explorar | Instrumental | Explorador y biblioteca, filtros por tipo/disponibilidad, búsqueda | P03 K02 B11 |
| S03 | #rutas | Editorial/instrumental | Colección por resultado; evaluación de viabilidad | K05 P04 |
| S04 | #recurso | Instrumental | Ficha con tipo, alcance, acceso, procedencia y relación explicada | K03 K04 P04 P05 |
| S05 | #ruta | Instrumental/operativa | Requisitos, etapas, elementos, costos no confirmados y bloqueo | K05 K06 P04 |
| S06 | #aula | Operativa | Temario, cápsula, actividad, checklist, modo enfoque y herramientas | K08 K09 K07 |
| S07 | #proyecto | Operativa | Momentos, experimentación, iteraciones, decisión e implementación | K06 K07 K10 K11 K12 K13 |
| S08 | #bitacora | Operativa | Registro contextual privado, revisión ficticia y recuperación | K14 K15 P08 |
| S09 | #acompanamiento | Operativa | Solicitud de orientación ficticia, sin cita ni disponibilidad prometida | K16 P06 |
| S10 | #comunidad | Editorial/instrumental | Encuentros, comunidad y continuidad; fechas no confirmadas | K16 B11 |
| S11 | #portafolio | Editorial | Casos autorizados; estado vacío honesto | K15 P08 B11 |
| S12 | #cuenta | Instrumental | Cuenta simulada, sin formulario de credenciales | P04 P06 |
| S13 | #acceso | Instrumental | Selector de estados de acceso, pago separado de derecho | P04 B05 |
| S14 | #espacio | Operativa | Siguiente acción, proyectos, biblioteca y bitácora | K17 K07 |
| S15 | #ayuda | Instrumental | Preguntas frecuentes, orientación y recuperación | P07 P05 |
| S16 | #estados | Transversal | Vacío, carga, desconexión, error y confirmación de muestra | B05 B11 |
| S17 | #biblioteca | Instrumental | Recuperar guardados durante la sesión | K02 K17 |

```mermaid
flowchart TD
 H[S01 Inicio] --> X[S02 Explorador / biblioteca]
 H --> R[S03 Rutas] --> RF[S05 Ficha de ruta]
 X --> F[S04 Ficha de recurso] --> A[S06 Aula]
 F --> C[S12 Cuenta] --> P[S13 Acceso]
 P --> A
 RF -->|Solo proyecto ficticio separado| PR[S07 Proyecto]
 A --> PR
 H --> M[S14 Mi espacio] --> PR
 M --> BL[S17 Biblioteca personal]
 PR --> D[S08 Bitácora]
 PR --> T[S09 Acompañamiento]
 H --> CO[S10 Comunidad] --> PO[S11 Portafolio]
 T --> CO
 H --> AY[S15 Ayuda] --> ST[S16 Estados]
```

La navegación personal se concentra en Mi espacio y los accesos contextuales. Los roles de sesión se simulan y no ocultan efectivamente contenido protegido: todas las pantallas deben permanecer disponibles para revisión del prototipo.

## 4. Especificaciones de composición

### 4.1 Portada editorial S01

Cabecera ligera y reconocible, hero asimétrico con título editorial y búsqueda etiquetada, ilustración de territorio y anotación de cuaderno de campo. Secciones de momentos, proyectos, biblioteca y comunidad. La portada debe comunicar que el portal permite consultar y construir soluciones, no solamente adquirir cursos. Se proponen ilustraciones como marcadores temporales para fotografías de procesos, resultados y territorio validadas por IC-UX-002.

### 4.2 Exploración S02–S04

El cambio entre explorador y biblioteca no duplica inventario ni elimina filtros durante la sesión. Los recursos distinguen curso, guía, formato, plantilla y taller. Las rutas tienen su propia colección. Las fichas priorizan propósito, estado, condiciones y CTA; información secundaria se abre mediante `details`. La muestra no implementa descarga real, licencia verificable, búsqueda semántica o paginación. La relevancia de recomendaciones es un caso conceptual, no un motor implementado.

### 4.3 Ruta y proyecto S05/S07

La ficha pública del meliponario demuestra el caso de dependencia obligatoria indisponible, derivado de los hallazgos de IC-UX-001. Los estados se usan como fixture histórico, no como comprobación de disponibilidad actual. La CTA real de inicio se deshabilita. El proyecto simulado es explícitamente independiente y utiliza un ensayo de germinación ficticio como objeto de experimentación, no una técnica meliponícola validada.

La ficha permite distinguir recurso requerido, bien, servicio recomendado e hito. Los costos completos no se inventan. Un caso de ruta viable con dependencias autorizadas sigue pendiente de representar con fixtures reconciliados.

### 4.4 Aula S06

Tres zonas: temario, lectura y herramientas. En móvil se apilan; el modo enfoque oculta zonas laterales. Solo se desarrolla una estación ilustrativa con checklist. Completarla modifica exclusivamente el indicador de aprendizaje de muestra. No se acredita hito. En producción, evaluar la posibilidad de paneles desplegables móviles y la conservación de posición de lectura.

### 4.5 Mi espacio y bitácora S08/S14/S17

Siguiente acción contextual, progreso separado, acceso a guardados y a documentación. Registro textual privado por defecto con tipo y momento; no se guardan datos entre recargas ni se simula transmisión de archivos. Se muestra un estado de revisión ficticio que no equivale a publicación. Los casos publicados no se inventan.

### 4.6 Acompañamiento, confianza y continuidad S09–S13/S15–S16

Solicitar apoyo cambia un estado local y no reserva cita. La cuenta y el acceso se simulan con acciones y estados explícitos, sin autenticación ni pasarela. El retorno real de Reservas, la integración con BioCorral y Conecta, la seguridad de URLs y las políticas canónicas son asuntos de reconciliación, no funciones realizadas. Los escenarios transversales explican el estado y permiten una acción de recuperación de muestra.

## 5. Interacciones de experimentación e implementación

```mermaid
flowchart TD
 A[Hipótesis y criterio] --> B[Prueba acotada]
 B --> C[Registrar resultado]
 C --> D{Criterio cuantitativo alcanzado?}
 D -->|No| E[Ajustar / repetir / detener / apoyo]
 E -->|Nueva prueba| B
 D -->|Sí| F[Evaluar implementación]
 F --> G[Revisar condiciones reales]
 G --> H[Ejecutar solo con requisitos confirmados]
 H --> I[Verificar resultados]
 J[Bitácora contextual] --- C
 J --- E
 J --- F
 J --- I
```

En el HTML, 7 de 10 semillas frente a criterio 80% representa insuficiencia inicial. Al registrar 9 de 10 y una observación ficticia, se habilita la opción Evaluar implementación. Una nueva iteración invalida la decisión anterior y reinicia el indicador de revisión. La revisión local de requisitos puede marcarse, pero ejecución real e hito verificado siguen bloqueados. El criterio numérico es ilustrativo, no recomendación agronómica.

| Estado | Acción | Restricción |
|---|---|---|
| Criterio insuficiente | Repetir, ajustar, detener, solicitar apoyo | No habilitar decisión de implementación |
| Criterio alcanzado | Evaluar implementación | No confundir umbral con autorización |
| Evaluación local | Marcar revisión de muestra | No afirmar ejecución ni verificación |
| Nueva iteración | Registrar resultado y nota | Reiniciar decisión/avance de revisión anterior |
| Cualquier momento | Documentar | Privacidad por defecto; opcional; no publicación automática |

## 6. Recorridos de revisión del prototipo

| ID | Instrucciones | Resultado observable |
|---|---|---|
| T01 | Inicio → Rutas → Meliponario | Requisitos visibles; inicio bloqueado |
| T02 | Inicio → buscar BioCorral → ficha → guardar → biblioteca personal | Resultado pertinente y guardado local |
| T03 | Explorar → búsqueda inexistente → limpiar filtros | Estado vacío distinto de error; recuperación |
| T04 | Proyecto → ensayo 7/10 → iteración 9/10 → evaluar implementación → marcar revisión | Decisión condicionada; no ejecución de campo ni hito validado |
| T05 | Proyecto → añadir a bitácora → consultar registro → simular revisión | Registro contextual y privado; no publicación |
| T06 | Acceso → pago aprobado/derecho pendiente → derecho vigente | CTA bloqueada primero; aula de muestra disponible después |
| T07 | Aula → completar checklist → estación → Mi espacio | Avance de aprendizaje independiente de ejecución y verificación |
| T08 | Acompañamiento → solicitud ficticia | Solicitud no equivale a cita |
| T09 | Estados → desconexión/error/carga → reintento | No afirma sincronización real |
| T10 | Mapa de pantallas → cada S01–S17; probar menú móvil | Cobertura y navegación básica |

## 7. Cobertura de aceptación heredada

El estado «probado» se limita a comportamiento local automatizado; no significa aprobación de los V de IC-UX-003.

| V | Evidencia en prototipo | Pendiente de producción/validación |
|---|---|---|
| V01–02 | Inicio, entradas a proyectos, cabecera y rutas | Comprensión con usuarios; probar primer clic móvil moderado |
| V03 | Búsqueda, filtros, vacío y limpiar probados; estado de sesión | URL recuperable, relevancia y catálogo real |
| V04 | Fichas y divulgación | Licencia, versión, descarga y variantes reales |
| V05 | Relación ilustrativa justificada | Evaluación de recomendaciones reales BioCorral |
| V06 | Bloqueo probado | Caso viable, dependencias y alternativas autorizadas |
| V07 | Portafolio vacío, clínica sin oferta confirmada | Datos reales y rutas de ayuda |
| V08–09 | Cuenta y estados de pago/derecho simulados; separación probada | SSO, sandbox, retornos, expiración, seguridad e idempotencia |
| V10 | HTML semántico, etiquetas, controles nativos y cuatro tamaños | Auditoría manual de teclado, lector, zoom y WCAG completa |
| V11 | Estados simulados de desconexión/carga | Pruebas reales con red degradada, persistencia y sincronización |
| V12 | Ayuda y enlaces de retorno conceptuales | Política vigente, contactos y restauración contextual real |
| V13 | Checklist y avance de aula probados | Progreso persistente y permisos reales |
| V14 | Registro privado y revisión ficticia probados | Archivos, revisión, visibilidad, consentimiento/revocación |
| V15 | Siguiente acción calculada en memoria | Derechos vencidos, estados vacíos, cuenta real |
| V16 | Ningún contrato de producción modificado | Ejecutar suites de regresión existentes |
| V17 | Ensayo insuficiente, nueva iteración, decisión y revisión probados | Validación de dominio, práctica directa autorizada, casos límite |
| V18 | Registro contextual por momento y tipo | Integración de bitácoras, persistencia, permisos y exportación |

IX01–IX13 se representan parcial o conceptualmente según esta matriz. IX11 (descarga real) e IX12 (consentimiento/revocación efectivo) no se implementan en el HTML. No introducir capacidades nuevas sin ADR o decisión autorizada.

## 8. Validación técnica de la entrega

Pruebas realizadas con Chromium headless/Playwright sobre el contenido HTML cargado directamente en una página de prueba, porque el navegador administrado bloqueó la navegación `file://`. Esta limitación impide afirmar que se verificó la apertura directa del archivo en ese entorno. El HTML no depende de red ni de archivos secundarios.

- 17 superficies recorridas a 320, 390, 768 y 1280 CSS px: 68 comprobaciones de renderizado y ausencia de desbordamiento horizontal del documento.
- Seis grupos de interacción probados: bloqueo de ruta; ensayo/iteración/decisión/revisión; bitácora y revisión privada; búsqueda/vacío/recuperación/guardado; separación pago/derecho; aula y progreso.
- Sin excepciones JavaScript registradas durante los recorridos anteriores.
- Capturas de inicio generadas por Chromium a 1280 × 900 y 390 × 844.

No se realizó auditoría WCAG completa, prueba con lectores de pantalla, evaluación moderada, rendimiento en producción, verificación de SSO/pagos/ACL, pruebas de otros navegadores ni comprobación actual del inventario. Los controles de prototipo no constituyen validación de reglas de negocio. El diseño de portada con SVG es una aproximación de dirección visual; fotografía y fuentes finales requieren activos reales y revisión institucional.

## 9. Revisión visual y criterios de decisión

Propuesta de revisión con promotor, diseñador, responsable técnico, responsable pedagógico y muestra de usuarios:

| Criterio | Pregunta de validación | Evidencia deseada |
|---|---|---|
| Identidad | ¿Se distingue de un marketplace genérico? | Comparación portada actual/propuesta con tareas iguales |
| Jerarquía | ¿Se entiende qué se puede hacer y cuál es el siguiente paso? | Primer clic y verbalización sin ayuda |
| Utilidad | ¿Se encuentra un recurso puntual sin iniciar ruta? | Éxito de búsqueda y tiempo, no solo clics |
| Viabilidad | ¿Se reconocen bloqueos antes de comprometer recursos? | Usuario explica requisitos y costos no conocidos |
| Experimentación | ¿Distingue prueba, evaluación, implementación y verificación? | Recorrido T04 con comprensión correcta |
| Documentación | ¿Se registra sin interrumpir innecesariamente el trabajo? | T05 y recuperación contextual |
| Confianza | ¿Se distingue acceso, pago, revisión y publicación? | T05/T06 y explicación de estados |
| Campo y movilidad | ¿Es manejable con pantalla pequeña y conectividad limitada? | Pruebas en dispositivo real y red degradada |

Evaluar de forma cualitativa y cuantitativa. Establecer línea base antes de fijar metas de conversión; no inventar resultados ni usuarios. Priorizar problemas que bloqueen acciones o generen promesas falsas.

## 10. Decisiones y cuestiones abiertas

| ID | Propuesta | Estado |
|---|---|---|
| PX01 | Mantener Knowledge Studio como dirección creativa, no marca adicional | Revisar con identidad institucional |
| PX02 | HTML autónomo como soporte de revisión, no framework objetivo | Adoptado para este entregable |
| PX03 | Ilustraciones de campo y planos como marcadores visuales | Sustituir/validar con activos propios |
| PX04 | Rutas hash y estado en memoria | Exclusivos de la demo; no migrar como arquitectura real |
| PX05 | Proyecto experimental ficticio separado del meliponario bloqueado | Adoptado para preservar honestidad |
| PX06 | Documentación transversal privada por defecto | Reconciliar permisos y política vigente |
| PX07 | Priorizar adaptación de componentes existentes antes de construir nuevos | Pendiente de inventario de código |
| PX08 | Tres expresiones de interfaz con tokens comunes | Validar en sesiones con usuarios |

## 11. Gate de salida y reconciliación

No iniciar implementación de producción únicamente por la existencia de un prototipo. Proponer ADR de experiencia y ciclos KH con numeración a verificar, no asumir ADR-012/KH-14 disponibles.

| Gate | Evidencia requerida | Situación |
|---|---|---|
| G01 | Coherencia con IC-UX-001–004 y modelo v0.2.0 | Propuesta y trazabilidad documental |
| G02 | Aprobación de dirección visual y activos | Pendiente |
| G03 | Inventario real de rutas, componentes, datos y contratos | Pendiente |
| G04 | Decisiones de reutilizar/adaptar/crear y análisis de impacto | Pendiente |
| G05 | Pruebas de usuario, accesibilidad y movilidad | Parcial: pruebas locales de renderizado/función |
| G06 | Plan de implementación, regresión y rollback | Pendiente |
| G07 | Aprobación de alcance, prioridades y ADR correspondiente | Pendiente |

### Primera instrucción para el agente (solo lectura)

> Lee IC-UX-001 a IC-UX-005, usando IC-UX-003 v0.2.0 como versión vigente de la propuesta. Identifica las ADR, KH, rutas, componentes y contratos actuales de Iwagé Conocimiento. Abre el prototipo en un entorno local autorizado, recorre S01–S17 y registra capturas reales del portal y del prototipo en escritorio/móvil. Construye una matriz pantalla × componente IDS × contrato IX × escenario V con estado existente, adaptar, nuevo, diferir o conflicto. Verifica identidad, disponibilidad, permisos, pagos, matrículas, rutas, evidencias, integración de Reservas, Conecta y BioCorral, así como la implementación editorial de KH-13. Distingue cambios visuales sin impacto funcional de capacidades que requieren decisión arquitectónica. Reporta riesgos, pruebas existentes, discrepancias y plan de reconciliación. No modifiques código, datos, configuración, infraestructura ni contratos; no declares gates aprobados sin evidencia. Propón numeración de ADR/KH únicamente tras inventariar el repositorio.

## 12. Secuencia de implementación propuesta (no autorizada)

1. Reconciliar identidad, arquitectura de información y componentes; resolver bloqueos P0 y contratos.
2. Adaptar fundamentos IDS y elementos compartidos de navegación, estados y accesibilidad; comprobar regresión.
3. Implementar portada, exploración y fichas, priorizando disponibilidad y relevancia de relaciones.
4. Refinar ruta, aula y continuidad de acceso sin cambiar reglas aprobadas.
5. Evaluar experimentación, documentación y espacio personal en un incremento independiente si exigen nuevas capacidades; no imponerlos al lanzamiento.
6. Validar con usuarios, dispositivos y datos reales; usar staging y gate de salida antes de producción.

## 13. Fuentes y control de cambios

Insumos locales consultados: IC-UX-001 v0.1.0, IC-UX-002 v0.1.0, IC-UX-003 v0.2.0, IC-UX-004 v0.1.0 (documento, matriz de componentes y CSS de tokens). No se realizó una nueva auditoría del sitio o repositorio. Los objetivos WCAG y tokens se heredan de IC-UX-004; su cumplimiento no está certificado.

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1.0 | 2026-12-07 | Prototipo autónomo, 17 superficies, fixtures locales, pruebas de renderizado y seis grupos de interacción, matriz de cobertura, gate y documentación |
