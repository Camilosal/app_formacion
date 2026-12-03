# Pruebas, estandarización y contribución

<cite>
**Archivos referenciados en este documento**
- [package.json](file://package.json)
- [kh-domain-core.test.mjs](file://tests/kh-domain-core.test.mjs)
- [downloads-acl.test.mjs](file://tests/downloads-acl.test.mjs)
- [evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs)
- [hmac.test.mjs](file://tests/hmac.test.mjs)
- [private-storage.test.mjs](file://tests/private-storage.test.mjs)
- [portal-auth.test.mjs](file://tests/portal-auth.test.mjs)
- [verify-kh01-staging.mjs](file://scripts/verify-kh01-staging.mjs)
- [verify-kh09-staging.mjs](file://scripts/verify-kh09-staging.mjs)
- [CONTRATOS-API-VIGENTES.md](file://docs/kh-00/CONTRATOS-API-VIGENTES.md)
- [PLAN-MAESTRO.md](file://docs/kh-00/PLAN-MAESTRO.md)
- [ROADMAP.md](file://docs/kh-00/ROADMAP.md)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto y dónde viven las pruebas](#estructura-del-proyecto-y-dónde-viven-las-pruebas)
3. [Ejecutor nativo de Node y límites de `npm test`](#ejecutor-nativo-de-node-y-limites-de-npm-test)
4. [Pruebas unitarias obligatorias por núcleo](#pruebas-unitarias-obligatorias-por-núcleo)
5. [Scripts `verify-khNN-staging.mjs` como gate de salida](#scripts-verify-khnn-stagingmjs-como-gate-de-salida)
6. [Contratos API que deben validarse antes de abrir un pull request](#contratos-api-que-deben-validarse-antes-de-abrir-un-pull-request)
7. [Estándares mínimos para contribuir](#estándares-mínimos-para-contribuir)
8. [Revisión de código, estilo de commits y resolución de conflictos](#revisión-de-código-estilo-de-commits-y-resolución-de-conflictos)
9. [Alineación con `PLAN-MAESTRO.md` y `ROADMAP.md`](#alineación-con-plan-maestromd-y-roadmapmd)
10. [Diagrama de flujo de entrega](#diagrama-de-flujo-de-entrega)
11. [Checklist de entrega](#checklist-de-entrega)
12. [Conclusión](#conclusión)

## Introducción

Este documento describe cómo probar, estandarizar y contribuir al proyecto sin inventar herramientas que no existen. El sistema está compuesto por dos entornos separados: un BFF Astro 7 en SSR detrás de Nginx y un Strapi 5 sobre PostgreSQL; no deben tratarse como una única aplicación monolítica. Las pruebas locales se ejecutan con el runner nativo de Node, mientras que los scripts `scripts/verify-khNN-staging.mjs` son verificadores de evidencia contra el entorno de staging y actúan como puerta de salida por incremento KH-01 a KH-09.

El objetivo es que cualquier persona pueda entender qué debe pasar antes de abrir un pull request, qué prueba corresponde a cada núcleo y por qué los scripts de staging no sustituyen a las pruebas unitarias.

## Estructura del proyecto y dónde viven las pruebas

Las pruebas unitarias están centralizadas en `tests/`. Cada archivo `.test.mjs` importa la implementación desde `src/lib/*.mjs` o `src/lib/*.ts` y usa `node:test` junto con `node:assert/strict`. No hay carpetas internas por capa ni archivos de configuración de Jest, Vitest, Mocha, Playwright o cobertura.

Los núcleos más relevantes para esta guía son:

| Núcleo | Implementación | Prueba asociada | Responsabilidad principal |
|---|---|---|---|
| Dominio y versiones | `src/lib/kh-domain-core.mjs` | `tests/kh-domain-core.test.mjs` | Alcance de versión, deduplicación, relaciones y elegibilidad comercial. |
| ACL de descargas | `src/lib/downloads-acl.mjs` | `tests/downloads-acl.test.mjs` | Autorización por matrícula activa o completada. |
| ACL de evidencias | `src/lib/evidencias-acl.mjs` | `tests/evidencias-acl.test.mjs` | Titularidad, rol de operador, marca y programa. |
| Firma HMAC | `src/lib/hmac.mjs` | `tests/hmac.test.mjs` | Petición canónica, SSO, expiración y sanitización de redirección. |
| Almacenamiento privado | `src/lib/private-storage.mjs` | `tests/private-storage.test.mjs` | Escritura segura, MIME, SHA-256 y bloqueo de path traversal. |
| Autenticación de portal | `src/lib/portal-auth.ts` | `tests/portal-auth.test.mjs` | Magic Link de un solo uso y detección de replay SSO. |

```mermaid
flowchart LR
Tests["tests/*.test.mjs"] --> Domain["kh-domain-core.mjs"]
Tests --> Downloads["downloads-acl.mjs"]
Tests --> Evidencias["evidencias-acl.mjs"]
Tests --> Hmac["hmac.mjs"]
Tests --> Storage["private-storage.mjs"]
Tests --> Auth["portal-auth.ts"]
Staging["scripts/verify-khNN-staging.mjs"] --> App["BFF Astro SSR"]
Staging --> Strapi["Strapi v5"]
Staging --> Private["/app/private-files"]
```

**Fuentes del diagrama**
- [package.json:6-13](file://package.json#L6-L13)
- [kh-domain-core.test.mjs:1-10](file://tests/kh-domain-core.test.mjs#L1-L10)
- [downloads-acl.test.mjs:1-4](file://tests/downloads-acl.test.mjs#L1-L4)
- [evidencias-acl.test.mjs:1-4](file://tests/evidencias-acl.test.mjs#L1-L4)
- [hmac.test.mjs:1-9](file://tests/hmac.test.mjs#L1-L9)
- [private-storage.test.mjs:1-11](file://tests/private-storage.test.mjs#L1-L11)
- [portal-auth.test.mjs:1-8](file://tests/portal-auth.test.mjs#L1-L8)
- [verify-kh01-staging.mjs:1-38](file://scripts/verify-kh01-staging.mjs#L1-L38)
- [verify-kh09-staging.mjs:1-35](file://scripts/verify-kh09-staging.mjs#L1-L35)

**Fuentes de la sección**
- [package.json:1-40](file://package.json#L1-L40)
- [kh-domain-core.test.mjs:1-136](file://tests/kh-domain-core.test.mjs#L1-L136)
- [downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)
- [evidencias-acl.test.mjs:1-85](file://tests/evidencias-acl.test.mjs#L1-L85)
- [hmac.test.mjs:1-98](file://tests/hmac.test.mjs#L1-L98)
- [private-storage.test.mjs:1-69](file://tests/private-storage.test.mjs#L1-L69)
- [portal-auth.test.mjs:1-126](file://tests/portal-auth.test.mjs#L1-L126)

## Ejecutor nativo de Node y límites de `npm test`

El script de prueba es explícito: `npm test` ejecuta `node --test tests/*.test.mjs`. Esto significa:

- El ejecutor es el runner nativo de Node.
- No hay framework externo instalado para pruebas.
- No hay configuración de cobertura.
- No hay reporte automático de porcentaje de líneas cubiertas.
- La responsabilidad de medir cobertura recae en quien ejecute la suite, no en el repositorio.

Esto tiene consecuencias prácticas importantes. Un pull request puede aprobar `npm test` localmente y aun así cubrir poco código nuevo. Por eso este documento exige cobertura mínima de la ruta o núcleo afectado como requisito de revisión, no como promesa automática del comando.

También es relevante que `package.json` declara `engines.node >= 26.0.0`. Las pruebas deben ejecutarse en un entorno compatible con esa restricción, preferiblemente en contenedor `node:26-alpine`, tal como lo indica la estrategia de pruebas del plan maestro.

**Fuentes de la sección**
- [package.json:6-13](file://package.json#L6-L13)
- [package.json:36-38](file://package.json#L36-L38)
- [PLAN-MAESTRO.md:254-257](file://docs/kh-00/PLAN-MAESTRO.md#L254-L257)

## Pruebas unitarias obligatorias por núcleo

### Núcleo de dominio `kh-domain-core`

La prueba verifica políticas de versión, alcance semver, deduplicación por origen y recurso, prevención de ciclos y autorreferencias en relaciones, y evaluación de elegibilidad comercial. Los casos incluyen versiones iniciales, minor updates, fixed version, time boxed, estados archivados y recursos sin activos privados reales.

Antes de modificar `src/lib/kh-domain-core.mjs`, la prueba debe seguir aprobando y debe añadir casos cuando cambie alguna política de acceso, scope de versión o regla de elegibilidad.

**Fuentes de la sección**
- [kh-domain-core.test.mjs:1-136](file://tests/kh-domain-core.test.mjs#L1-L136)

### ACL de descargas

La prueba cubre el caso público, la matrícula nula, pendiente de pago, revocada, expirada, activa y completada. Es la verificación mínima de que un recurso protegido no se descarga sin autorización válida.

Si se modifica `src/lib/downloads-acl.mjs`, debe mantenerse al menos este conjunto de estados de matrícula y el comportamiento público versus protegido.

**Fuentes de la sección**
- [downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)

### ACL de evidencias

Esta prueba es crítica porque toca seguridad sensible. Verifica:

- Ausencia de sesión devuelve `401`.
- El estudiante titular obtiene acceso.
- Otro estudiante recibe `403`.
- Un operador sin permiso de revisión recibe `403`.
- Un revisor de otra marca recibe `403`.
- Un revisor dentro de la marca o programa autorizado obtiene acceso.
- Un superadministrador con permisos adecuados obtiene acceso.

Cualquier cambio en `src/lib/evidencias-acl.mjs` debe preservar estos escenarios y documentar si se añade un nuevo rol, marca o criterio de programa.

**Fuentes de la sección**
- [evidencias-acl.test.mjs:1-85](file://tests/evidencias-acl.test.mjs#L1-L85)

### Firma HMAC

La prueba cubre firma y verificación de petición canónica, rechazo por cuerpo alterado, expiración temporal, token SSO con expiración corta y sanitización de rutas de redirección. Es especialmente importante porque integra servicios externos y controla sesiones.

No se deben cambiar las variables de entorno secretas en las pruebas; los valores usados aquí son ejemplos locales. En producción, las claves provienen del entorno configurado.

**Fuentes de la sección**
- [hmac.test.mjs:1-98](file://tests/hmac.test.mjs#L1-L98)

### Almacenamiento privado

La prueba escribe archivos temporales, valida rutas privadas, MIME, SHA-256, lectura segura, path traversal, archivos inexistentes y enlaces simbólicos fuera del directorio base. Este es uno de los casos donde una regresión podría exponer contenido sensible.

Si se cambia `src/lib/private-storage.mjs`, debe conservarse el bloqueo de rutas inseguras y la respuesta adecuada ante archivos faltantes.

**Fuentes de la sección**
- [private-storage.test.mjs:1-69](file://tests/private-storage.test.mjs#L1-L69)

### Autenticación de portal

La prueba inyecta un Redis falso, crea un servidor HTTP simulado para Strapi, carga módulos mediante Vite en modo SSR y verifica:

- Magic Link de un solo uso.
- Reutilización rechazada con razón explícita.
- Inicio SSO firmado.
- Detección de replay del mismo payload SSO.

Es la prueba más dependiente del entorno, pero sigue siendo unitaria/integradora local porque no requiere el entorno de staging real.

**Fuentes de la sección**
- [portal-auth.test.mjs:1-126](file://tests/portal-auth.test.mjs#L1-L126)

## Scripts `verify-khNN-staging.mjs` como gate de salida

Los scripts `scripts/verify-khNN-staging.mjs` no son pruebas unitarias. Son verificadores de evidencia por incremento KH-01 a KH-09 que interactúan con el entorno de staging. Sus responsabilidades típicas incluyen:

- Cargar credenciales desde un archivo de entorno de staging.
- Autenticar operadores y estudiantes vía SSO firmado.
- Crear datos sintéticos en Strapi.
- Subir recursos y evidencias.
- Comprobar que nada se escribe en `/public/uploads`.
- Validar respuestas `401`, `403` y `200` en rutas protegidas.
- Verificar integridad `sha256` de archivos descargados.
- Comprobar perímetro Nginx, meta `noindex` y navegación operativa.
- Capturar capturas de interfaz con Chromium cuando el incremento lo requiere.

Por ejemplo, `scripts/verify-kh01-staging.mjs` verifica health, SMTP aislado, almacenamiento privado, ACL de descargas, ACL granular de evidencias, revisión por marca y perímetro Nginx. `scripts/verify-kh09-staging.mjs` añade aliados curados, licencias institucionales, comunidad moderada, RAG pre-filtrado, Open Badges 3.0 y capturas UI con Playwright.

Su valor es demostrar que el sistema completo funciona en staging. Su riesgo es confundirse con regresión local. Por eso:

- `npm test` valida lógica local.
- `scripts/verify-khNN-staging.mjs` valida evidencia de salida por incremento.
- Ninguno sustituye al otro.

```mermaid
sequenceDiagram
participant Dev as "Desarrollador"
participant Unit as "npm test"
participant Gate as "verify-khNN-staging.mjs"
participant App as "BFF Astro SSR"
participant Strapi as "Strapi v5"
participant Storage as "/app/private-files"
Dev->>Unit : "Ejecutar pruebas unitarias"
Unit-->>Dev : "Casos locales verdes"
Dev->>Gate : "Ejecutar verificador de staging"
Gate->>App : "Login, subida, descargas y consultas"
App->>Strapi : "Crear datos sintéticos"
Strapi-->>App : "Documentos y metadatos"
App->>Storage : "Escritura privada"
Storage-->>App : "Rutas seguras"
App-->>Gate : "Respuestas 401, 403 y 200"
Gate-->>Dev : "Informe de evidencia de salida"
```

**Fuentes del diagrama**
- [verify-kh01-staging.mjs:1-38](file://scripts/verify-kh01-staging.mjs#L1-L38)
- [verify-kh01-staging.mjs:243-370](file://scripts/verify-kh01-staging.mjs#L243-L370)
- [verify-kh01-staging.mjs:372-484](file://scripts/verify-kh01-staging.mjs#L372-L484)
- [verify-kh09-staging.mjs:1-35](file://scripts/verify-kh09-staging.mjs#L1-L35)
- [verify-kh09-staging.mjs:156-376](file://scripts/verify-kh09-staging.mjs#L156-L376)
- [verify-kh09-staging.mjs:378-707](file://scripts/verify-kh09-staging.mjs#L378-L707)

**Fuentes de la sección**
- [verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)
- [verify-kh09-staging.mjs:1-714](file://scripts/verify-kh09-staging.mjs#L1-L714)

## Contratos API que deben validarse antes de abrir un pull request

El contrato vigente es `docs/kh-00/CONTRATOS-API-VIGENTES.md`. Antes de abrir un pull request, debes revisar los cambios técnicos contra este documento, no contra suposiciones locales.

Los puntos más sensibles son:

| Contrato | Riesgo si cambia sin actualizar contrato |
|---|---|
| Formato JSON y error estándar | Consumidores actuales reciben estructuras inesperadas. |
| Identidad en sesión | `subjectKey`, `reservasUserId`, `reservasClienteId` e `email` dejan de resolverse correctamente. |
| Firma HMAC canónica | Integraciones externas rechazan peticiones o aceptan payloads vencidos. |
| Catálogo público y `release_readiness` | Frontends muestran botones activos para recursos no elegibles. |
| Descarga segura de activos | Se exponen rutas físicas o se niega acceso histórico válido. |
| Evidencias estudiantiles (`AJ-10`) | Filtración cruzada entre estudiantes, marcas u operadores. |
| Outbox durable y eventos fuera de orden | Pérdida o duplicación de concesiones tras fallos. |

En particular, la regla `AJ-10` exige que la sesión de operador no otorgue acceso indiscriminado a evidencias. Cualquier cambio en autenticación, ACL o endpoints de evidencias debe volver a validar ese contrato.

**Fuentes de la sección**
- [CONTRATOS-API-VIGENTES.md:1-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L1-L98)

## Estándares mínimos para contribuir

Un pull request debe cumplir estos requisitos antes de recibir revisión final:

1. **Prueba relevante añadida o actualizada.** Si el cambio afecta `src/lib/kh-domain-core.mjs`, debe tocar `tests/kh-domain-core.test.mjs`. Si afecta `src/lib/evidencias-acl.mjs`, debe tocar `tests/evidencias-acl.test.mjs`.
2. **Nombres consistentes.** Usa nombres descriptivos en español para casos de prueba y mensajes de aserción. Evita `test('ok')`, `test('caso 1')` o nombres genéricos.
3. **Cobertura mínima de la ruta o núcleo afectado.** `npm test` no mide cobertura automáticamente; el autor debe confirmar que la nueva rama crítica está cubierta.
4. **Revisión de contratos vigentes.** Si el cambio toca una API pública, integración HMAC, identidad, descarga o evidencias, debe compararse con `docs/kh-00/CONTRATOS-API-VIGENTES.md`.
5. **Sin secretos en el repositorio.** Las claves HMAC, tokens de Strapi y secretos SSO deben provenir del entorno, nunca codificarse en pruebas.
6. **Scripts de staging como gate de salida, no como sustituto.** Si el incremento lo requiere, ejecuta `scripts/verify-khNN-staging.mjs` contra staging y adjunta su informe.
7. **Entorno compatible.** Node 26 Active LTS según `engines.node`. Preferiblemente ejecución en contenedor con dependencias reales.

### Ejemplo concreto de estructura de prueba

Una prueba unitaria debe seguir este patrón implícito en los archivos existentes:

- Importar `assert` desde `node:assert/strict`.
- Importar `test` desde `node:test`.
- Importar únicamente la función o módulo bajo prueba desde `src/lib`.
- Nombrar el caso con referencia a la regla o invariantes, por ejemplo `evaluateVersionAccess cumple AJ-07 en semver, archivada, expirada y time_boxed`.
- Aserciones directas sobre resultados esperados.
- Limpieza explícita cuando se crean archivos temporales o servidores falsos.

Este patrón ya aparece en `tests/kh-domain-core.test.mjs`, `tests/private-storage.test.mjs` y `tests/portal-auth.test.mjs`.

**Fuentes de la sección**
- [kh-domain-core.test.mjs:1-136](file://tests/kh-domain-core.test.mjs#L1-L136)
- [private-storage.test.mjs:1-69](file://tests/private-storage.test.mjs#L1-L69)
- [portal-auth.test.mjs:1-126](file://tests/portal-auth.test.mjs#L1-L126)
- [CONTRATOS-API-VIGENTES.md:1-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L1-L98)

## Revisión de código, estilo de commits y resolución de conflictos

### Revisión de código

Un reviewer debe verificar:

- ¿Existe una prueba relevante para el cambio?
- ¿Se mantiene el contrato expuesto en `CONTRATOS-API-VIGENTES.md`?
- ¿Las rutas protegidas siguen devolviendo `401` o `403` cuando corresponden?
- ¿Las evidencias respetan `AJ-10`?
- ¿Los secretos permanecen en variables de entorno?
- ¿Los scripts de staging siguen siendo verificaciones de evidencia y no pruebas unitarias disfrazadas?
- ¿El cambio respeta la separación entre BFF Astro SSR y Strapi?

### Estilo de commits

Los commits deben ser accionables y rastreables:

- Indicar el núcleo o endpoint afectado.
- Indicar la prueba añadida o modificada.
- Indicar si se actualiza un contrato.
- Indicar si se requiere ejecución de `verify-khNN-staging.mjs`.
- Evitar mensajes vacíos como `fix`, `update` o `wip`.

### Resolución de conflictos entre ramas

Cuando haya conflicto entre ramas:

1. Priorizar la documentación normativa: `docs/kh-00/CONTRATOS-API-VIGENTES.md`, `PLAN-MAESTRO.md` y `ROADMAP.md`.
2. Resolver primero contratos expuestos.
3. Resolver después pruebas unitarias.
4. Resolver finalmente lógica interna.
5. Volver a ejecutar `npm test`.
6. Si el incremento lo requiere, volver a ejecutar el verificador de staging correspondiente.
7. Registrar en el pull request qué contrato, prueba y verificación cambiaron.

**Fuentes de la sección**
- [CONTRATOS-API-VIGENTES.md:1-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L1-L98)
- [PLAN-MAESTRO.md:254-257](file://docs/kh-00/PLAN-MAESTRO.md#L254-L257)

## Alineación con `PLAN-MAESTRO.md` y `ROADMAP.md`

`docs/kh-00/PLAN-MAESTRO.md` es la fuente canónica de evolución, arquitectura, modelo de dominio, seguridad y estrategia de pruebas. `docs/kh-00/ROADMAP.md` reconcilia fases, épicas KH-00 a KH-09, gates escalonados y criterios de salida.

Al hacer un cambio técnico, debes responder tres preguntas:

1. ¿Qué épica o gate KH-NN toca este cambio?
2. ¿Qué contrato de `CONTRATOS-API-VIGENTES.md` cambia?
3. ¿Qué prueba o verificación de staging debe aprobarse antes de avanzar al siguiente gate?

El plan maestro también establece que la suite original de pruebas constituye el mínimo de regresión y que cada épica exige aprobar esos casos base más las pruebas nuevas de su alcance. Eso refuerza la regla de cobertura mínima por núcleo afectado.

El roadmap define que los gates son escalonados y que ninguna aprobación de staging autoriza producción. Por tanto, un pull request verde en staging no es suficiente para publicar; debe incluir evidencias de pruebas, informe de cambios, riesgos residuales y plan de reversión.

```mermaid
flowchart TD
Cambio["Cambio técnico"] --> Épica["¿Pertenece a qué épica KH-NN?"]
Épica --> Contrato["¿Cambia contrato vigente?"]
Contrato --> Prueba["¿Prueba unitaria relevante existe?"]
Prueba --> Cobertura["¿Cubre la ruta o núcleo afectado?"]
Cobertura --> Staging["¿Verificador de staging aplica?"]
Staging --> Gate["¿Cumple gate de entrada o salida?"]
Gate --> Producción["Autorización independiente de producción"]
```

**Fuentes del diagrama**
- [PLAN-MAESTRO.md:249-257](file://docs/kh-00/PLAN-MAESTRO.md#L249-L257)
- [ROADMAP.md:7-34](file://docs/kh-00/ROADMAP.md#L7-L34)
- [ROADMAP.md:58-69](file://docs/kh-00/ROADMAP.md#L58-L69)

**Fuentes de la sección**
- [PLAN-MAESTRO.md:1-260](file://docs/kh-00/PLAN-MAESTRO.md#L1-L260)
- [ROADMAP.md:1-69](file://docs/kh-00/ROADMAP.md#L1-L69)

## Diagrama de flujo de entrega

```mermaid
flowchart TD
Inicio["Pull request"] --> Local["npm test en Node 26"]
Local --> UnitOk{"Pruebas unitarias verdes?"}
UnitOk --> |No| Corrección["Corregir lógica o prueba"]
Corrección --> Local
UnitOk --> |Sí| Contrato["Revisar CONTRATOS-API-VIGENTES.md"]
Contrato --> ContratoOk{"Contrato intacto o actualizado?"}
ContratoOk --> |No| Actualizar["Actualizar contrato y pruebas"]
Actualizar --> Contrato
ContratoOk --> |Sí| Staging{"¿Incremento KH-NN requiere verificación?"}
Staging --> |No| Revisión["Revisión de código"]
Staging --> |Sí| Verify["Ejecutar verify-khNN-staging.mjs"]
Verify --> VerifyOk{"Evidencia de salida aprobada?"}
VerifyOk --> |No| CorregirStaging["Corregir en staging y revalidar"]
CorregirStaging --> Verify
VerifyOk --> |Sí| Revisión
Revisión --> Merge["Merge con evidencia adjunta"]
```

[Este diagrama muestra un flujo conceptual de entrega y no mapea funciones específicas de un único archivo.]

## Checklist de entrega

Usa esta lista antes de pedir revisión final:

- [ ] `npm test` pasa en Node 26.
- [ ] La prueba relevante fue añadida o actualizada.
- [ ] Los nombres de casos de prueba son descriptivos y consistentes.
- [ ] La ruta o núcleo afectado tiene cobertura mínima justificada.
- [ ] Los contratos expuestos fueron comparados con `docs/kh-00/CONTRATOS-API-VIGENTES.md`.
- [ ] No hay secretos codificados en pruebas.
- [ ] Las evidencias respetan `AJ-10`.
- [ ] Las descargas no exponen rutas físicas.
- [ ] El cambio no mezcla sesión de operador con sesión de estudiante.
- [ ] Si aplica, `scripts/verify-khNN-staging.mjs` pasó contra staging.
- [ ] El informe de verificación de staging está adjunto al pull request.
- [ ] El commit indica núcleo, prueba, contrato y verificación afectados.
- [ ] El cambio está alineado con la épica KH-NN del `ROADMAP.md`.
- [ ] El plan maestro refleja el impacto en pruebas, gates o activos.
- [ ] El plan de reversión está claro si el cambio toca producción futura.

## Conclusión

Las pruebas unitarias protegen la lógica local. Los scripts `verify-khNN-staging.mjs` prueban la evidencia de salida contra staging. Ambos son necesarios, pero cumplen roles distintos. `npm test` no genera cobertura automáticamente, por lo que la responsabilidad de cubrir la ruta o núcleo afectado recae en el autor. Antes de abrir un pull request, la prueba relevante, los nombres consistentes, la cobertura mínima y la revisión del contrato vigente deben estar claros. Cuando el incremento lo requiere, el verificador de staging actúa como gate de salida, no como reemplazo de las pruebas unitarias.