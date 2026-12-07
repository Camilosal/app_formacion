# KH-14.2 — Plan Maestro, épicas, backlog y estrategia de implementación UX/UI

**Iwagé Conocimiento · v0.1.0 · 2026-12-07 · Propuesta**  
ADR-014 · IC-UX-001/002/004/005 v0.1.0 · IC-UX-003 v0.2.0  
Fuente reconciliada: [KH-14.1](https://github.com/Camilosal/app_formacion/blob/81999ca6f8b6621761e9fe83327cd2e2f404df60/docs/kh-14%20Interfaz%20UX/REC-06-Acta.md), commit `81999ca6f8b6621761e9fe83327cd2e2f404df60`. Auditoría original del agente sobre `6d4c6f8`.

## 0. Resumen ejecutivo

Evolución controlada de Astro/Strapi y sus contratos existentes hacia Knowledge Studio, con IDS local modular y extensible. El plan contiene 16 épicas, 40 historias, 135 referencias originales y 61 dependencias explícitas acíclicas. No es estimación contractual ni aprobación de ejecución. La línea base runtime todavía no existe en el commit consultado; los resultados son de lectura estática, no pruebas de producción.

## 1. Contexto y evidencia

REC-02 normalizado: 135 IDs únicos, 16 columnas por fila, 112 OBS, 17 NV, 6 NOT_RUN, 0 PRU. Clasificaciones: 61 adaptar, 43 reutilizar, 5 componer, 11 crear, 12 diferir, 2 no aplica, 1 bloqueado. El 80,7% reutilizar/adaptar/componer mide referencias, no esfuerzo ni avance real. El agente reporta 17 superficies totales o parciales, 26 componentes, 36 tipos Strapi y ~90 archivos de pruebas; inventariar conteos reales en I0. No asumir que una prueba existente pasa. El riesgo R02/UX-05 es P0: iniciar_ruta no gatea viabilidad global según revisión estática. No se ha reproducido aquí en runtime.

Fuentes fijadas: [REC-02](https://github.com/Camilosal/app_formacion/blob/81999ca6f8b6621761e9fe83327cd2e2f404df60/docs/kh-14%20Interfaz%20UX/REC-02-Cobertura.csv), [REC-05](https://github.com/Camilosal/app_formacion/blob/81999ca6f8b6621761e9fe83327cd2e2f404df60/docs/kh-14%20Interfaz%20UX/REC-05-Adopcion.csv), [REC-06](https://github.com/Camilosal/app_formacion/blob/81999ca6f8b6621761e9fe83327cd2e2f404df60/docs/kh-14%20Interfaz%20UX/REC-06-Decisiones.csv), [informe](https://github.com/Camilosal/app_formacion/blob/81999ca6f8b6621761e9fe83327cd2e2f404df60/docs/kh-14%20Interfaz%20UX/INFORME-RECONCILIACION.md), [normalización](https://github.com/Camilosal/app_formacion/blob/81999ca6f8b6621761e9fe83327cd2e2f404df60/docs/kh-14%20Interfaz%20UX/REPORTE-NORMALIZACION.md). PM-05 transcribe clasificación y estado de las 135 filas de REC-02 y separa lectura y disposición del plan; no sustituye la matriz fuente.

## 2. Objetivos y límites

- Identidad institucional consistente, tres expresiones editorial/instrumental/operativa y mayor singularidad visual. Portada tiene épica propia y validación cualitativa.
- Explorar, comprender, preparar, experimentar, implementar y compartir; documentación transversal proporcional. Consulta puntual no exige proyecto ni matrícula.
- Preservar inventario lógico, taxonomía, URLs, SEO, autoría, licencias, estado editorial, permisos, acceso, Wompi/entitlements, outbox, matrícula, rutas, acompañamiento y reglas PED-01.
- Las proyecciones UI no son autoridad de negocio. Estado desconocido no equivale a disponible; pago no equivale a derecho; aprendizaje no equivale a implementación ni verificación; evidencia no equivale a publicación; solicitud no equivale a cita.
- No reescritura, framework nuevo, cuenta duplicada, paquete npm externo, nuevos servicios ni migraciones implícitas. No copiar el HTML de IC-UX-005 como aplicación de producción. No introducir un motor de experimentación persistida ni prometer offline sin soporte.
- No intervenir Reservas, Conecta o BioCorral como parte de este plan: solo interfaces y contratos autorizados de Conocimiento. Nuevas integraciones requieren decisión separada.

## 3. Ajustes de reconciliación a aplicar sin nuevo ciclo

| ID | Precisión | Tratamiento |
|---|---|---|
| AJ-01 | IX13 OBS indica evidencia de ausencia, no capacidad existente | PM-05 conserva OBS original, distingue NV-EVI de dominio y prueba pedagógica parcial |
| AJ-02 | Circularidad G014-1/I0-00 | AUT-I0 previa, aislada; no muta producción; baseline aceptada es condición de PASS |
| AJ-03 | V18 y AX13/D014-10 excluidos de forma amplia | Mantener metodología y documentación compatible con datos/ACL reales, excluir motor experimental; pruebas parciales y brechas explícitas |
| AJ-04 | I5 pide V01–V18 completos pese a exclusiones | V01–V16 aplicables; V17/V18 parciales; parte especializada NA con causa y decisión DEC-EXP, nunca PASS ficticio |
| AJ-05 | 410 Gone significa retirada permanente; suspensión es temporal | Verificar contrato HTTP, preferir estado temporal compatible (p.ej. 503 + Retry-After si procede), no cambiar API sin pruebas; fallback fail-closed solo iniciar_ruta |
| AJ-06 | REC-05 no explicita todas las superficies y activos | EP-04, EP-13 y biblioteca personal, medios, descarga y pruebas por franja; trazabilidad completa en PM-05 |

## 4. Arquitectura objetivo y reglas IDS

```mermaid
flowchart TD
 A[Knowledge Studio: editorial / instrumental / operativa] --> B[IDS: tokens y componentes locales]
 B --> C[Adaptadores de presentación]
 C --> D[Contratos actuales Astro y Strapi]
 D --> E[Servicios autorizados: Reservas y otros]
```

Tokens JSON fuente candidata; generación CSS determinista, revisión de alias y contraste; reconciliar valores existentes antes de activar. Mantener Tailwind v4 y Astro según inventario; no obligar a reubicar componentes solo para cumplir nombres. Candidatos `src/components/ui/`, `patrones/`, `conocimiento/`; documentar reuso, composición, madurez y consumidor. Aplicar tres expresiones sin temas seleccionables ni branding separado. Fuentes y fotos según licencias, permisos y presupuesto de rendimiento. Cada nuevo componente debe probar variantes, estados, a11y y al menos un consumidor real; extracción a biblioteca compartida solo con consumidores reales y ADR posterior.

## 5. Secuencia e incrementos

| Franja | Épicas | Entregable y condición de salida |
|---|---|---|
| I0 | EP-00 | BASELINE.md, entorno aislado, SHA, pruebas y capturas; autorización AUT-I0 |
| I0.5 | EP-01 | Readiness server-side, aviso UI mínimo, tests y rollback seguro; G014-1 PASS y autorización de estabilización |
| I1 | EP-02/03 | Tokens, marca, primitivas y patrones; G014-2 + gate P0 verde |
| I2 | EP-04/05/06/07 | Portada, explorador, fichas, confianza y ayuda; gate I1 |
| I3 | EP-08/09 | Rutas, aula, actividades, progreso; gate I2 |
| I4 | EP-10/11/12/13 | Mi espacio, bitácora, privacidad, continuidad, comunidad y portafolio; gate I3 |
| Transversal | EP-14 | Controles a11y/performance desde baseline, por superficie y franja |
| I5 | EP-15 | Regresión total aplicable, auditoría, usabilidad, despliegue y cierre DEC-EXP |

```mermaid
flowchart LR
 A[I0 baseline] --> B[I0.5 P0]
 B --> C[I1 IDS]
 C --> D[I2 público]
 D --> E[I3 pedagógico]
 E --> F[I4 aplicado]
 F --> G[I5 release]
 G --> H[DEC-EXP discovery separado]
```

Las dependencias HU de PM-04 son técnicas y pueden permitir trabajo en paralelo dentro de una franja; no invalidan secuencia de gates. EP-14 es recurrente, no una sola ejecución al final. I0.5 no depende de diseño. I5 depende del cierre de todas las historias aplicables de I1–I4, aunque el DAG solo declare predecesores directos. G014-5 autoriza liberar; G014-6 requiere seguimiento real posterior, no anticipado.

## 6. Cobertura de superficies

| Superficie | Historias primarias | Validación |
|---|---|---|
| S01 | HU-04-01 | PM-03 / PM-06 |
| S02 | HU-05-01 | PM-03 / PM-06 |
| S03 | HU-08-01 | PM-03 / PM-06 |
| S04 | HU-06-01 | PM-03 / PM-06 |
| S05 | HU-01-02 | PM-03 / PM-06 |
| S06 | HU-09-01 | PM-03 / PM-06 |
| S07 | HU-10-03 | PM-03 / PM-06 |
| S08 | HU-11-01 | PM-03 / PM-06 |
| S09 | HU-12-01 | PM-03 / PM-06 |
| S10 | HU-13-01 | PM-03 / PM-06 |
| S11 | HU-13-02 | PM-03 / PM-06 |
| S12 | HU-12-02 | PM-03 / PM-06 |
| S13 | HU-12-03 | PM-03 / PM-06 |
| S14 | HU-10-01 | PM-03 / PM-06 |
| S15 | HU-07-01 | PM-03 / PM-06 |
| S16 | HU-01-03 | PM-03 / PM-06 |
| S17 | HU-10-02 | PM-03 / PM-06 |

## 7. Backlog y estimación

PM-02 define épicas; PM-03 contiene historias con criterio de aceptación, candidatos de archivo, dependencias y rollback. PM-04 contiene grafo de dependencias; PM-05 cubre 135 IDs, incluyendo restricciones, parciales y exclusiones. Tamaños S/M/L son relativos al trabajo de diseño, código, pruebas y documentación; no representan horas, costos ni fechas. Distribución: {'M': 23, 'L': 16, 'S': 1}. Reestimar tras baseline, identificar capacidad del equipo y separar historias L si exceden un incremento verificable. No sumar referencias como horas ni convertir todas en tareas de creación. Cada historia debe producir evidencia y pasar revisión; rol candidato se asigna nominalmente en planificación de franja.

## 8. Calidad y liberación

PM-06 define escenarios y evidencia; PM-07 establece aislamiento, despliegue y rollback; PM-09 define gates y acta. Validar build, contratos críticos, UI, accesibilidad y rendimiento desde I0; ejecutar pruebas específicas y regresión por franja. Los fallos previos se registran, no se esconden. No producción con P0/P1 críticos abiertos, bypass, datos sin permiso, o test crítico no ejecutado. No inventar conformidad WCAG. Usabilidad cualitativa sugerida 6–8 personas por ronda con tareas J01–J07, representativas de móvil/campo; objetivo candidato 80% identificar finalidad/siguiente acción y 100% reconocer bloqueos y acceso, sin inferir significancia estadística. No publicar casos de participantes sin consentimiento.

## 9. DEC-EXP y documentación transversal

El agente constató ausencia de modelo experimental estructurado en app_formacion. Se propone E, no eliminación de metodología. I3/I4 podrán utilizar hitos-proyecto, entregas-practicas, progreso-leccion y metadata_json solo donde contrato y permisos ya lo permitan. Si no admiten observación, decisión o evidencia de forma honesta, registrar brecha y diferir la parte afectada; no crear esquema paralelo ni declarar persistencia ficticia. K10–K13 especializado queda excluido del release; K07, K09, K14 y K15 permanecen. AX13, D014-10, IX13, V17 y V18 se dividen en parte pedagógica aplicable y parte persistida excluida. Al cierre, promotor evalúa si discovery debe usar Granja Iwagé como dominio dueño o capacidad transversal; no dar por hecho que otro repositorio ya tiene un motor reusable.

## 10. Gobierno, riesgos y control de cambios

PM-08 registra riesgos y decisiones; PM-10 instrucciones por agente. Toda modificación de contratos, taxonomía o persistencia requiere escalamiento al promotor y ADR si procede; ninguna autorización implícita. Trabajar por worktree/branch aislados, evidencia atribuible a SHA, revisión de diff, manifest y artefactos sanitizados. Cualquier cambio de alcance actualiza PM-03, PM-04, PM-05, pruebas y gates en conjunto. El agente entrega un acta por franja y se detiene.

## 11. Próxima acción

Revisar y firmar PM-00. Autorizar únicamente I0 en aislamiento. Registrar baseline y diferencias del candidato; ajustar plan si procede. Cerrar G014-1 con evidencia, aprobar I0.5 y ejecutar P0. No iniciar I1 hasta G014-2 y P0 verificado. Esta v0.1.0 no ejecuta pruebas, código ni despliegues.
