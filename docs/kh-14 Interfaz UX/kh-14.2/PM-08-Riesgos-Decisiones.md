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

## Addendum I0.6 (2026-12-07) — qué se cerró y qué queda abierto

Tres riesgos del addendum anterior **se cierran** en I0.6 y dos **nuevos** se abren. No se reescribe
la tabla original: el historial de cómo se vio cada riesgo también es evidencia.

| Riesgo I0.5 | Estado tras I0.6 | Qué lo cierra |
|---|---|---|
| **R-I05-02** carrera entre instancias | **CERRADO** para las bases existentes | Decisión del promotor «A + B aplicada ahora»: `deriveRouteProjectCode` (código determinista, sin reloj) + endpoint idempotente que reutiliza el proyecto + índice único parcial `ux_proyectos_usuario_sujeto_ruta_activo` aplicado en producción y validado contra esquema recién sincronizado. 4 contratos, incluida una guarda anti-regresión que se pone en rojo si alguien vuelve a código aleatorio o a HTTP 500 en la carrera. Su residual se convierte en **R-I06-01** |
| **R-I05-03** Node ejecutado vs declarado | **CERRADO** | `scripts/test-node26.sh` corre la regresión en Node 26 (`node:26-alpine` o `NODE26_IMAGE=negocio-formacion_app:latest`, la imagen que sí se despliega) sin tocar el runtime del anfitrión. 447/447/0/0/0 dentro de la imagen de producción |
| **R-I05-04 / D-08** test frágil | **CERRADO con prueba de que puede fallar** | `4b84d63` cambia la lectura inmediata por espera a condición. La sonda determinista (`evidencias/i0.6/d08-sonda-2026-12-07.txt`) inyecta 600 ms al portapapeles: el código pre-fix falla (`actual: ''`), el post-fix pasa sobre el mismo fixture. Cuatro corridas del anfitrión: 452/452, 0 skipped |
| **R-I05-01** correo de bienvenida sin Redis | **SIGUE ABIERTO — pendiente obligatorio antes del lanzamiento comercial** | I0.6 no lo tocó por mandato explícito de la autorización. La mitigación vigente sigue siendo la misma: fallo visible (HTTP 500), sin cola de reintento ni persistencia del despacho. BH-I05-05 conserva su rango de bloqueante |

| Riesgo nuevo | Descripción verificada | Mitigación vigente | Gate / rol |
|---|---|---|---|
| **R-I06-01** la garantía de unicidad no se aprovisiona sola | `ux_proyectos_usuario_codigo` lo crea el **bootstrap** de Strapi (`strapi/src/index.ts:28`, DDL crudo en `try/catch` que solo avisa). El índice nuevo de I0.6 **no** está ahí: una instancia reconstruida desde cero quedaría sin la restricción y el contenedor arrancaría «sano». Por eso `verify-kh13-staging.mjs` existe y se niega a adivinar su contenedor | Aplicado manualmente en las bases existentes (producción y laboratorio), con artefacto versionado `scripts/kh1406-unicidad-proyecto-ruta.sql` no idempotente a propósito. **Añadirlo al bootstrap es modificación del aprovisionamiento y no se aplicó: pendiente de aprobación** | Antes de I1 / Dominio + Técnica (BH-I06-02) |
| **R-I06-02** los verificadores de staging no cubren este host | Los `scripts/verify-kh*-staging.mjs` escriben datos reales y piden prerequisitos que no existen aquí (`STAGING_STRAPI_TOKEN`, `OPERATOR_USERS`, sink n8n, slugs de producción). Medido: `kh01/kh03/kh09` abortan por token, `kh04` llega a `loginOperator` y devuelve `401`, `kh13` se niega por política, `live-reservas-wompi` exige pasarela sandbox. **Ausencia de ejecución ≠ verificación**: leer esta fila como «staging validado» sería falso verde (PMR-02) | La capa de estudiante se verificó en el laboratorio kh11-staging (9/9 navegador); la de unicidad, con controles SQL propios sobre esquema real. Queda **BH-I06-01** para el ciclo de staging real | GI2 / despliegue staging · Operación + QA |

**Decisiones tomadas dentro de I0.6, con su autor:** (1) modelo de unicidad = código derivado **+**
índice único aplicado ahora —promotor, «A + B aplicada ahora»; (2) integración = merge a `main` local y
publicar **solo ramas** —promotor; (3) `staging.sh` acepta `rg` **o** `grep` como fallback, porque el
laboratorio no puede exigir una herramienta opcional (`294f88d`) —Técnica, dentro del alcance.

**Lección operativa, no riesgo:** la segunda corrida del contenedor abortó 22 pruebas porque
`assertDistFresco` detectó `dist/server` más viejo que `src`. Fue correcto: un proceso del servidor de
IDE había reescrito los 10 archivos del diff con contenido **byte-idéntico** (verificado por `git
status` vacío y SHA-256 cruzados), y el guardatiempo no distingue «tocado» de «cambiado». Consecuencia
normativa para I1: **reconstruir `dist` inmediatamente antes de toda corrida que lo consuma**.
