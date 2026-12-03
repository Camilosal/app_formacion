# Gates KH-01 a KH-09: criterios de entrada, salida y evidencias

<cite>
**Archivos Referenciados en Este Documento**
- [GATE-ENTRADA-KH01.md](file://docs/kh-00/GATE-ENTRADA-KH01.md)
- [INDICE-DOCUMENTACION-VIGENTE.md](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md)
- [CONTRATOS-API-VIGENTES.md](file://docs/kh-00/CONTRATOS-API-VIGENTES.md)
- [verify-kh01-staging.mjs](file://scripts/verify-kh01-staging.mjs)
- [verify-kh09-staging.mjs](file://scripts/verify-kh09-staging.mjs)
- [package.json](file://package.json)
- [GATE-KH-01-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md)
- [GATE-KH-02-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-02-EVIDENCIAS.md)
- [GATE-KH-03-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md)
- [GATE-KH-04-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md)
- [GATE-KH-05-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md)
- [GATE-KH-06-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md)
- [GATE-KH-07-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md)
- [GATE-KH-08-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md)
- [GATE-KH-09-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md)
</cite>

## Tabla de Contenidos
1. [Introducción](#introducción)
2. [Estructura del Proyecto](#estructura-del-proyecto)
3. [Componentes Clave](#componentes-clave)
4. [Vista General de la Arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis Detallado por Gate](#análisis-detallado-por-gate)
6. [Análisis de Dependencias](#análisis-de-dependencias)
7. [Consideraciones de Rendimiento](#consideraciones-de-rendimiento)
8. [Guía de Solución de Problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe los gates **KH-01 a KH-09** como controles obligatorios de entrada y salida hacia producción para el sistema de formación. El objetivo es explicar cómo cada gate define requisitos mínimos, pruebas, seguridad, gobernanza, contrato API y operación antes de aprobar un incremento, y cómo se vinculan con las evidencias reales del repositorio.

Los puntos centrales son:

- `docs/kh-00/GATE-ENTRADA-KH01.md` actúa como punto de partida normativo para iniciar la épica `KH-01` en staging.
- Cada `docs/kh-00/GATE-KH-NN-EVIDENCIAS.md` documenta qué se validó, contra qué entorno y con qué veredicto.
- Los scripts `scripts/verify-khNN-staging.mjs` son **herramientas de gate de salida contra staging**, no tests unitarios convencionales.
- `npm test` ejecuta `node --test tests/*.test.mjs` con el runner nativo de Node; no hay framework de testing adicional ni configuración de cobertura declarada.
- Las evidencias reales están distribuidas entre:
  - Pruebas unitarias en `tests/`.
  - Verificadores E2E en `scripts/`.
  - Contratos técnicos en `docs/kh-00/CONTRATOS-API-VIGENTES.md`.
  - Decisiones y ADRs en `docs/kh-00/adr/` y `docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md`.

Un gate fallido no es solo un error de prueba: indica que falta evidencia sobre seguridad, contrato, gobernanza, operación o aislamiento del entorno. Un PR para aprobación debe actualizar ADRs, índice documental, pruebas, verificador de gate y evidencia de gobernanza según corresponda al alcance del incremento.

## Estructura del Proyecto

El proyecto organiza la documentación normativa en `docs/kh-00/`, implementa lógica en `src/lib/`, expone endpoints en `src/pages/api/`, mantiene pruebas en `tests/` y herramientas de gate en `scripts/`. La jerarquía documental vigente está definida en `docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md`, que establece precedencia entre decisiones aprobadas, ADRs vigentes, Plan Maestro, contratos técnicos, roadmap/backlog y documentación histórica.

```mermaid
graph TB
subgraph "Documentación Normativa"
GATE_ENTRADA["GATE-ENTRADA-KH01.md"]
INDICE["INDICE-DOCUMENTACION-VIGENTE.md"]
CONTRATOS["CONTRATOS-API-VIGENTES.md"]
ADRS["docs/kh-00/adr/"]
EVIDENCIAS["docs/kh-00/GATE-KH-NN-EVIDENCIAS.md"]
end
subgraph "Código Fuente"
SRC_LIB["src/lib/"]
SRC_API["src/pages/api/"]
TESTS["tests/*.test.mjs"]
SCRIPTS["scripts/verify-khNN-staging.mjs"]
end
GATE_ENTRADA --> EVIDENCIAS
INDICE --> EVIDENCIAS
CONTRATOS --> EVIDENCIAS
ADRS --> EVIDENCIAS
SRC_LIB --> TESTS
SRC_API --> SCRIPTS
TESTS --> EVIDENCIAS
SCRIPTS --> EVIDENCIAS
```

**Fuentes del diagrama**
- [GATE-ENTRADA-KH01.md:1-40](file://docs/kh-00/GATE-ENTRADA-KH01.md#L1-L40)
- [INDICE-DOCUMENTACION-VIGENTE.md:1-62](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L1-L62)
- [CONTRATOS-API-VIGENTES.md:1-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L1-L98)

**Fuentes de sección**
- [GATE-ENTRADA-KH01.md:1-40](file://docs/kh-00/GATE-ENTRADA-KH01.md#L1-L40)
- [INDICE-DOCUMENTACION-VIGENTE.md:1-62](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L1-L62)

## Componentes Clave

### Gate de Entrada KH-01

`GATE-ENTRADA-KH01.md` declara que el estado actual es **APROBADO PARA STAGING (2026-11-28 — NO autoriza producción)** y clasifica el documento como `APTO — GATE ENTRADA VERIFICADO (SOLO STAGING)`. Define requisitos obligatorios para abrir `KH-01`, incluyendo autorizaciones de infraestructura, seguridad, runtime Node 26, ADRs aprobados y restricciones activas hasta cierre de `GATE-KH-01`.

El orden obligatorio una vez aprobado es:

1. `KH-01.4`: provisionar `formacion_staging` aislado sobre Node.js 26 Active LTS, validar aislamiento, backups y regresión mínima.
2. `KH-01.1`: montar `/app/private-files` y validar lectura segura.
3. `KH-01.2`: cerrar bypass ACL de `/uploads` moviendo cargas al almacenamiento privado.
4. `KH-01.3`: mover evidencias estudiantiles al almacenamiento privado y crear endpoint protegido con control por titularidad, rol y marca.
5. `KH-01.5`: endurecer perímetro Nginx, retirar enlace público a `/admin` y activar token granular Strapi.
6. Emitir informe de evidencias completo.

Las restricciones activas prohíben iniciar `KH-02`, modificar esquemas Strapi en producción, habilitar nuevas adquisiciones comerciales sin autorización y desplegar cambios de `KH-01` a producción sin autorización separada.

**Fuentes de sección**
- [GATE-ENTRADA-KH01.md:1-40](file://docs/kh-00/GATE-ENTRADA-KH01.md#L1-L40)

### Scripts de Verificación Staging

Los scripts `scripts/verify-khNN-staging.mjs` son verificadores de evidencia por incremento. Por ejemplo, `verify-kh01-staging.mjs`:

- Carga variables desde `STAGING_ENV_FILE` o `/tmp/formacion-staging.env`.
- Usa `STAGING_APP_URL`, `STAGING_STRAPI_URL` y `STAGING_SINK_URL`.
- Requiere `STAGING_STRAPI_TOKEN` y `STAGING_RESERVAS_SSO_SECRET`.
- Ejecuta healthchecks, login de operador, SSO de estudiante, subida de recursos privados, verificación de ACL, subida de evidencias, descarga protegida y perímetro Nginx.
- Imprime resultados por grupo y termina con `ALL_E2E_CHECKS_PASSED` cuando todo pasa.

`verify-kh09-staging.mjs` amplía este patrón con autenticación HMAC-SHA256, roles multi-marca, licencias institucionales, comunidad curada, Open Badges 3.0, Qdrant RAG prefiltrado y capturas UI con Playwright Chromium.

**Fuentes de sección**
- [verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)
- [verify-kh09-staging.mjs:1-714](file://scripts/verify-kh09-staging.mjs#L1-L714)

### Pruebas Unitarias con Runner Nativo de Node

`package.json` declara `"type": "module"` y el script `"test": "node --test tests/*.test.mjs"`. Esto significa que `npm test` invoca directamente el runner nativo de Node sobre los archivos `.test.mjs` en `tests/`. No hay framework de testing adicional ni configuración de coverage declarada en el archivo analizado.

**Fuentes de sección**
- [package.json:1-40](file://package.json#L1-L40)

## Vista General de la Arquitectura

Los gates KH-01 a KH-09 forman una cadena progresiva donde cada gate depende de evidencias previas y no autoriza producción por sí solo. La siguiente secuencia muestra cómo un incremento avanza desde código local hasta evidencia aprobada en staging.

```mermaid
sequenceDiagram
participant Dev as "Desarrollador"
participant Tests as "Pruebas Unitarias<br/>tests/*.test.mjs"
participant Gate as "Verificador Staging<br/>scripts/verify-khNN-staging.mjs"
participant Docs as "Evidencias<br/>docs/kh-00/GATE-KH-NN-EVIDENCIAS.md"
participant Prod as "Producción"
Dev->>Tests : npm test
Tests-->>Dev : Resultados unitarios
Dev->>Gate : node scripts/verify-khNN-staging.mjs
Gate->>Gate : Health, login, SSO, ACL, descargas, perímetro
Gate-->>Dev : PASS / FAIL por grupo
Dev->>Docs : Actualizar evidencia y veredicto
Docs-->>Prod : Solo tras autorización AJ-05
```

**Fuentes del diagrama**
- [package.json:6-13](file://package.json#L6-L13)
- [verify-kh01-staging.mjs:201-485](file://scripts/verify-kh01-staging.mjs#L201-L485)
- [GATE-KH-01-EVIDENCIAS.md:1-75](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md#L1-L75)

## Análisis Detallado por Gate

### Gate KH-01: Almacenamiento Privado, ACL y Perímetro

`GATE-KH-01-EVIDENCIAS.md` cierra `KH-01` con veredicto **APROBADO EN STAGING**. Documenta:

- Stack aislado en `formacion_staging` con Node.js `v26.13.1`.
- Suite unitaria: `36/36` casos aprobados en contenedor Node 26 LTS.
- E2E: `5/5` grupos aprobados mediante `scripts/verify-kh01-staging.mjs`.
- Aislamiento de red/volúmenes, respaldo PostgreSQL, token granular Strapi y producción intacta.
- Riesgos residuales incluyen vulnerabilidades transitivas en dependencias de Strapi y espacio en disco bajo.

El gate cubre almacenamiento privado, cierre de bypass ACL, evidencias privadas con ACL granular y perímetro Nginx.

```mermaid
flowchart TD
Inicio(["Inicio verify-kh01-staging.mjs"]) --> Salud["Healthcheck + SMTP sink"]
Salud --> Semilla["Sembrar entidades sintéticas"]
Semilla --> RecursoPrivado["Subir recurso privado"]
RecursoPrivado --> ACLDescarga["ACL descarga 401/403/200"]
ACLDescarga --> Traversal["Bloqueo path traversal"]
Traversal --> Evidencias["Subir evidencia privada"]
Evidencias --> ACLEvidencias["ACL granular titular/rol/marca"]
ACLEvidencias --> Perimetro["Perímetro Nginx y footer D-07"]
Perimetro --> Resultado(["ALL_E2E_CHECKS_PASSED"])
```

**Fuentes del diagrama**
- [verify-kh01-staging.mjs:201-485](file://scripts/verify-kh01-staging.mjs#L201-L485)

**Fuentes de sección**
- [GATE-KH-01-EVIDENCIAS.md:1-75](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md#L1-L75)
- [verify-kh01-staging.mjs:1-491](file://scripts/verify-kh01-staging.mjs#L1-L491)

### Gate KH-02: Metadatos Pedagógicos, Backfill y Regresión

`GATE-KH-02-EVIDENCIAS.md` cierra `KH-02` con veredicto **APROBADO EN STAGING**. Incluye:

- Auditoría de capacidad del servidor (`194 GB`, `13 GB` libres al inicio).
- Contraste de metadatos pedagógicos `D-PED-02`.
- Suite unitaria consolidada: `43/43` casos aprobados.
- Backfill idempotente sobre `43/43` registros.
- Verificación E2E `KH-02` más regresión integral `KH-01`.
- Producción intacta y riesgos residuales editoriales.

**Fuentes de sección**
- [GATE-KH-02-EVIDENCIAS.md:1-85](file://docs/kh-00/GATE-KH-02-EVIDENCIAS.md#L1-L85)

### Gate KH-03: Comercio, release_readiness y Outbox Durable

`GATE-KH-03-EVIDENCIAS.md` cierra `KH-03` con veredicto **APROBADO EN STAGING CON CONDICIÓN DE CAPACIDAD Y SANDBOX REAL**. Destaca:

- Precondición operativa de auditoría de capacidad.
- Estado honesto de validación con Wompi Sandbox real.
- Transacción `AccessGrant`, identidad e idempotencia dual.
- Comercio, `release_readiness` y endpoints.
- Descarga segura por `assetKey` y biblioteca consolidada.
- Publicación operativa mínima `KH-03.4`.
- Outbox durable P0 en `app_reservas`.
- Pruebas unitarias y E2E en vivo con integración real.

**Fuentes de sección**
- [GATE-KH-03-EVIDENCIAS.md:1-155](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L1-L155)

### Gate KH-04: Catálogo Público, Mi Biblioteca y Colecciones

`GATE-KH-04-EVIDENCIAS.md` diferencia tres niveles:

1. Gate técnico en staging: **IMPLEMENTADO Y VALIDADO EN STAGING**.
2. Validación del piloto con productos reales: pendiente del Frente B.
3. Gate de liberación V1 a producción: **NO AUTORIZADO**.

Incluye marketplace, catálogo público, fichas adaptativas, Mi Biblioteca unificada, colecciones privadas, rutas modificadas, capturas reales, resultados de recorrido vertical y riesgos residuales.

**Fuentes de sección**
- [GATE-KH-04-EVIDENCIAS.md:1-197](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L1-L197)

### Gate KH-05: Studio Modular, Rúbrica LTEM y Certificados Conciliados

`GATE-KH-05-EVIDENCIAS.md` valida exclusivamente en staging:

- Decisiones formalizadas en chat: `D-06` híbrida y `D-PED-04` LTEM.
- Evolución aditiva de esquemas Strapi.
- Núcleo de dominio, certificación y conciliación.
- Studio modular, gestor de recursos/DAG, aula y verificador.
- Conciliación ejecutada en staging e idempotencia.
- Evidencias de pruebas: `58/58` unitarias, `4/4` E2E, regresión `KH-01` `5/5`.
- Riesgo operativo de capacidad de disco y siguiente hito hacia Gate V2.

**Fuentes de sección**
- [GATE-KH-05-EVIDENCIAS.md:1-80](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L1-L80)

### Gate KH-06: EventEdition, Agenda, Check-in QR y Disponibilidad Compartida

`GATE-KH-06-EVIDENCIAS.md` cierra `KH-06` con veredicto **APROBADO EN STAGING**:

- Resumen ejecutivo de funcionalidades.
- Esquemas Strapi v5 y controlador transaccional.
- Motor de eventos, agenda, `.ics` y catálogo.
- APIs y vistas UI en `app_formacion` y `app_reservas`.
- Suite unitaria `62/62`, suite dirigida `8/8`, E2E `4/4` y regresión `KH-01` `5/5`.
- Verificación de producción y almacenamiento.

**Fuentes de sección**
- [GATE-KH-06-EVIDENCIAS.md:1-90](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L1-L90)

### Gate KH-07: Gobernanza Editorial Multi-Marca y Compuerta Pedagógica

`GATE-KH-07-EVIDENCIAS.md` cierra `KH-07` y converge Gate V2 en staging:

- Resumen ejecutivo de gobernanza editorial, compuerta pedagógica de 8 criterios y bitácora append-only.
- Esquemas Strapi v5 y token granarial.
- Motor de gobernanza, 9 roles por marca y auditoría.
- APIs, catálogo público y UI operativa.
- Suite unitaria `66/66`, E2E `4/4` y regresiones completas.
- Verificación de producción, almacenamiento y estado Gate V2.

**Fuentes de sección**
- [GATE-KH-07-EVIDENCIAS.md:1-87](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L1-L87)

### Gate KH-08: Proyectos, Portafolio, xAPI y Ecosistema Multi-App

`GATE-KH-08-EVIDENCIAS.md` cierra técnicamente `KH-08` en staging:

- Esquemas aditivos Strapi v5 e identidad de token.
- Laboratorio de proyectos 30/60/90, LTEM y recomendador.
- Portafolio abierto consentido, revisión entre pares y telemetría `xAPI-ready`.
- Contratos ecosistema multi-app y estaciones QR.
- Decisiones pedagógicas y arquitectónicas `ADR-006`.
- Evidencias de pruebas, builds y UI.
- Aislamiento de producción, capacidad y siguiente paso `KH-09`.

**Fuentes de sección**
- [GATE-KH-08-EVIDENCIAS.md:1-64](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md#L1-L64)

### Gate KH-09: Aliados, Comunidad, Open Badges y RAG

`GATE-KH-09-EVIDENCIAS.md` cierra `KH-09` y Gate V3 en staging:

- Esquemas Strapi v5, índices y token staging.
- Red de aliados multi-marca, SSO, liquidaciones unificadas y licencias institucionales.
- Comunidad curada `90-9-1` y White Hat.
- Open Badges 3.0, Qdrant RAG prefiltrado y Home Assistant solo lectura.
- Evidencias de pruebas, Qdrant, staging E2E y UI.
- Aislamiento de producción y estado del servidor.

**Fuentes de sección**
- [GATE-KH-09-EVIDENCIAS.md:1-62](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L1-L62)

## Análisis de Dependencias

Los gates dependen de capas documentales y técnicas:

- `GATE-ENTRADA-KH01.md` habilita el inicio de `KH-01` en staging.
- `INDICE-DOCUMENTACION-VIGENTE.md` establece precedencia documental.
- `CONTRATOS-API-VIGENTES.md` fija contratos transversales, seguridad HMAC, `release_readiness` y protección granular de evidencias.
- Cada `GATE-KH-NN-EVIDENCIAS.md` referencia pruebas unitarias, verificadores E2E y regresiones previas.
- `scripts/verify-khNN-staging.mjs` depende de variables de entorno, tokens Strapi, secretos SSO y servicios de staging.

```mermaid
graph LR
ENTRADA["GATE-ENTRADA-KH01.md"] --> KH01["GATE-KH-01-EVIDENCIAS.md"]
KH01 --> KH02["GATE-KH-02-EVIDENCIAS.md"]
KH02 --> KH03["GATE-KH-03-EVIDENCIAS.md"]
KH03 --> KH04["GATE-KH-04-EVIDENCIAS.md"]
KH04 --> KH05["GATE-KH-05-EVIDENCIAS.md"]
KH05 --> KH06["GATE-KH-06-EVIDENCIAS.md"]
KH06 --> KH07["GATE-KH-07-EVIDENCIAS.md"]
KH07 --> KH08["GATE-KH-08-EVIDENCIAS.md"]
KH08 --> KH09["GATE-KH-09-EVIDENCIAS.md"]
CONTRATO["CONTRATOS-API-VIGENTES.md"] --> KH01
CONTRATO --> KH03
CONTRATO --> KH04
INDICE["INDICE-DOCUMENTACION-VIGENTE.md"] --> ENTRADA
```

**Fuentes del diagrama**
- [GATE-ENTRADA-KH01.md:1-40](file://docs/kh-00/GATE-ENTRADA-KH01.md#L1-L40)
- [INDICE-DOCUMENTACION-VIGENTE.md:1-62](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L1-L62)
- [CONTRATOS-API-VIGENTES.md:1-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L1-L98)

**Fuentes de sección**
- [GATE-ENTRADA-KH01.md:1-40](file://docs/kh-00/GATE-ENTRADA-KH01.md#L1-L40)
- [INDICE-DOCUMENTACION-VIGENTE.md:1-62](file://docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md#L1-L62)
- [CONTRATOS-API-VIGENTES.md:1-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L1-L98)

## Consideraciones de Rendimiento

Los informes de cierre repiten indicadores operativos relevantes para la promoción:

- Capacidad de disco en `/dev/sda1` (`194 GB`) con márgenes críticos entre `5 GB` y `23 GB` libres según el gate.
- Builds incrementales vs reconstrucciones completas.
- Contenedores saludables y tiempos de ejecución de suites unitarias.
- Degradación controlada cuando Formación o Reservas están temporalmente inaccesibles.
- Recomendaciones explícitas de ampliación de almacenamiento antes de cargas pesadas de binarios.

Estos puntos deben revisarse antes de cualquier pase productivo, ya que varios gates declaran producción intacta pero exigen ampliación de disco o limpieza autorizada antes de continuar.

[No se añaden fuentes específicas porque esta sección sintetiza indicadores repetidos en múltiples informes de cierre]

## Guía de Solución de Problemas

### Cómo interpretar un gate fallido

Un gate falla cuando:

- Una variable de entorno requerida falta, por ejemplo `STAGING_STRAPI_TOKEN` o `STAGING_RESERVAS_SSO_SECRET`.
- El healthcheck no responde `200` o no indica `strapi: true` y `redis: true`.
- El login de operador no emite la cookie esperada.
- El SSO no responde `302` o no emite `formacion_staging_session`.
- Un recurso privado se escribe en `/public/uploads` en lugar de `/app/private-files`.
- Una descarga devuelve `401` o `403` inesperado.
- El perímetro Nginx no bloquea rutas protegidas.
- Una transición editorial intenta atajos no permitidos.
- Un recurso aliado intenta publicar directo desde borrador en nivel `curado`.

### Ejecución local y contra staging

Para ejecutar pruebas unitarias:

```bash
npm test
```

Esto equivale a:

```bash
node --test tests/*.test.mjs
```

Para ejecutar un verificador de gate contra staging:

```bash
node scripts/verify-kh01-staging.mjs
```

Opciones comunes:

- `STAGING_ENV_FILE`: ruta al archivo de variables de staging.
- `STAGING_APP_URL`: URL base del BFF Astro.
- `STAGING_STRAPI_URL`: URL base de Strapi.
- `STAGING_SINK_URL`: URL del sink de mensajes.
- `STAGING_ADMIN_USER` y `STAGING_ADMIN_PASS`: credenciales de operador.
- `KH09_SCREENSHOT_DIR`: directorio de capturas UI para KH-09.

### Formato esperado de salida

Los verificadores imprimen:

- Líneas `PASS [id] descripción: detalle`.
- Bloques agrupados por historia, por ejemplo `KH-01.4-health`, `KH-01.1+KH-01.2`, `KH-01.3`, `KH-01.5`.
- Finalización con `ALL_E2E_CHECKS_PASSED: N/N`.
- En fallos, imprime `E2E_FAILED:` o `VERIFY_KH09_FAILED:` y termina con código de salida distinto de cero.

### Fallos comunes

| Síntoma | Causa probable | Acción |
|---|---|---|
| Falta `STAGING_STRAPI_TOKEN` | Archivo de entorno vacío o ruta incorrecta | Crear `/tmp/formacion-staging.env` con token granular válido |
| Login operador `401` | Credenciales incorrectas o sesión expirada | Verificar usuario y contraseña de operador en staging |
| SSO no responde `302` | `STAGING_RESERVAS_SSO_SECRET` incorrecto o firma inválida | Revisar secreto SSO y payload firmado |
| Descarga `401` anónimo | Endpoint requiere sesión | Autenticar antes de descargar |
| Descarga `403` entre estudiantes | Titularidad incorrecta | Usar cookie del estudiante propietario |
| Ruta directa a `/private-files` devuelve `200` | Configuración Nginx o volumen incorrecta | Endurecer `nginx.conf` y verificar montaje |
| `bloques-builder` acepta `../` | Validación de `ruta_privada` incompleta | Corregir validación y revalidar E2E |
| Transición editorial `409` | Atajo permitido por flujo | Seguir `borrador -> revision_tecnica -> revision_editorial -> publicado` |
| Aliado en `curado` publica directo | Nivel de confianza insuficiente | Promover a `verificado_autonomo` tras revisión técnica/editorial |

**Fuentes de sección**
- [verify-kh01-staging.mjs:29-38](file://scripts/verify-kh01-staging.mjs#L29-L38)
- [verify-kh01-staging.mjs:201-485](file://scripts/verify-kh01-staging.mjs#L201-L485)
- [verify-kh09-staging.mjs:11-35](file://scripts/verify-kh09-staging.mjs#L11-L35)
- [verify-kh09-staging.mjs:118-708](file://scripts/verify-kh09-staging.mjs#L118-L708)

## Conclusión

Los gates KH-01 a KH-09 son controles de calidad y promoción, no un framework de testing convencional. Cada gate exige evidencia real:

- Pruebas unitarias en `tests/`.
- Verificadores E2E en `scripts/verify-khNN-staging.mjs`.
- Contratos API en `docs/kh-00/CONTRATOS-API-VIGENTES.md`.
- Decisiones y ADRs en `docs/kh-00/adr/` y `docs/kh-00/DECISIONES-Y-AUTORIZACIONES-KH01.md`.
- Informe de cierre en `docs/kh-00/GATE-KH-NN-EVIDENCIAS.md`.

El orden obligatorio comienza con `GATE-ENTRADA-KH01.md`, continúa con `KH-01.4 → KH-01.1 → KH-01.2 → KH-01.3 → KH-01.5 → GATE-KH-01`, y luego progresa hacia KH-02 hasta KH-09. Ningún gate autoriza producción por sí solo; la promoción requiere autorización explícita y runbook preparado.

## Apéndices

### Flujo de Preparación de un PR para Aprobación

Un desarrollador debe preparar un PR considerando:

1. **Actualizar ADRs:** si el cambio afecta decisiones arquitectónicas o pedagógicas, registrar o actualizar el ADR correspondiente en `docs/kh-00/adr/`.
2. **Actualizar índice documental:** mantener `docs/kh-00/INDICE-DOCUMENTACION-VIGENTE.md` coherente con documentos vigentes y sustituidos.
3. **Agregar o ajustar pruebas unitarias:** incluir casos en `tests/*.test.mjs` cubriendo invariantes, errores y flujos nuevos.
4. **Actualizar verificador de gate:** si el incremento modifica comportamiento observable en staging, actualizar `scripts/verify-khNN-staging.mjs`.
5. **Generar evidencia de gobernanza:** registrar transiciones editoriales, auditorías, permisos y bitácora cuando aplique.
6. **Validar contra staging:** ejecutar `npm test` y el verificador correspondiente antes de solicitar revisión.
7. **Documentar veredicto:** completar o actualizar `docs/kh-00/GATE-KH-NN-EVIDENCIAS.md` con entorno, comandos, resultados y riesgo residual.

### Relación entre Contrato API y Gates

`CONTRATOS-API-VIGENTES.md` fija reglas transversales que varios gates validan indirectamente:

- Formato JSON y error estándar.
- Identidad en sesión.
- Firma servicio-a-servicio HMAC-SHA256.
- Regla de permisos en evidencias.
- Catálogo público y `release_readiness`.
- Adquisición, comercio e idempotencia dual.
- Biblioteca personal y descarga segura.
- Outbox durable en `app_reservas`.

Por ejemplo, KH-01 valida almacenamiento privado y ACL; KH-03 valida `release_readiness`, outbox y transacciones; KH-04 valida catálogo público y Mi Biblioteca; KH-09 valida firmas SSO, comunidad curada y RAG prefiltrado.

**Fuentes de sección**
- [CONTRATOS-API-VIGENTES.md:1-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L1-L98)