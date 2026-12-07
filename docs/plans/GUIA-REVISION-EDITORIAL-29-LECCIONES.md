# Guía y Matriz de Revisión Editorial — 29 Lecciones Piloto P1, P6 y Núcleo

> Documento de trabajo **actualizado tras las decisiones editoriales del 3 de diciembre de 2026**. Las llaves internas (`RMxx.Lxx`) se usan aquí únicamente para indexar archivos y registros; **en la interfaz visible al estudiante y al productor permanecen ocultas**.

## 1. Alcance de este lote y referentes

Se revisan las **29 lecciones completas** publicadas en el programa `escuela-operacion-iwagranja` de Formación (`27` quedan como estructura vacía para el Punto 2), articuladas con las **22 microlecciones contextuales** de BioCorral:

- **16 lecciones de Piloto P1** (Seguridad y autonomía alimentaria / hogares rurales): [`src/lib/biocorral-lessons-p1.mjs`](../src/lib/biocorral-lessons-p1.mjs)
- **9 lecciones adicionales de Piloto P6** (Organización productiva y mercados locales): [`src/lib/biocorral-lessons-p6-core.mjs`](../src/lib/biocorral-lessons-p6-core.mjs)
- **4 ampliaciones de módulos troncales ya iniciados** (Instalaciones, Alimentación/bodega, Sanidad/bioseguridad, Circularidad): [`src/lib/biocorral-lessons-p6-core.mjs`](../src/lib/biocorral-lessons-p6-core.mjs)
- **Documentos base de contraste:** [`Curso_Maestro_BioCorral_Lecciones_y_Actividades.md`](./Curso_Maestro_BioCorral_Lecciones_y_Actividades.md) e [`Informe_Benchmark_y_Matriz_de_Formulacion.md`](./Planeacion/Informe_Benchmark_y_Matriz_de_Formulacion.md)

---

## 2. Estado verificado después de los ajustes aplicados

| Aspecto auditado | Estado actual verificado | Cobertura |
| :--- | :--- | :--- |
| **Acceso público gratuito en Aula** | **Solo las 3 primeras lecciones** del Módulo 1 (`RM01.L01`, `RM01.L02`, `RM01.L03`) tienen vista previa gratuita sin login; las otras **53 lecciones** del programa (`26` de este lote completo y `27` vacías) exigen matrícula/sesión activa. | `3` públicas / `53` con matrícula |
| **Balance de opciones en quizzes** | Distribución pareja entre **A / B / C** sobre las `58` preguntas (`2` por lección): **`19` A (`32,8 %`), `20` B (`34,5 %`), `19` C (`32,8 %`)**, sin repetir dos veces la misma letra dentro de una misma lección. | `29/29` lecciones balanceadas |
| **Paridad de rutas Formación ↔ BioCorral** | **`0` divergencias**: `RM01.L04` alineada a `/configuracion/modulos` (`escala-y-modulos`); `RM12.L01` alineada a `/configuracion/usuarios` (`usuarios-y-roles`); `RM14.L01` alineada a `/analisis/kpis` (`kpis-reportes`). Todas las pantallas y guías existen en BioCorral (`0` enlaces a `app.iwage.co`). | `24` con enlace app directo / `5` en diálogo o acta sin pantalla |
| **Cobertura multiespecie** | Ejemplos ampliados a **pollos, cuyes, conejos y patos** junto con gallinas/aves de postura (carne y beneficio, oreado de forrajes, drenaje para patos, cuyaza/conejaza en compostaje y recría multiespecie en costos). | `29/29` lecciones con contexto multiespecie |

---

## 3. Rúbrica de revisión editorial (6 compuertas)

Evalúa cada lección contra estas 6 compuertas antes de aprobarla:

1. **C1 — Lenguaje rural claro y digno:** Frases directas, sin jerga académica ni códigos internos visibles (`RMxx`, `Px`, `esc-*`, `COM-*`), sin suponer escolaridad alta ni conectividad constante.
2. **C2 — Evolución real respecto a la microlección (sin duplicidad):** Donde existe microlección gemela en BioCorral (`20` de estas `29` la tienen), la lección en Formación profundiza criterios técnicos, tabla de adaptación por contexto/especie, reparto de roles y demostración sin calcar la cápsula breve.
3. **C3 — Fidelidad funcional con BioCorral:** Lo indicado en *Preparación*, *Práctica* y *Errores frecuentes* coincide con la pantalla real enlazada y su `/guia/[slug]`, sin prometer módulos asociativos inexistentes.
4. **C4 — Tres momentos, papel y reparto de roles:** Incluye *Preparación (5–12 min)*, *Práctica inicial (15–45 min)* y *Repetición en rutina*; garantiza **contingencia en papel/libreta**; y asegura que el técnico **observa y contrasta, no digita ni decide por la persona**.
5. **C5 — Evidencia mínima y rúbrica de 4 niveles:** Los `3` ítems de checklist son observables; aplica `Autónomo / Con apoyo / No demostrado / No observable`; y el quiz evalúa criterio práctico (cero neuromitos VAK).
6. **C6 — Límites éticos, sanitarios y de atribución:** No receta medicamentos/antibióticos ni reemplaza al veterinario; exige tiempos de retiro; no promete mejora nutricional clínica, ingresos garantizados ni impacto ambiental no medido; y nunca penaliza la operación sostenida en papel.

---

## 4. Matriz operativa lección por lección (29 lecciones)

Convención de columnas:
- **Acceso:** `Preview` = visible en Aula sin login (solo las 3 primeras); `Matrícula` = requiere sesión con matrícula en `escuela-operacion-iwagranja`.
- **Micro BioCorral:** indica si tiene microlección gemela entre las 22 de BioCorral o si existe solo en Formación (`—`).
- **Dictamen:** `[A]` Aprobar · `[J]` Ajustar menor · `[R]` Reescribir.

### Bloque A — Piloto P1: Seguridad y autonomía alimentaria en hogares rurales (16 lecciones)

| ID | Lección y URL en Formación | Acceso | Quiz (Q1/Q2) | Micro BioCorral | Enlace BioCorral (`guía`) | Foco específico de revisión humana | Dictamen |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `RM01.L01` | [Qué me gustaría que funcionara mejor](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/que-me-gustaria-que-funcionara-mejor) | `Preview` | `A / B` | Sí (*Elegir qué problema vale mejorar*) | `/inicio` (`primeros-pasos`) | Verificar distinción síntoma vs. causa con ejemplos de postura, pollos, patos, cuyes y conejos. | `[ ] A [ ] J [ ] R` |
| `RM01.L02` | [Tomar una foto del punto de partida](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/tomar-una-foto-del-punto-de-partida) | `Preview` | `B / C` | — | `/animales` (`gestionar-gallinas`) | Confirmar línea base verificable en huevos, kg o destetes y regla *dato faltante ≠ cero*. | `[ ] A [ ] J [ ] R` |
| `RM01.L03` | [Elegir una práctica que valga la pena probar](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/elegir-una-practica-que-valga-la-pena-probar) | `Preview` | `C / A` | — | *Sin enlace app (4 bloques)* | Validar comparación utilidad/esfuerzo/riesgo (hogar aves, oreado forraje, agua en pollos/patos). | `[ ] A [ ] J [ ] R` |
| `RM01.L04` | [Dejar lista la ruta personal](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/dejar-lista-la-ruta-personal) | `Matrícula` | `A / B` | Sí (*Dejar lista tu ruta y acordar datos*) | `/configuracion/modulos` (`escala-y-modulos`) | Ruta 1:1 alineada en ambas plataformas; revisar consentimiento explícito y cero doble captura. | `[ ] A [ ] J [ ] R` |
| `RM02.L02` | [Registrar un hecho y comprobarlo](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/registrar-un-hecho-y-comprobarlo) | `Matrícula` | `B / C` | Sí (*Registrar un hecho una sola vez*) | `/animales` (`gestionar-gallinas`) | Confirmar unidades estándar multiespecie y ejercicio controlado de corrección sin doble conteo. | `[ ] A [ ] J [ ] R` |
| `RM02.L03` | [Seguir trabajando cuando no hay señal](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/seguir-trabajando-cuando-no-hay-senal) | `Matrícula` | `C / A` | Sí (*Trabajar sin señal y usar QR*) | `/escanear` (`modo-offline-voz`) | Contrastar con conducta real offline en campo y contingencia con marca «trasladado». | `[ ] A [ ] J [ ] R` |
| `RM06.L01` | [Registrar lo que realmente se produjo](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/registrar-lo-que-realmente-se-produjo) | `Matrícula` | `A / B` | Sí (*Registrar y leer producción sin sesgos*) | `/produccion/huevos` (`recoger-huevos`) | Revisar separación producto apto vs. rotos/descartes y lectura por hembras/animales activos. | `[ ] A [ ] J [ ] R` |
| `RM06.L03` | [Conciliar lo producido con su destino](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/conciliar-lo-producido-con-su-destino) | `Matrícula` | `B / C` | Sí (*Conciliar producido con destino*) | `/inventarios/balance` (`balance-inventarios`) | Confirmar ecuación de balance en huevos y carne sin ajustar faltantes a ciegas. | `[ ] A [ ] J [ ] R` |
| `RM08.L01` | [Nombrar los destinos posibles](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/nombrar-los-destinos-posibles) | `Matrícula` | `C / A` | Sí (*Nombrar destinos sin duplicar*) | `/soberania` (`soberania-alimentaria`) | Verificar claridad entre consumo en hogar, obsequio, reserva y descarte sin juicios clínicos. | `[ ] A [ ] J [ ] R` |
| `RM08.L02` | [Acordar una práctica para una semana](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/acordar-una-practica-para-una-semana) | `Matrícula` | `A / B` | Sí (*Acordar meta semanal familiar*) | `/soberania` (`soberania-alimentaria`) | Validar adaptación a postura (gallinas/patos) vs. beneficio (pollos/cuyes/conejos) y caja mínima. | `[ ] A [ ] J [ ] R` |
| `RM08.L03` | [Registrar y leer los destinos sin duplicar](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/registrar-y-leer-los-destinos-sin-duplicar) | `Matrícula` | `B / C` | Sí (*Leer días registrados y ausencias*) | `/soberania` (`balance-inventarios`) | Confirmar que mantiene visibles días sin captura y separa registro del hogar vs. técnico. | `[ ] A [ ] J [ ] R` |
| `RM08.L04` | [Revisar la decisión con la familia](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/revisar-la-decision-con-la-familia) | `Matrícula` | `C / A` | — | *Sin enlace app (4 bloques)* | Revisar distinción *valor de reposición* vs. *efectivo* y límite de no inferir mejora nutricional médica. | `[ ] A [ ] J [ ] R` |
| `RM14.L01` | [Demostrar la práctica en un caso real](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/demostrar-la-practica-en-un-caso-real) | `Matrícula` | `A / B` | Sí (*Comprobar si la práctica se sostiene*) | `/analisis/kpis` (`kpis-reportes`) | Ruta alineada a BioCorral; verificar que simulación queda rotulada y se aplica rúbrica de 4 niveles. | `[ ] A [ ] J [ ] R` |
| `RM14.L02` | [Comprobar si la práctica siguió después](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/comprobar-si-la-practica-siguio-despues) | `Matrícula` | `B / C` | — | `/analisis/adopcion` (`kpis-reportes`) | Confirmar ventanas por especie (semanal en postura/pollos vs. ciclo en cuyes/conejos) y estado «no verificado». | `[ ] A [ ] J [ ] R` |
| `RM14.L03` | [Leer el resultado sin prometer impacto](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/leer-el-resultado-sin-prometer-impacto) | `Matrícula` | `C / A` | — | *Sin enlace app (4 bloques)* | Rigor benchmark: verificar límites de atribución ante entregas externas, lluvias o precios. | `[ ] A [ ] J [ ] R` |
| `RM14.L04` | [Acordar quién sostiene el cambio](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/acordar-quien-sostiene-el-cambio) | `Matrícula` | `A / B` | — | `/exportar` (`kpis-reportes`) | Verificar simplificación de rutina futura, retiro de formatos pesados y expiración de permisos temporales. | `[ ] A [ ] J [ ] R` |

---

### Bloque B — Piloto P6: Organización productiva y mercados locales (9 lecciones adicionales)

| ID | Lección y URL en Formación | Acceso | Quiz (Q1/Q2) | Micro BioCorral | Enlace BioCorral (`guía`) | Foco específico de revisión humana | Dictamen |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `RM06.L04` | [Rastrear una partida de vuelta](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/rastrear-una-partida-de-vuelta) | `Matrícula` | `B / C` | Sí (*Rastrear partida con lote y fecha*) | `/inventarios/huevos` (`inventario-huevos`) | Revisar prueba de segunda persona y separación de aportes colectivos tanto en huevos como en canales. | `[ ] A [ ] J [ ] R` |
| `RM09.L02` | [Calcular un costo por unidad real](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/calcular-un-costo-por-unidad-real) | `Matrícula` | `C / A` | Sí (*Costo por unidad mismo lote y periodo*) | `/finanzas/egresos` (`registrar-egreso`) | Validar regla de consumo real vs. bodega y «no calculable» en levante o recría de cuyes/conejos. | `[ ] A [ ] J [ ] R` |
| `RM09.L03` | [Leer el margen con nombre y apellido](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/leer-el-margen-con-nombre-y-apellido) | `Matrícula` | `A / B` | Sí (*Ingreso, costo directo y margen*) | `/finanzas` (`balance-financiero`) | Confirmar separación caja vs. margen parcial y reserva de reemplazo (pollitos, gazapos, cuyes, patos). | `[ ] A [ ] J [ ] R` |
| `RM10.L02` | [Calcular qué se puede ofrecer con seguridad](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/calcular-que-se-puede-ofrecer-con-seguridad) | `Matrícula` | `B / C` | Sí (*Qué se puede ofrecer con seguridad*) | `/finanzas/ventas` (`registrar-venta`) | Verificar descuento de reserva hogar/seguridad y comparación contra costo puesto en punto de entrega. | `[ ] A [ ] J [ ] R` |
| `RM10.L03` | [Confirmar condiciones y registrar la operación](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/confirmar-condiciones-y-registrar-la-operacion) | `Matrícula` | `C / A` | Sí (*Confirmar precio y plazo antes de anotar*) | `/finanzas/cuentas` (`cuentas-cobrar-pagar`) | Validar separación de interés, pedido, entrega y pago cobrado / cuenta por cobrar en huevos o carne. | `[ ] A [ ] J [ ] R` |
| `RM12.L01` | [Elegir un problema que convenga resolver juntos](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/elegir-un-problema-que-convenga-resolver-juntos) | `Matrícula` | `A / B` | Sí (*Operación colectiva pequeña con reglas*) | `/configuracion/usuarios` (`usuarios-y-roles`) | Ruta alineada a BioCorral; verificar cálculo real de costos de coordinación en compra o entrega grupal. | `[ ] A [ ] J [ ] R` |
| `RM12.L02` | [Acordar roles, reglas y datos mínimos](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/acordar-roles-reglas-y-datos-minimos) | `Matrícula` | `B / C` | — | *Sin enlace app (4 bloques)* | Revisar las 5 cláusulas del acta (incluyendo reemplazos, privacidad familiar y rechazo de calidad). | `[ ] A [ ] J [ ] R` |
| `RM12.L03` | [Realizar una operación conjunta](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/realizar-una-operacion-conjunta) | `Matrícula` | `C / A` | — | `/configuracion/usuarios` (`usuarios-y-roles`) | Validar planilla compartida de compromiso vs. ejecución real verificable por dos socios distintos. | `[ ] A [ ] J [ ] R` |
| `RM12.L04` | [Cerrar cuentas y ajustar el acuerdo](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/cerrar-cuentas-y-ajustar-el-acuerdo) | `Matrícula` | `A / B` | — | *Sin enlace app (4 bloques)* | Confirmar transparencia de gastos comunes, rotación de esfuerzo y documentación de disensos. | `[ ] A [ ] J [ ] R` |

---

### Bloque C — Ampliación de las 4 lecciones troncales ya iniciadas (4 lecciones)

| ID | Lección y URL en Formación | Acceso | Quiz (Q1/Q2) | Micro BioCorral | Enlace BioCorral (`guía`) | Foco específico de revisión humana | Dictamen |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `RM03.L01` | [Leer el espacio como lo usan los animales](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/leer-el-espacio-como-lo-usan-los-animales) | `Matrícula` | `B / C` | Sí (*Revisar espacio y bienestar*) | `/ubicaciones` (`lugares-manejo`) | Revisar croquis por zonas incluyendo patos (drenaje sin charcos), pollos, ponedoras, cuyes y conejos. | `[ ] A [ ] J [ ] R` |
| `RM04.L02` | [Hacer un conteo y cuadrar bodega](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/hacer-un-conteo-y-cuadrar-bodega) | `Matrícula` | `C / A` | Sí (*Desperdicio en comederos y bodega*) | `/inventarios/alimentacion` (`alimentar-aves`) | Confirmar conversión a una unidad, rotación PEPS y manejo de forraje oreado en cuyes/conejos. | `[ ] A [ ] J [ ] R` |
| `RM05.L01` | [Reconocer el cambio y describirlo](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/reconocer-el-cambio-y-describirlo) | `Matrícula` | `A / B` | Sí (*Qué observar ante cambios y bioseguridad*) | `/sanidad/bioseguridad` (`plan-sanitario`) | **Prioridad ética/sanitaria:** bloqueo explícito a automedicación, signos por especie y retiros en huevo y carne. | `[ ] A [ ] J [ ] R` |
| `RM11.L01` | [Dibujar por dónde se pierde un recurso](https://formacion.iwage.co/aula/escuela-operacion-iwagranja/dibujar-por-donde-se-pierde-un-recurso) | `Matrícula` | `B / C` | Sí (*Detectar pérdidas y aprovechar residuos*) | `/operaciones/compostaje` (`compostaje`) | **Prioridad ambiental/sanitaria:** compostaje seguro de gallinaza, pollinaza, cuyaza y conejaza sin promesas no medidas. | `[ ] A [ ] J [ ] R` |

---

## 5. Siguiente paso una vez cierres tu revisión

Envía los ajustes por llave (`RMxx.Lxx` + observación o dictamen `[A]/[J]/[R]`) para aplicarlos sobre las 29 lecciones y proceder luego al **Punto 2** (completar las **27 lecciones restantes** y las microlecciones adicionales de los propósitos P2–P5 y P7) aplicando exactamente estos criterios desde el inicio.
