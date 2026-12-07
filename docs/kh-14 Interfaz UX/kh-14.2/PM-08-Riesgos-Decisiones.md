# PM-08 — Riesgos, supuestos y decisiones

El registro REC-04 permanece fuente de los riesgos R01–R12; este documento no reetiqueta su evidencia. Revalidar severidad y propietarios al fijar SHA. Los riesgos adicionales PMR son propuestas.

| Riesgo | Tratamiento | Gate / rol |
|---|---|---|
| R02/UX-05 P0 | Gate server-side, prueba negativa y rollback fail-closed; desacoplado del IDS | I0.5 / Técnica KH-12 |
| R06 URLs/SEO | Comparar canonicals, redirects, status, metadatos, enlaces y rutas | I2 / Técnica editorial |
| R08 identidad | Marca única y revisión de todas las superficies, sin cambiar dominio/identidad legal | I1 / Diseño |
| R10 duplicación | Inventario antes de crear; consumidor real; retirar uso ad hoc gradualmente | I1–I4 / Técnica |
| R11 experimentación | E explícita; ningún content-type nuevo; parte pedagógica preservada | I3/I4 / Dominio |
| R01/R03 auth y privacidad | SSO allowlist, ACL y revocación, no exponer identificadores sensibles | I2/I4 / Seguridad |
| R04/R05/R07/R09/R12 | Consultar REC-04 original, revisar evidencia y mitigación antes de franja; no considerar cerrados por no probarse | Cada franja / QA |
| PMR-01 concurrencia KH-13 | Worktree aislado, SHA y diff atribuible; rebaseline tras integración | I0 / Técnica |
| PMR-02 falso verde | Destino de pruebas explícito, logs y estados NOT_RUN, no aceptar prueba en entorno equivocado | Cada gate / QA |
| PMR-03 diseño genérico | Épica portada, prototipo como intención, fotos propias y validación cualitativa | I2 / Diseño |
| PMR-04 fuentes/medios | Licencia y rendimiento; fallback local; optimizar antes de activar | I1/I2 / Diseño+QA |
| PMR-05 cobertura aparente | No confundir OBS con PRU ni 135 refs con tareas; PM-05 y acta | Cada gate / PM |
| PMR-06 V18 alcance parcial | No inventar persistencia, no eliminar documentación soportada; brecha separada | I4 / Dominio |

## Decisiones y cambios

G014-0, DEC-EXP=E, DEC-IDS=B, DEC-SCOPE=A son propuestas hasta firma PM-00. AJ-01..06 se describen en PM-01; registro de resolución debe contener ID, decisión, evidencia, impacto, fecha y aprobador. Cualquier excepción al gate, cambio de contrato o nueva dependencia se aprueba antes de implementar. DEC-EXP se reabre al cierre con discovery independiente si caso concreto exige hipótesis, variables, tratamientos, iteraciones y criterios persistidos. Evaluar dominio Granja Iwagé y otros consumidores sin asumir implementación existente. No implica apertura automática de KH-15 ni numeración aprobada.

## Addendum I0.5 (2026-12-07) — riesgos residuales abiertos

Registrados al ejecutar I0.5. **Ninguno fue resuelto dentro del incremento**: resolverlos exige decisiones de modelo de datos, de operación o de infraestructura que la autorización I0.5 no cubre. Cada uno tiene su propuesta de backlog en `PM-11-Registro-Ejecucion.md` §4.

| Riesgo | Descripción verificada | Mitigación vigente | Gate / rol |
|---|---|---|---|
| **R-I05-01** correo de bienvenida sin Redis | El despacho del correo de bienvenida (magic link y alta de estudiante) depende de Redis para token y sesión. Con Redis caído el flujo **degrada sin reintento**: el token no sobrevive y el correo no se recupera. Evidencia de inyección `REDIS_URL=redis://127.0.0.1:1` en `evidencias/i0-r/d07-redis-muerto-2026-12-07.txt`. No hay cola de reintento ni persistencia del despacho | El fallo es **visible**: la inyección devolvió HTTP 500 en el endpoint de login (no un silencio), de modo que el estudiante puede re-solicitar el enlace. **No se amplió el alcance** para persistir el despacho | Pendiente / Dominio + Operación (BH-I05-05) |
| **R-I05-02** carrera entre instancias del gate | El gate evalúa y luego escribe. Dos peticiones concurrentes en **distintas instancias** del SSR pueden ambas pasar la evaluación antes de que exista el proyecto; dentro de una misma instancia el re-chequeo y la idempotencia cierran la ventana (prueba «carrera» en verde). El cierre definitivo requiere restricción única `(subject_key, ruta_conocimiento)` en `proyectos-usuario`, es decir, cambio de modelo de datos **no autorizado en I0.5** | Idempotencia verificada (`created:false` en reintento) + re-chequeo server-side; sin escrituras parciales observadas en runtime | I1 o franja propia / Dominio + Técnica (BH-I05-02) |
| **R-I05-03** Node ejecutado vs declarado | `package.json` declara `engines.node >=26.0.0`; el host donde se corrieron todas las pruebas de I0.5 ejecuta **v22.23.4** (npm 10.9.9). El contenedor desplegado (`formacion_web`) corre v26.14.0 y el `Dockerfile` usa `node:26-alpine`. Los verdes de I0.5 son, por tanto, verdes en Node 22 | Diferencia documentada y medida (`evidencias/i0.5/entorno-node-2026-12-07.txt`); reproduce en contenedor antes de dar por cerrado el gate | I1 / Operación + Técnica (BH-I05-04) |
| **R-I05-04 / D-08** test frágil bajo carga (portapapeles) | En la 2.ª regresión completa de I0.5 falló `tests/e2e-portal-ux-playwright.test.mjs:210`: lee `textContent` inmediatamente después de `page.click`, pero el handler es `async` y asigna el aviso tras `await navigator.clipboard.writeText()`. Aislado: 2/2 PASS. No guarda relación con el diff de I0.5 (4 archivos, ninguno toca `/p/[slug]`). Misma clase de defecto que D-07 | Clasificado como deuda de prueba, **no endurecido** dentro de I0.5 por la misma disciplina de D-07 (el endurecimiento se autoriza aparte) | I1 / QA (BH-I05-03) |
