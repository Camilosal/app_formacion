---
id: KH-REC-UX
kh_number: pendiente_de_inventario
version: 0.1.0
fecha: 2026-12-07
producto: Iwagé Conocimiento
estado: Propuesto — protocolo preparado, ejecución pendiente
adr_rectora: ADR-014@0.1.0
modo: solo_lectura
---

# KH — Reconciliación arquitectónica, funcional, editorial y UX/UI

## 0. Resumen ejecutivo y alcance de esta entrega

Este ciclo I0 de ADR-014 establece el paso entre la formulación de Knowledge Studio y la autorización del Plan Maestro UX/UI. Su producto no es código: es un diagnóstico reproducible de la distancia entre la arquitectura propuesta y la implementación vigente, una decisión sobre alcance y una propuesta incremental de adopción. La identidad institucional sigue siendo Iwagé Conocimiento. Se consideran las expresiones editorial, instrumental y operativa, los seis momentos de experiencia y la documentación transversal.

Esta versión contiene la reconciliación **documental de entrada** de IC-UX-001–005 y ADR-014, una matriz inicial de 135 referencias, un protocolo de auditoría y plantillas REC-01–06. No contiene una auditoría ejecutada del repositorio ni acredita una sola capacidad de producción. Las evidencias históricas de IC-UX-001 y las pruebas del prototipo IC-UX-005 son insumos, no resultados actuales. Se mantienen todos los gates de ADR-014 en su estado anterior. El agente asignará el número KH tras verificar el árbol documental; no se reserva ni modifica numeración previa. `KH-REC-UX` es un alias lógico provisional.

### 0.1 Resultado esperado

- Inventario real de arquitectura, documentación, interfaces, componentes, contratos, modelos y pruebas.
- Diagnóstico de brechas con evidencias, severidad y propietario.
- Decisiones sobre compatibilidad, reutilización, adaptación y nuevos desarrollos, sin aprobarlos automáticamente.
- Propuesta de incrementos I1–I5 y riesgos, suficientemente específica para formular el siguiente Plan Maestro.
- Resolución o elevación expresa de DEC-EXP: determinar si hace falta un subsistema persistido de experimentación; mantenerlo como decisión separada del rediseño.

## 1. Insumos, precedencia y convenciones

| Insumo | Versión | Uso |
|---|---|---|
| IC-UX-001 | 0.1.0 | UX-01–14, evidencia histórica, benchmark, línea base propuesta |
| IC-UX-002 | 0.1.0 | Identidad, paleta, fuentes, activos, tres expresiones |
| IC-UX-003 | **0.2.0** | S01–17, J01–07, AX01–13, IX01–13, V01–18 |
| IC-UX-004 | 0.1.0 | B01–11, P01–08, K01–18, tokens JSON, CSS derivado y catálogo |
| IC-UX-005 | 0.1.0 | Prototipo navegable, fixtures, pruebas preliminares y capturas |
| ADR-014 | 0.1.0 | D014-01–16, restricciones, incrementos, G014-0–6 |
| ADR/KH del repositorio | A identificar | Fuente de precedentes y decisiones aprobadas |

Los hashes de los diez archivos documentales/técnicos principales usados para preparar este kit están en `REC-00-Manifest-Insumos.csv`; comprobar también las referencias a los activos restantes, capturas, tablero y catálogo visual al localizarlos en el repositorio. Si los hashes difieren, registrar el motivo y la versión vigente; no sustituir documentos sin autorización. IC-UX-003 v0.2.0 reemplaza v0.1.0 como insumo de este frente, no como borrado del historial.

Precedencia: normas y decisiones aprobadas y vigentes, contratos de seguridad y dominio, y acuerdos de producto son restricciones; el código desplegado es evidencia del estado actual, no legitimación automática de un conflicto. ADR-014 es propuesta. Las maquetas no prevalecen sobre los contratos. Un conflicto entre una propuesta y una decisión vigente se eleva al decisor, no se resuelve por fecha o por conveniencia del agente.

## 2. Reglas de ejecución y límites

### 2.1 Permitido

- Leer archivos, historial, rutas, esquemas, pruebas, documentación y configuración no sensible; identificar propietarios, referencias y commit.
- Inspeccionar el portal público y entornos autorizados; capturas y pruebas no mutantes. Utilizar fixtures sintéticos y cuentas de prueba proporcionadas, no datos personales reales.
- Consultar métricas existentes con autorización; identificar las herramientas de prueba ya instaladas, ejecutar solo pruebas demostrablemente aisladas y no mutantes dentro de las restricciones de este KH. Si necesitan escribir estado, instalar dependencias, levantar servicios, crear fixtures persistentes o modificar el entorno, formular un protocolo para una autorización posterior.
- Elaborar REC-01–06 y el informe de reconciliación en la carpeta documental acordada, sin modificar originales ni autorizar cambios funcionales. Si el repositorio no permite escribir documentación sin alterar el árbol, producir archivos externos hasta autorización.

### 2.2 Prohibido

No modificar código de producción, CMS, bases de datos, migraciones, datos, ACL, órdenes, matrículas, secretos, tokens, dependencias, configuración, infraestructura, despliegues ni ADR/KH aprobados. No iniciar pagos reales, enviar solicitudes reales, publicar evidencias, crear cuentas ni activar servicios. No ejecutar pruebas en producción que produzcan escrituras. No limpiar el trabajo de terceros, cambiar ramas con modificaciones locales ni ejecutar reset/checkout destructivos. No copiar PII, claves, cookies, URL firmadas o registros sensibles a los artefactos. No afirmar éxito por un prototipo, un nombre de archivo o una respuesta UI aislada.

Si hay bloqueo de acceso, documentar qué falta, responsable y alternativa segura; marcar NV. No solicitar credenciales en el informe. Ante indicios de exposición, detener la prueba, preservar evidencia redactada y reportar por canal autorizado. Una aprobación conceptual no habilita ejecución mutante.

### 2.3 Evidencia y clasificación independiente

| Estado de evidencia | Significado |
|---|---|
| NV | No verificado en la versión/entorno objetivo |
| OBS | Observación reproducible de interfaz o documentación, sin comprobar contrato completo |
| TEC | Implementación/contrato identificado con referencia de código y commit |
| PRU | Caso probado con evidencia de esperado/observado, entorno y fixture |
| INC | Evidencia insuficiente, contradictoria o acceso incompleto |
| NA | No aplica al alcance, justificado y aprobado; no equivale a éxito |

La evidencia no equivale a la clasificación de solución. Una fila puede tener TEC y requerir adaptación, o PRU y revelar un defecto. Registrar resultado de prueba: PASS, FAIL, BLOCKED, NOT_RUN; nunca reemplazarlo por el estado de una captura. Para cada brecha seleccionar una acción primaria y, si es necesario, dividir en subfilas hijas `S05.a`, etc., sin perder ID padre.

| Acción | Criterio |
|---|---|
| Reutilizar | Capacidad existente y compatible; pruebas/contratos suficientes |
| Adaptar | Cambia presentación o comportamiento permitido sin alterar semántica autorizada |
| Componer | Combinar capacidades existentes sin duplicar reglas o entidades |
| Crear | Ausencia comprobada; delimitar componente de presentación vs capacidad de dominio; aprobación separada si cambia dominio |
| Diferir | No imprescindible o bloqueado, con motivo, responsable y condición de retorno |
| No aplica | Excluido justificadamente del alcance, sin esconder obligaciones críticas |
| Conflicto | Incompatibilidad con decisión vigente, contrato, seguridad o dependencia; elevar resolución |

Severidad validada: P0 bloquea el flujo afectado (seguridad, privacidad, pérdidas, cobro/acceso incorrecto, requisito inválido presentado como ejecutable, accesibilidad bloqueante); P1 impacto importante sin riesgo crítico inmediato; P2 mejora evolutiva. La prioridad de propuesta no es severidad demostrada. No promediar P0 en puntajes globales.

## 3. Fases y puertas operativas de reconciliación

```mermaid
flowchart TD
 A[REC-00: fijar versión y autorización] --> B[REC-01: inventario y baseline]
 B --> C[REC-02: cobertura y discrepancias]
 B --> D[REC-03: compatibilidad ADR/KH]
 C --> E[REC-04: riesgos y bloqueos]
 D --> E
 E --> F[DEC-EXP y demás decisiones]
 F --> G[REC-05: opciones de adopción]
 G --> H[REC-06: acta y gate G014-1]
 H --> I{Evidencia suficiente?}
 I -->|No| B
 I -->|Sí| J[Presentar decisiones al promotor]
 J --> K[Plan Maestro posterior: autorización de G014-2]
```

| Paso | Actividad | Salida y condición |
|---|---|---|
| R0 | Fijar insumos, autorización, número KH y snapshot | Hashes, commit, rama, árbol, entorno, restricciones |
| R1 | Revisión documental y técnica | Inventario y compatibilidad, evidencia primaria |
| R2 | Baseline de experiencia y contenido | Capturas, roles, métricas disponibles, fixtures |
| R3 | Mapeo integral de propuesta a implementación | Matriz REC-02 con estado y referencias |
| R4 | Riesgos y decisiones de dominio | REC-04; DEC-EXP y dependencias |
| R5 | Estrategia incremental y reversibilidad | REC-05; costes relativos y restricciones |
| R6 | Consolidación y revisión | REC-06; recomendar PASS/CONDICIONAL/BLOQUEADO para G014-1; aprobación humana |

Si G014-0 todavía no ha sido aprobado, se puede preparar una auditoría no mutante con autorización del responsable, pero no tratar las propuestas de la ADR como decisiones obligatorias. G014-2 queda para decisión de alcance y plan posterior; G014-3–6 no se cierran aquí.

## 4. REC-01 — Inventario arquitectónico y técnico

Registrar el repositorio real (candidato conocido: `https://github.com/Camilosal/app_formacion`), no asumir que refleja el despliegue. Identificar los repositorios e integraciones necesarios sin clonar ni alterar otros proyectos sin autorización. Capturar commit, fecha, rama, estado local y diferencia entre commit inspeccionado y release desplegada. Comandos de referencia, solo en copia autorizada y evitando incluir secretos en salidas:

```sh
 git rev-parse --show-toplevel
 git rev-parse HEAD
 git branch --show-current
 git status --short
 git ls-files
 git log -1 --format='%h %cI %s'
```

Si `git status` muestra cambios, preservar el árbol y declarar limitación; no limpiar ni sobrescribir. No divulgar remotos con credenciales. No asumir framework, estructura monorepo, CMS, librería de UI o sistema de build: confirmar mediante manifiestos y fuentes.

| Inventario | Qué recoger |
|---|---|
| Documental | ADR, KH, versiones, estado, gates, autores, contratos, decisiones posteriores y divergencias |
| Frontend | Framework y versión, layouts, rutas, middleware, componentes, estilos, tokens, assets, navegación, formularios, SEO, idiomas |
| Dominio | Tipos de contenido, rutas/etapas, recursos, actividades, evidencia, acompañamiento, derechos, dependencias, estados y validaciones |
| Integración | Responsabilidades, origen/destino, autenticación, contratos, autorización, retorno, observabilidad, fallos y propietario |
| Pruebas | Suites, fixtures, resultados históricos, cobertura de casos críticos, instrucciones seguras, CI y restricciones |
| Operación | Ambientes, versión, estrategia de release/rollback, configuración no sensible, límites de almacenamiento/rendimiento si disponibles |

Cada fila de `REC-01-Inventario.csv` identifica elemento, ubicación verificable, propietario, contrato y evidencia. No copiar bases completas. Marcar relación de un componente con sus consumidores reales, no solo nombre parecido.

## 5. REC-01 — Línea base de experiencia y contenido

### 5.1 Protocolo visual

- Registrar fecha UTC/local, commit/release verificable, URL sin tokens, viewport, navegador, idioma, perfil/rol sintético, red y estado de caché.
- Capturar 320, 390, 768 y 1280 CSS px para superficies relevantes; incluir cabecera y menú, errores/estados, scroll/zoom y navegación mediante teclado. Priorizar S01, S02, S04, S05, S06, S07, S08, S12–16.
- Capturar estado actual y compararlo con el objetivo del prototipo, sin concluir que el mock es la única solución. Verificar identidad institucional, activos, fotografía, tipografía, contraste, jerarquía, retícula, densidad, foco y navegación móvil.
- Revalidar UX-01–14; los hallazgos observados históricamente en IC-UX-001 no se declaran actuales sin nueva evidencia. En particular BioCorral (pertinencia), meliponario (dependencias) y comunidad/portafolio (vacíos honestos).
- Cubrir anónimo, usuario autenticado con/sin derecho, acceso vencido, autor/facilitador/revisor si están definidos. Acceso privado solo con cuentas de prueba ya autorizadas. Lo no accesible se registra NV/BLOCKED.

### 5.2 Revisión editorial y confianza

| Control | Evidencia esperada |
|---|---|
| Identidad | Nombres, logos, títulos, navegación y dominio legado; reconciliar con manual de marca y otros productos |
| Taxonomía | Curso, guía, formato, plantilla, taller, ruta por objetivo y demás tipos **reales**; identificar términos antiguos, aliases, relaciones y restricciones, sin renombrar datos |
| Publicación y disponibilidad | Estado editorial separado del estado comercial, dependencias de rutas, recursos utilizables frente a próximos |
| Procedencia | Autoría, versión, licencia, vigencia, fuentes, madurez y trazabilidad donde corresponda |
| Recomendación | Reglas de relación y justificación semántica, propósito y disponibilidad; vacío válido |
| Ayuda y políticas | Fuentes canónicas, ADR-011/KH-13, orientación contextual, responsable, condiciones de acceso/privacidad |
| Activos | Derechos, consentimiento, alt, dimensiones, optimización y banco propio de imágenes; Gina según identidad aprobada |
| SEO | URLs existentes, slugs, canonical, indexación, metadatos y enlaces; no alterar sin evaluación |

Tomar muestra intencional por tipo y estado; documentar tamaño y sesgos, sin extrapolar porcentajes al inventario completo. No crear nuevos contenidos para ocultar estados vacíos. Si hay incompatibilidad normativa, elevar al responsable de cumplimiento; este KH no certifica cumplimiento legal.

### 5.3 Calidad no funcional

Objetivo heredado WCAG 2.2 AA aplicable; contrastes 4,5:1 texto normal y 3:1 texto grande/controles aplicables; teclado, foco visible no oculto, etiquetas, mensajes, lector de pantalla, zoom, reflow y movimiento reducido. Táctil objetivo 44×44 CSS px, mínimo 24×24 o excepciones del criterio 2.5.8. Laboratorio no sustituye prueba manual. Registrar herramientas/versiones disponibles. Si no hay prueba manual o lector, declarar NV. Objetivos p75 LCP ≤2,5 s, INP ≤200 ms y CLS ≤0,1: distinguir laboratorio de campo, no inferir p75 real de una ejecución. Medir red lenta, reintentos, pérdida de conexión, caché, bytes y scripts; cualquier envío se prueba únicamente en entorno aislado autorizado. No prometer trabajo offline ni sincronización si no existen contratos. Reutilizar telemetría sin PII ni texto de bitácoras.

## 6. REC-02 — Matriz de reconciliación de 135 referencias

La matriz precargada `REC-02-Cobertura.csv` preserva IDs y criterios provenientes de los insumos, pero no contiene resultados de auditoría. Todos los estados empiezan NV. Se debe completar ubicación real, fuente de verdad, evidencia, clasificación, impacto validado, acción, responsable y decisión. Puede extenderse con subfilas, sin omitir ninguna referencia padre.

| Familia | IDs | Cantidad |
|---|---|---:|
| Superficies | S01–S17 | 17 |
| Componentes base | B01–B11 | 11 |
| Patrones compartidos | P01–P08 | 8 |
| Componentes de conocimiento | K01–K18 | 18 |
| Decisiones de experiencia | AX01–AX13 | 13 |
| Contratos de interacción | IX01–IX13 | 13 |
| Escenarios de aceptación | V01–V18 | 18 |
| Decisiones ADR | D014-01–D014-16 | 16 |
| Hallazgos de auditoría | UX-01–UX-14 | 14 |
| Journeys | J01–J07 | 7 |
| **Total** | Identificadores distintos | **135** |

### 6.1 Mapeos críticos de entrada (no conclusiones de auditoría)

| Caso | Superficies y patrones | Contratos / prueba | Pregunta al agente |
|---|---|---|---|
| Identidad y entrada a propósito | S01–S03; P01, K01/K05 | AX01; V01/02; D014-01/03/04 | ¿Qué navegación y componentes existen? ¿Qué nombre se muestra en cada producto? |
| Descubrimiento | S02/S04; P03, K02–04 | IX01/02/11; V03–05 | ¿La biblioteca puede ser vista alternativa del mismo inventario sin duplicar contenido? |
| Ruta | S05/S07; K05–07 | IX04; V06; D014-08 | ¿Quién valida requisitos y qué acciones autoriza en backend? |
| Aula | S06/S14; K07–09/K17 | IX05; V13/15 | ¿Qué progreso es persistido y cuáles son sus límites? |
| Ensayo e implementación | S07; K10–13 | IX13; V17; D014-10 | ¿Existe capacidad de representar pruebas e iteraciones sin alterar modelos? |
| Documentación | S06–08/S14; K14/15, P08 | IX06/12/13; V14/18 | ¿Qué observaciones, decisiones y evidencias se guardan y con qué visibilidad? |
| Cuenta y pagos | S12/13/16; P04/06, B05 | IX03/07/09; V08/09/16 | ¿Cómo confirma el servidor el derecho y cómo se recupera el retorno? |
| Acompañamiento y ayuda | S09/10/15; K16, P07 | IX08/10; V07/12 | ¿Solicitud, disponibilidad y cita tienen estados distintos? |

### 6.2 Reconciliación del IDS

Comparar los 101 tokens candidatos JSON y CSS derivado con variables, temas y estilos existentes. Detectar alias no resueltos, duplicados y ciclos; no introducir dos fuentes editables. Comprobar licencias y disponibilidad de Fraunces/Manrope, alternativas y peso. No imponer framework, Tailwind, Storybook, monorepo, modo oscuro ni paquete npm. Evaluar biblioteca existente, módulos locales y paquete versionado según consumidores reales, build y coste de mantenimiento. Para B/P/K verificar anatomía, entradas, estados, eventos, límites de dominio, uso responsive, accesibilidad y pruebas. Las familias son especificaciones, no obligación de crear 37 componentes nuevos. Identificar si un mismo componente satisface varias familias y justificar composición.

### 6.3 Validación funcional y fuente de verdad

| Dominio | Fuente a localizar | Invariante que no debe perderse |
|---|---|---|
| Publicación | CMS/editorial | Publicado ≠ disponible ≠ validado técnicamente |
| Oferta y ruta | Catálogo, dependencias y servicio responsable | Costo desconocido ≠ gratis; dependencia requerida inválida bloquea inicio engañoso |
| Cuenta | Identidad/sesión vigente | Sesión ≠ derecho de acceso |
| Pago | Orden y reconciliación autorizada | Redirect, pendiente o pago visual ≠ AccessGrant vigente |
| Derecho y matrícula | Autorización/ACL y dominio formativo | Revalidar expiración/revocación, no autorizar por caché |
| Aprendizaje | Progreso del aula y reglas pedagógicas | Lección completada ≠ implementación ni hito verificado |
| Ensayo | Actividad o dominio de prueba a verificar | Umbral alcanzado ≠ autorización automática para escalar |
| Evidencias | ACL, revisión y consentimiento | Entrega ≠ revisión ≠ publicación |
| Acompañamiento | Oferta y servicio responsable | Solicitud ≠ cita confirmada |
| Red | Respuesta de servicio y cliente | No afirmar guardado/sincronización si no existe confirmación |

Verificar contratos en código, pruebas y, donde sea autorizado, entorno de prueba. UI deshabilitada no prueba que el servidor deniegue. Confirmar casos negativos, expiración y reintento/idempotencia según contrato. Reconciliar recuperación de sesión, retorno seguro, cancelación, estados vacíos y errores sin fugas de información. No introducir nuevos endpoints o entidades por analogía con el HTML demo.

## 7. REC-03 — Compatibilidad documental y arquitectónica

Inventariar las ADR-010, ADR-011, ADR-012, ADR-013, KH-13 y otras vigentes, y comprobar la ausencia de colisión con ADR-014 y el nuevo número KH. Las denominaciones de ADR-010/011 y KH-13 provienen de los insumos; los contenidos completos se deben leer. ADR-012/013 no se presuponen. Identificar status real: propuesta, aprobada, sustituida, rechazada, en ejecución. Confirmar qué decisiones se encuentran implementadas y desplegadas, sin equipararlas. `REC-03-Compatibilidad.csv` contiene siete líneas iniciales, no un inventario cerrado.

| Compatibilidad | Tratamiento |
|---|---|
| Compatible | Citar sección, archivo y commit; documentar reutilización |
| Complementaria | Identificar qué extiende y qué no cambia |
| Parcial | Dividir alcance; declarar parte pendiente |
| Contradictoria | Explicar ambos requisitos, consecuencias, opciones y decisor; no alterar ADR anteriores |
| Desconocida | Señalar evidencia necesaria, propietario y gate bloqueado |

Ejemplo: si ADR-010 define ruta como agregación y no como proyecto persistente, la vista de proyecto se trata como proyección de ruta hasta que se apruebe una evolución de dominio. Si KH-13 ya implementa ayuda editorial, el nuevo diseño debe adaptar esa capacidad antes de proponer un CMS adicional. Ambos son ejemplos condicionales, no hechos constatados.

## 8. DEC-EXP — Decisión obligatoria sobre experimentación persistida

**Recordatorio explícito del promotor:** al terminar este frente UX, retomar la decisión sobre un verdadero subsistema de experimentación con hipótesis, variables, tratamientos, iteraciones y criterios de validación persistidos. No perder el asunto por completar un prototipo visual. Mantener `DEC-EXP` abierto hasta decisión fundada; incluir en el informe, acta, Plan Maestro y cierre final aunque se difiera. No implementarlo dentro de este KH.

### 8.1 Preguntas de reconciliación

| Capacidad semántica | Comprobar en dominio vigente | Si falta |
|---|---|---|
| Propósito e hipótesis | ID, asociación a proyecto/actividad, versión, autor, estado | ¿Basta actividad estructurada o requiere entidad? |
| Variables | Independientes, dependientes y controladas, unidades, condiciones | ¿Se necesitan consultas y mediciones comparables, no solo texto? |
| Tratamientos y referencia | Grupos, control o baseline cuando proceda, método, escala y muestra | ¿Existe representación reproducible? No imponer controles a todo ensayo |
| Iteraciones | ID, versión del método, cambios, fecha, observaciones, relaciones | ¿Se conserva historial sin sobrescribir resultados? |
| Criterios de validación | Umbral/regla cualitativa o cuantitativa previa, fuente, alcance | ¿Puede cambiar sin invalidar historial? |
| Mediciones y evidencias | Observaciones, unidades, adjuntos, revisión, incertidumbre, ACL | ¿Se distinguen resultado observado y validación? |
| Decisiones | Repetir, ajustar, detener, pedir apoyo, evaluar implementación; razones | ¿Se conserva decisión, responsable, requisitos y fecha? |
| Implementación | Plan, requisitos, riesgos, seguimiento, hito y verificación | ¿Hay vínculo sin convertir resultado en autorización automática? |
| Trazabilidad | Exportación, consulta histórica, permisos y retención | ¿Puede auditarse de extremo a extremo? |

La documentación transversal debe aprovechar las bitácoras y evidencias existentes. Distinguir texto libre de modelo estructurado, decisión histórica de estado actual y validación técnica de resultado pedagógico. La experimentación es proporcional: consultas puntuales y prácticas autorizadas pueden omitir ensayo. No usar animales, personas o intervenciones de riesgo como fixtures reales. Las condiciones de seguridad, autorización y revisión técnica siguen siendo obligatorias cuando correspondan.

```mermaid
flowchart TD
 A[Inventario de actividades, rutas, evidencias y proyectos] --> B{Representa necesidades reales sin pérdida semántica?}
 B -->|Sí| C[A: reutilizar y componer]
 B -->|Parcial| D{Adaptación acotada y autorizable?}
 D -->|Sí| E[B: propuesta de adaptación]
 D -->|No| F[C: proponer subsistema separado]
 B -->|No| F
 F --> G[Discovery de dominio y ADR específica]
 C --> H[DEC-EXP: decisión y evidencia]
 E --> H
 G --> H
 H --> I[Revisar de nuevo en cierre del frente UX]
```

### 8.2 Opciones de decisión

| Opción | Cuándo elegir | Límite |
|---|---|---|
| A Reutilizar/componer | Modelos y contratos satisfacen las necesidades reales de usuarios | No inventar capacidades persistidas |
| B Adaptar | Brecha limitada; cambios justificados y compatibles, con coste asumible | Si altera esquema/API/ACL, aprobación técnica explícita antes de ejecución |
| C Subsistema independiente | Se requiere persistencia estructurada, comparación, repetibilidad y trazabilidad que el dominio no soporta | Abrir discovery y ADR específica; decidir propiedad (Conocimiento, Granja u otro dominio), contratos, seguridad, datos, coste, pruebas y roadmap |
| D Diferir | Necesidad no prioritaria o evidencia insuficiente | Mantener recordatorio y responsable, criterio de reapertura y UX honesta; no mostrar flujo no soportado como ejecutable |

El agente entrega una recomendación con evidencia, casos de uso, alternativas, coste relativo, dependencias, riesgos y decisión requerida. No se presume que el subsistema deba vivir dentro de Conocimiento; puede existir en el laboratorio vivo o integrarse como recurso compartido. Si hay P0 asociado al flujo de experimentación, bloquear el flujo afectado o excluirlo explícitamente, no todo el rediseño independiente. El promotor decide. DEC-EXP no requiere que se implemente el subsistema antes de liberar mejoras UX independientes.

## 9. Continuidad interportal y privacidad

Reconciliar los contratos reales de Conocimiento, Reservas, BioCorral y Conecta; las responsabilidades lógicas de ADR-014 son hipótesis a verificar. Identificar por transición: origen, destino, acción, autoridad de identidad, permisos, estado de negocio, parámetros permitidos, retorno, expiración, error, responsable. No duplicar cuenta, orden, derecho, registro operativo ni datos personales. No introducir SSO nuevo o transferencia de PII. Si no hay integración disponible, documentar enlace legítimo o estado no disponible, sin prometer confirmación. Revisar fixtures de acceso denegado, cancelación y destino inválido solo donde esté autorizado; preservar política de URLs de retorno y no revelar datos de otros usuarios.

## 10. REC-04 — Riesgos y bloqueos

El CSV incluye 12 riesgos candidatos; añadir evidencia y severidad confirmada. Un riesgo no verificado no se cierra por ausencia de incidente. Priorizar: cuenta/pago/derecho, disponibilidad de ruta, privacidad de evidencias, progreso/ACL, escalamiento no autorizado, regresión editorial/SEO, recomendaciones, identidad, accesibilidad y desconexión, duplicación y conflicto de KH. Cada riesgo debe vincular superficie, contrato, prueba, decisión, mitigación, responsable y alcance afectado. Los P0 reales abiertos impiden recomendar implementación/liberación del flujo afectado; G014-1 puede documentar un P0 si está demostrado y tiene dueño, pero G014-2 no autoriza un alcance que lo ignore. No confundir descubrimiento de riesgo con solución.

## 11. Evidencia de aceptación y cobertura de pruebas

Los V01–18 se precargan en REC-02 con sus criterios originales. Clasificar cada escenario en probado en entorno objetivo, prueba solo de prototipo/histórica, parcial, bloqueado o no ejecutado. El informe debe referenciar explícitamente los siete journeys. Pruebas que impliquen escritura (pago sandbox, matrícula, evidencia, apoyo, iteración) se diseñan en este KH y se ejecutan únicamente si existe autorización separada de pruebas aisladas; no mutar ambientes actuales. Registrar pruebas previas y sus commit/entorno si existen; no reutilizar sus resultados como PASS de versión distinta.

| Escenarios | Fixtures / contrastes mínimos que deben diseñarse |
|---|---|
| V01/02/03/04/05 | Visitante, navegación móvil, resultado/ausencia/error, tipo de recurso, recomendación pertinente y no pertinente |
| V06/07 | Ruta viable y bloqueada; requerido vs opcional; vacío honesto |
| V08/09 | Cuenta válida/expirada, retorno cancelado/inválido; pago aprobado/pendiente/rechazado, derecho expirado/revocado, doble envío; solo sandbox autorizado |
| V10/11/12 | Teclado, zoom, lector, contraste, reflow, red degradada, recuperación y política canónica |
| V13/14/15 | Avance persistido, separación de hitos, visibilidad/consentimiento y siguiente acción válida |
| V16 | Regresión de contratos existentes y editorial; suites reales y diferencias explicadas |
| V17/18 | Prueba insuficiente y suficiente, nueva iteración, decisión, práctica directa permitida, documentación privada y trazabilidad; solo si capacidad autorizada |

Para investigación moderada posterior, metas exploratorias de ADR-014: 6–8 perfiles, ≥80% éxito sin ayuda en tareas esenciales, objetivo de reducción 20% en mediana de tiempo de descubrimiento frente a línea base. Registrar n, tiempo, ayudas, errores y fallos críticos; no generalizar. No almacenar grabaciones ni PII sin consentimiento y política. Comparar con línea base antes de fijar metas finales de impacto.

## 12. REC-05 — Propuesta de adopción y plan de transición

Cada fila de adopción referencia cobertura y decisión, acción principal, dependencias, archivos, esfuerzo relativo (XS/S/M/L/XL con supuestos, no horas inventadas), riesgos, pruebas y rollback. Diferenciar trabajo de presentación de cambios de dominio. No emitir backlog definitivo ni estimaciones comprometidas. Los incrementos son candidatos heredados:

| Incremento | Enfoque | Precondición |
|---|---|---|
| I1 | Fundamentos IDS, navegación, estados, accesibilidad | Compatibilidad de identidad, build y componentes |
| I2 | Portada, exploración, biblioteca, fichas y relevancia | Contratos/editorial/SEO reconciliados |
| I3 | Rutas, aula, confianza y acompañamiento | Acceso, dependencias y transacciones verificables |
| I4 | Mi espacio, documentación, experimentación e implementación | DEC-EXP y capacidades aprobadas; diferir lo no soportado |
| I5 | Calidad, regresión, staging y liberación | Pruebas, P0 resueltos, aprobación y rollback |

Priorizar primero cambios de bajo acoplamiento que resuelvan problemas verificados. No crear abstracciones compartidas hasta identificar consumidores. Para cada incremento definir frontera, coexistencia con vistas vigentes, impacto SEO, migración (si la hubiere, decisión aparte), feature flag si infraestructura lo soporta, evidencia de rollback y responsable. No cambiar infraestructura para introducir flags sin aprobación. Proponer rollback de presentación a versión previa compatible; ante cambios de dominio irreversibles, exigir plan específico. No automatizar despliegue ni ejecutar rollback en este KH.

## 13. REC-06 — Gate de salida y decisión humana

### 13.1 Checklist de evidencia para G014-1

- [ ] R0: número KH, rama, commit y entorno identificados; versiones de insumos registradas; autoridad de lectura y límites claros.
- [ ] REC-01: inventario documental/técnico y línea base de superficies prioritarias; accesos bloqueados explicitados.
- [ ] REC-02: 135 IDs padre cubiertos, cada fila con evidencia o NV justificado, clasificación fundada o pendiente, impacto y responsable; cobertura cruzada explícita, no porcentajes artificiales.
- [ ] REC-03: ADR/KH vigentes identificadas y conflictos trazados; ADR-012/013 y KH-13 revisadas o bloqueo explícito.
- [ ] REC-04: riesgos confirmados vs hipótesis separados, P0 y alcance afectado identificados con mitigación propuesta.
- [ ] REC-05: opciones de adopción, dependencias, pruebas y reversibilidad; no autorización implícita.
- [ ] REC-06: acta con límites, decisiones, recomendación de gate, DEC-EXP, responsables y pendientes; constancia de no mutación funcional.

El número 135 mide cobertura del inventario propuesto, no calidad ni avance real. Reportar por familia: total, OBS/TEC/PRU, NV/INC, NA aprobado, clasificaciones, PASS/FAIL/BLOCKED/NOT_RUN y evidencia faltante. Evitar doble conteo de hijos. Mantener métricas de cumplimiento documental separadas de pruebas funcionales. Un inventario sin acceso crítico no puede cerrar G014-1 como PASS pleno.

### 13.2 Estados del gate

| Estado | Criterio |
|---|---|
| PASS recomendado | Evidencia suficiente para decisiones de alcance, discrepancias y riesgos conocidos, artefactos revisables y checklist completo; promotor registra aceptación |
| CONDICIONAL | Evidencia faltante no crítica para alcance independiente; documentar límites, responsable y condición de cierre; no autoriza desarrollo |
| BLOQUEADO | Falta evidencia crítica, no se puede identificar commit/contrato, conflicto sin analizar o acceso no autorizado; escalar y mantener gate abierto |

G014-0 aprobación conceptual: no se presume. G014-1 reconciliación: se puede recomendar su cierre con evidencia, sujeto a aprobación. G014-2 resolución de conflictos y alcance: pendiente de decisión/Plan Maestro. G014-3 IDS/experiencia, G014-4 regresión, G014-5 liberación y G014-6 seguimiento: fuera del cierre de este KH. El prototipo tiene pruebas de demo, no conformidad del portal. Ningún gate se cierra con una casilla sin evidencia.

### 13.3 Acta de salida

Usar `REC-06-Acta.md` del kit. Incorporar decisión DEC-EXP o, si permanece pendiente, registrar quién decidirá y cuándo será reabierta. En el cierre final del frente UX incluir un apartado obligatorio «Recordatorio: subsistema de experimentación persistida» con dictamen y siguiente acción, aunque se haya diferido. Esta obligación no es una automatización ni un recordatorio calendarizado.

## 14. Artefactos y carpeta sugerida

La ruta es **orientativa**, no una ubicación confirmada del repositorio. Reconciliar estructura y convenciones antes de copiar.

```text
<KH asignado>/
  README.md                      # protocolo maestro y alcance
  REC-00-Manifest-Insumos.csv
  REC-01-Inventario.csv
  REC-01-Evidencias.csv
  REC-02-Cobertura.csv
  REC-03-Compatibilidad.csv
  REC-04-Riesgos.csv
  REC-05-Adopcion.csv
  REC-06-Decisiones.csv
  REC-06-Acta.md
  INFORME-RECONCILIACION.md       # salida del agente, no incluido como resultado
  evidencias/                    # redacción y permisos apropiados
```

El ZIP contiene el documento y las plantillas, sin duplicar los cinco entregables ya disponibles. `REC-02` puede manejar relaciones muchos-a-muchos mediante subfilas, IDs y enlaces de evidencia. Las matrices CSV usan UTF-8 con BOM, campos entrecomillados cuando corresponde y encabezados estables. No introducir fórmulas ni valores ejecutables provenientes de fuentes no confiables. La carpeta de evidencias no debe incluir datos sensibles. Los informes definitivos pueden presentarse como Markdown, preservando IDs y citando archivos/líneas/commit.

## 15. Primera instrucción al agente

> Ejecuta exclusivamente el ciclo de reconciliación I0 de ADR-014 de Iwagé Conocimiento, siguiendo este protocolo KH v0.1.0 y los insumos IC-UX-001–005 (IC-UX-003 v0.2.0). Antes de empezar, confirma número KH disponible, ubicación documental, rama, commit, estado del árbol y ambiente autorizado. No modifiques código, datos, dependencias, configuración, infraestructura, ADR/KH anteriores, ni despliegues. Conserva trabajos paralelos. Lee las ADR/KH vigentes, especialmente ADR-010/011/012/013 y KH-13, y registra incompatibilidades. Levanta inventario real y baseline pública/privada en los límites autorizados. Completa REC-01–06 con evidencias reproducibles; mapea los 135 IDs de REC-02 y clasifica diferencias en reutilizar, adaptar, componer, crear, diferir, no aplica o conflicto. Prioriza fuente de verdad y regresión de cuenta, pagos, derechos, ACL, rutas, disponibilidad, evidencias, acompañamiento, editorial y continuidad. Evalúa DEC-EXP sin introducir un subsistema por vía de UI: compara actividades, bitácoras, rutas y modelos existentes contra hipótesis, variables, tratamientos, iteraciones y criterios persistidos. Identifica si se requiere una ADR independiente. Documenta pruebas no ejecutadas y bloqueos, sin simular evidencia. Propón incrementos I1–I5 y alcance con riesgos y rollback. Entrega un informe y acta para revisión, sin comenzar implementación ni crear backlog definitivo. G014-1 solo puede recomendarse con evidencia; G014-2 queda pendiente del promotor. Incluye un recordatorio explícito de DEC-EXP en el cierre y handoff. Si falta acceso, no inventes: indica qué falta y cuál es la acción segura siguiente.

### 15.1 Forma esperada del informe de cierre

1. Resumen ejecutivo y veredicto G014-1, alcance y versión.
2. Inventario, baseline y restricciones de acceso.
3. Hallazgos por dimensión (arquitectura, funcionalidad, editorial, UX/UI, calidad y seguridad), con referencias.
4. Matriz de cobertura y clasificación, conflictos ADR/KH y riesgos.
5. Contratos críticos y pruebas: esperados, observados, fallos, NV.
6. DEC-EXP, IDS, alcance y demás decisiones abiertas.
7. Propuesta de adopción e incrementos, dependencias y reversibilidad.
8. Acta y solicitudes concretas al promotor; anexos de evidencia.
9. Declaración de no modificación funcional y resumen de limitaciones.

## 16. Handoff al siguiente KH y control de cambios

El siguiente ciclo es el Plan Maestro, épicas, backlog y estrategia de implementación UX/UI, con numeración confirmada después de este inventario. Consume REC-01–06 y las decisiones aprobadas. Su backlog debe vincular historia/criterio/prueba/contrato, esfuerzo, dependencias y gates. Si DEC-EXP indica necesidad de un verdadero subsistema, abrir frente funcional independiente y ADR propia; si se difiere, registrar condición de reapertura y recordar al promotor al cerrar UX. No confundir el Plan Maestro con autorización de producción.

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1.0 | 2026-12-07 | Protocolo de reconciliación, matriz de 135 referencias documentales, plantillas de evidencia, DEC-EXP y gate de salida |

Estado al entregar: documentación de entrada preparada; ejecución sobre repositorio y entornos no realizada; G014-1 no verificado; G014-2–6 pendientes. Sin modificaciones al repositorio, código ni infraestructura. Responsable de aceptación: promotor y responsables técnicos/editoriales según alcance.
