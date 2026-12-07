# ACTA-DESIGNACION-13 · KH-13 — Designación de titulares de roles (cierra DA-08)

- **Fecha:** 2026-12-07 · **Base:** `75cbdd9` (main) · **Alcance:** KH-13 en general, con efectos explícitos para KH-13.1
- **Causa:** [README §10.2 DA-08](README.md) — «Nombrar ED/JUR/PED/DAT/SOP/FIN/TEC y titular de gate», estado *Pendiente* desde el corte de [05-informe](05-informe-reconciliacion-kh-13-0.md).
- **Autoridad:** [README §3](README.md) — «Roles lógicos propuestos, no personas asignadas… **DIR designará titulares y suplentes**». La designación es potestad de Dirección y de nadie más; ningún agente se autoautoriza.
- **Fuente de esta acta:** instrucción verbal de Dirección en la sesión del ciclo KH-13.1 (2026-12-07): cada rol se designa con el nombre de la función en una sola palabra, y Dirección declara acumular roles.

## 1. Premisa de hecho sobre la organización

[12-brief §Propósito](12-brief-decisiones-gate-pendientes.md) establece que Dirección es **solopreneur y titular de todos los roles**. Esta acta no finge una estructura que no existe: designa **denominaciones funcionales**, todas ejercidas por una sola persona, y documenta la consecuencia que [README §3](README.md) exige — «Si una persona acumula roles, documentar segregación o revisión compensatoria».

## 2. Designación

| Rol | Denominación designada | Suplente | Qué firma en KH-13 |
|---|---|---|---|
| DIR | **Director** | — (es la propia Dirección) | Autorización de alcance, titular de gate GN-0…GN-5, apertura del flag público, plan de rollout y rollback |
| ED | **Editor** | Director | Contenido editorial, política de versiones, actualizaciones |
| PED | **Pedagogo** | Director | Naturaleza de reconocimientos, taxonomía, rigor de actividades |
| JUR | **Abogado** | Director | Aplicabilidad jurídica, políticas y procedimientos, DN |
| DAT | **Datos** | Director | Inventario de tratamientos, autorizaciones, derechos, privacidad |
| SOP | **Soporte** | Director | Canales PQR, radicación, plazos, escalamiento |
| COM | **Comercial** | Director | Ofertas, contratos de intermediación, condiciones de venta |
| FIN | **Financiero** | Director | Cobro, facturación, devoluciones, conciliación |
| OP / COMU | **Operación** / **Comunidad** | Director | Especialistas, autores, recorridos del catálogo |
| TEC | **Técnico** | Director | Diseño, implementación, seguridad, migración |
| QA | **Calidad** | — (sin suplencia nominal) | Verificación de evidencia y cierre de controles T/NC/TEC13 |

**Naturaleza de la columna «Denominación designada»: etiqueta de función, no nombre natural.** No se atribuyen personas, credenciales ni vínculos contractuales. Ninguna lectura de esta tabla acredita que «Abogado» sea profesional habilitado, que «Financiero» sea contador o que «Datos» sea designado ante la autoridad de control. Los §5 y §6 son parte inseparable de la designación.

## 3. Acumulación declarada

Una sola persona (Director) ejerce las doce denominaciones — once filas de tabla, doce códigos de rol en [README §3](README.md) (`:54-62`: DIR, ED, PED, JUR, DAT, COM, FIN, OP, COMU, SOP, TEC, QA). Por tanto:

- La **independencia entre roles es nominal**, no estructural: quien redacta, quien aprueba por competencia y quien firma el gate son la misma persona. [README §3](README.md) («Aprobación por competencia separada de redacción») se cumple como **separación de actos** —cada firma declara en qué capacidad actúa y sobre qué evidencia—, no como separación de personas.
- La **suplencia no existe**: ante ausencia de Dirección, ningún gate avanza. Eso es un límite operativo real, no una formalidad, y debe tratarse en KH-13.9 (consola y contingencia).
- Los **agentes y herramientas** que ejecutan trabajo técnico no son titulares de nada: pueden producir y verificar evidencia, nunca firmar una política, un despliegue o una autorización.

## 4. Revisión compensatoria (lo que sí es efectivo hoy)

Firmadas por Director en capacidad de QA, estas son las verificaciones que no dependen de la palabra de quien autoría:

| Control | Mecanismo | Dónde se ve |
|---|---|---|
| Prueba automática de la lógica de negocio | `node --test tests/kh13-*.test.mjs` | 26/26 en `kh13-verify-gate` + `kh13-build-guards` |
| Forma del registro de evidencias | guarda de pipes y celdas interiores | `tests/kh13-evidence-table.test.mjs` |
| Estado efectivo del entorno antes de autorizar | puerta de staging que afirma `pg_indexes` y flags, no logs | `scripts/verify-kh13-staging.mjs` |
| Afirmaciones de documento contra artefacto | cita por ruta y línea; lo no medido se etiqueta **inferencia** | `14-runbook:16` y `:24`; erratas E-13E-20/E-13E-21 |
| Invariante append-only | ninguna fila publicada se edita; se rectifica por fila nueva | `GATE-KH-13-EVIDENCIAS.md` neto `2 0` frente a `a26cc8d` |

## 5. Competencias que la acumulación **no** cubre

Estas firmas son válidas como decisión de Dirección y **no** como dictamen técnico habilitante:

- **JUR / DN-01 y DN normativas**: identidad jurídica del operador y vendedores por SKU, régimen, contratos de intermediación. Requiere revisión de profesional habilitado antes de GN-0 y de cualquier publicación comercial.
- **DAT**: inventario real de tratamientos, encargados, países de almacenamiento y retención. Igual condición.
- **FIN**: facturación, retenciones y conciliación bajo norma colombiana aplicable. Requiere contador.
- **SOP**: canales efectivos de PQR y SLA son operación real, no designación; se demuestran en GN-3/GN-4.

Consecuencia operativa: para KH-13.1 (núcleo editorial, sin publicación efectiva ni cobro) basta la firma de Director. Para GN-0 y GN-4 la designación funcional **no sustituye** la competencia externa y esos gates siguen abiertos por ese motivo, no por falta de pruebas técnicas.

## 6. Qué queda firmable con esta acta

1. Actas de gate GN-0…GN-5 y sus excepciones justificables.
2. Decisiones DN/DA por alcance, y las diferencias de [12-brief](12-brief-decisiones-gate-pendientes.md) (Cond.6, 7, 8).
3. Autorización expresa de despliegue y de apertura del flag `KH13_EDITORIAL_PUBLIC_ENABLED`.
4. Aceptación de riesgos diferidos con dueño: RH-13-11…14 y las 5 pruebas de navegador canceladas.

**Esta acta no autoriza nada por sí sola.** Designar hace firmable; no firma, no aprueba y no despliega.

## 7. Modificación y trazabilidad

Documento inmutable tras su firma. Cambiar una designación exige una acta nueva (`15-acta-designacion-titulares-kh13-v2.md`) que revoque expresamente la presente; no se edita la fila ni el §2. Cada versión se registra en [GATE-KH-13-EVIDENCIAS.md](GATE-KH-13-EVIDENCIAS.md) citando el commit: el registro de evidencias no reproduce nombres ni datos personales.

## 8. Aceptación

| Capacidad | Denominación | Firma | Fecha |
|---|---|---|---|
| Titular de gate (DIR) | Director | Camilo Saldarriaga | 2026-12-07 |
| Verificación de evidencia (QA) | Calidad | Camilo Saldarriaga (acumulación declarada en §3; la verificación efectiva es la de §4) | 2026-12-07 |

Aceptada por Dirección el 2026-12-07: **DA-08 queda designado y firmado**, y con ello los actos del §6 son
firmables. La alternativa hubiera sido dejar la acta en propuesta, con los gates sin dueño nominal y Cond.6,
7 y 8 sin soporte de autoridad. Sigue en pie el §5: la firma habilita la decisión de Dirección, no un dictamen
jurídico, contable o de datos personales.
