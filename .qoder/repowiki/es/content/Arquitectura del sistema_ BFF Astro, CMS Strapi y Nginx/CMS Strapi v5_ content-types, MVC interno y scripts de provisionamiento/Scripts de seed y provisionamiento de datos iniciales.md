# Scripts de seed y provisionamiento de datos iniciales

<cite>
**Archivos referenciados en este documento**
- [seed-pilotos-fase1.mjs](file://strapi/scripts/seed-pilotos-fase1.mjs)
- [seed-marcas.mjs](file://strapi/scripts/seed-marcas.mjs)
- [seed-iwage-marcas-fase3.mjs](file://strapi/scripts/seed-iwage-marcas-fase3.mjs)
- [seed-escuela-iwagranja-fase2.mjs](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs)
- [provision-staging-token.js](file://strapi/scripts/provision-staging-token.js)
- [package.json](file://strapi/package.json)
- [database.ts](file://strapi/config/database.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por script](#analisis-detallado-por-script)
6. [Dependencias y ejecución](#dependencias-y-ejecucion)
7. [Interacción con PostgreSQL](#interaccion-con-postgresql)
8. [Idempotencia, duplicación y sobrescritura](#idempotencia-duplicacion-y-sobrescritura)
9. [Guía para crear nuevos scripts de seed](#guia-para-crear-nuevos-scripts-de-seed)
10. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
11. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
12. [Conclusión](#conclusion)

## Introducción

Los archivos dentro de `strapi/scripts/` son herramientas operativas que preparan el Strapi de formación antes o después de un despliegue. No son parte del servidor web ni del portal Astro; se ejecutan como procesos Node que hablan con la API pública de Strapi o con su servicio interno de tokens.

El objetivo de esta documentación es explicar:

- Qué hace cada script de semilla.
- Cómo ejecutarlos de forma segura.
- Qué variables de entorno requieren.
- Cómo interactúan con PostgreSQL a través de Strapi.
- Cómo evitar duplicar programas, módulos, lecciones o ediciones.
- Cómo crear un nuevo script siguiendo la convención existente.
- Por qué no deben usarse los mismos tokens de staging en producción sin revisión explícita.

La base normativa del proyecto indica que hay dos entornos separados: un BFF Astro 7 en SSR y un Strapi 5 sobre PostgreSQL. Los scripts aquí documentados operan exclusivamente sobre el plano de Strapi y sus content-types de formación.

## Estructura del proyecto

Los scripts relevantes están agrupados bajo `strapi/scripts/`:

| Archivo | Propósito principal | Dependencia externa directa |
|---|---|---|
| `seed-marcas.mjs` | Crea o actualiza las marcas del Hub. | API pública de Strapi. |
| `seed-pilotos-fase1.mjs` | Siembra pilotos de Fase 1 desde otras instancias de Strapi. | API pública de Strapi y APIs externas de Espacios Plus y Marca Personal. |
| `seed-escuela-iwagranja-fase2.mjs` | Siembra Escuela IwaGranja: programa integral y rutas individuales. | API pública de Strapi. |
| `seed-iwage-marcas-fase3.mjs` | Siembra 10 programas reales de cinco marcas restantes de Iwagé. | API pública de Strapi. |
| `provision-staging-token.js` | Crea o rota un token granular para el BFF de staging. | Servicio interno `admin::api-token` de Strapi. |

```mermaid
graph TB
Operador["Operador o pipeline de despliegue"] --> SeedMarcas["seed-marcas.mjs"]
Operador --> SeedPilotos["seed-pilotos-fase1.mjs"]
Operador --> SeedFase2["seed-escuela-iwagranja-fase2.mjs"]
Operador --> SeedFase3["seed-iwage-marcas-fase3.mjs"]
Operador --> ProvisionToken["provision-staging-token.js"]
SeedMarcas --> StrapiAPI["API pública de Strapi"]
SeedPilotos --> StrapiAPI
SeedPilotos --> EspaciosPlus["Instancia Espacios Plus"]
SeedPilotos --> MarcaPersonal["Instancia Marca Personal"]
SeedFase2 --> StrapiAPI
SeedFase3 --> StrapiAPI
ProvisionToken --> StrapiAdmin["Servicio admin::api-token de Strapi"]
StrapiAPI --> BaseDatos["PostgreSQL formacion"]
StrapiAdmin --> BaseDatos
```

**Fuentes del diagrama**
- [seed-marcas.mjs:8-107](file://strapi/scripts/seed-marcas.mjs#L8-L107)
- [seed-pilotos-fase1.mjs:12-50](file://strapi/scripts/seed-pilotos-fase1.mjs#L12-L50)
- [seed-escuela-iwagranja-fase2.mjs:14-67](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L14-L67)
- [seed-iwage-marcas-fase3.mjs:18-68](file://strapi/scripts/seed-iwage-marcas-fase3.mjs#L18-L68)
- [provision-staging-token.js:170-220](file://strapi/scripts/provision-staging-token.js#L170-L220)
- [database.ts:3-15](file://strapi/config/database.ts#L3-L15)

**Fuentes de sección**
- [seed-marcas.mjs:1-138](file://strapi/scripts/seed-marcas.mjs#L1-L138)
- [seed-pilotos-fase1.mjs:1-393](file://strapi/scripts/seed-pilotos-fase1.mjs#L1-L393)
- [seed-escuela-iwagranja-fase2.mjs:1-548](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L1-L548)
- [seed-iwage-marcas-fase3.mjs:1-1006](file://strapi/scripts/seed-iwage-marcas-fase3.mjs#L1-L1006)
- [provision-staging-token.js:1-229](file://strapi/scripts/provision-staging-token.js#L1-L229)
- [database.ts:1-17](file://strapi/config/database.ts#L1-L17)

## Componentes principales

### Semilla de marcas

`seed-marcas.mjs` define nueve marcas del Hub y las inserta o actualiza según su `slug`. Es el primer paso obligatorio para los demás scripts, porque varios programas dependen de un `documentId` de marca ya publicado.

Características clave:

- Lee `STRAPI_URL` y `STRAPI_TOKEN`, con respaldo en `STRAPI_FORMACION_TOKEN`.
- Usa una lista fija llamada `MARCAS`.
- Busca en estado `draft` por `slug`.
- Si existe, actualiza y publica.
- Si no existe, crea y publica.
- Imprime cuántas marcas se crearon y cuántas se actualizaron.

Este script es idempotente por `slug`, pero no protege contra cambios manuales realizados directamente en el panel de administración.

**Fuentes de sección**
- [seed-marcas.mjs:16-89](file://strapi/scripts/seed-marcas.mjs#L16-L89)
- [seed-marcas.mjs:91-131](file://strapi/scripts/seed-marcas.mjs#L91-L131)

### Semilla de pilotos de Fase 1

`seed-pilotos-fase1.mjs` prepara tres pilotos:

1. Granja Iwagé: taller de meliponicultura básica, dos módulos, cuatro lecciones y edición `MELI-2026-11`.
2. Espacios Plus: recursos y actividades sincronizados desde otra instancia de Strapi.
3. Marca Personal: productos digitales sincronizados desde otra instancia de Strapi.

El script importa programas, módulos, lecciones y ediciones usando funciones auxiliares `upsertDraftPublished`, `upsertModulo` y `upsertLeccion`. También lee precios y traduce valores como `gratis` a `null`.

**Fuentes de sección**
- [seed-pilotos-fase1.mjs:127-257](file://strapi/scripts/seed-pilotos-fase1.mjs#L127-L257)
- [seed-pilotos-fase1.mjs:259-331](file://strapi/scripts/seed-pilotos-fase1.mjs#L259-L331)
- [seed-pilotos-fase1.mjs:333-380](file://strapi/scripts/seed-pilotos-fase3.mjs#L333-L380)

### Semilla de Escuela IwaGranja de Fase 2

`seed-escuela-iwagranja-fase2.mjs` construye:

- Un programa integral llamado `escuela-operacion-iwagranja`.
- Ocho módulos ordenados.
- Una lección inaugural por ruta.
- Un programa individual por ruta con slug `iwg-ruta-<identificador>`.

Cada lección usa una plantilla de diez bloques representada por el componente `leccion.campo-10-pasos`, más un bloque checklist y un bloque de referencia externa hacia la app IwaGranja.

**Fuentes de sección**
- [seed-escuela-iwagranja-fase2.mjs:126-183](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L126-L183)
- [seed-escuela-iwagranja-fase2.mjs:185-422](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L185-L422)
- [seed-escuela-iwagranja-fase2.mjs:424-541](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L424-L541)

### Semilla de marcas de Fase 3

`seed-iwage-marcas-fase3.mjs` contiene un catálogo fijo llamado `CATALOGO_FASE3` con diez programas reales distribuidos entre cinco marcas:

- `iwage_meliponas`
- `iwage_naturaleza`
- `iwage_cafe`
- `iwage_hospeda`
- `iwage_tierras`

Algunos programas incluyen una edición de cohorte asociada. El script recorre el catálogo, resuelve el `documentId` de la marca, siembra el programa, la edición opcional, los módulos y las lecciones.

**Fuentes de sección**
- [seed-iwage-marcas-fase3.mjs:144-1006](file://strapi/scripts/seed-iwage-marcas-fase3.mjs#L144-L1006)

### Generador de token de staging

`provision-staging-token.js` no siembra contenido pedagógico. Su función es aprovisionar un token granular para el BFF de staging.

Comportamientos importantes:

- Revoca tokens cuyo nombre coincida con `TOKEN_NAME`.
- Revoca también cualquier token heredado con `type === 'full-access'`.
- Crea un token `custom` con expiración de 90 días.
- Valida que las acciones requeridas existan en `contentAPI.permissions.providers.action.keys()`.
- Imprime metadatos JSON y el `accessKey` tras la creación exitosa.

Las acciones cubren marcas, programas, módulos, lecciones, ediciones, estudiantes, matrículas, progreso, entregas, certificados, eventos, recursos, activos, ofertas, concesiones, relaciones, colecciones privadas, registro editorial, proyectos, hitos, eventos de aprendizaje, perfiles, licencias, contribuciones y carga de imágenes públicas.

**Fuentes de sección**
- [provision-staging-token.js:14-168](file://strapi/scripts/provision-staging-token.js#L14-L168)
- [provision-staging-token.js:170-220](file://strapi/scripts/provision-staging-token.js#L170-L220)

## Vista general de la arquitectura

Los scripts siguen dos patrones distintos:

1. **Scripts basados en la API pública**: usan `fetch` contra `${STRAPI_URL}/api/...` con un encabezado `Authorization: Bearer <token>`.
2. **Script basado en el servicio interno de Strapi**: `provision-staging-token.js` carga Strapi mediante `@strapi/strapi` y accede al servicio `admin::api-token`.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant Script as "Script de seed"
participant Strapi as "Strapi v5"
participant Postgres as "PostgreSQL"
Operador->>Script : "node scripts/seed-*.mjs"
Script->>Strapi : "Petición HTTP con Authorization Bearer"
Strapi->>Postgres : "Consulta o escritura por content-type"
Postgres-->>Strapi : "Resultado SQL"
Strapi-->>Script : "JSON de respuesta"
Script->>Script : "Upsert por slug, código o documentId"
Script-->>Operador : "Resumen de creación y actualización"
```

**Fuentes del diagrama**
- [seed-marcas.mjs:91-107](file://strapi/scripts/seed-marcas.mjs#L91-L107)
- [seed-pilotos-fase1.mjs:22-39](file://strapi/scripts/seed-pilotos-fase1.mjs#L22-L39)
- [seed-escuela-iwagranja-fase2.mjs:39-60](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L39-L60)
- [seed-iwage-marcas-fase3.mjs:40-61](file://strapi/scripts/seed-iwage-marcas-fase3.mjs#L40-L61)
- [database.ts:3-15](file://strapi/config/database.ts#L3-L15)

## Análisis detallado por script

### seed-marcas.mjs

#### Propósito

Crear o actualizar las nueve marcas del Hub en `formacion_strapi`.

#### Flujo de decisión

```mermaid
flowchart TD
Inicio["Inicio del script"] --> LeerEntorno["Leer STRAPI_URL y STRAPI_TOKEN"]
LeerEntorno --> TokenValido{"¿Hay token?"}
TokenValido --> |No| ErrorToken["Imprimir error y salir"]
TokenValido --> |Sí| RecorrerMarcas["Recorrer lista MARCAS"]
RecorrerMarcas --> BuscarSlug["Buscar draft por slug"]
BuscarSlug --> Existe{"¿Ya existe?"}
Existe --> |Sí| Actualizar["Actualizar y publicar"]
Existe --> |No| Crear["Crear y publicar"]
Actualizar --> Siguiente["Siguiente marca"]
Crear --> Siguiente
Siguiente --> Fin["Mostrar resumen"]
```

**Fuentes del diagrama**
- [seed-marcas.mjs:109-131](file://strapi/scripts/seed-marcas.mjs#L109-L131)

#### Puntos críticos

- La dependencia de `slug` hace que el orden de ejecución sea importante: otros scripts necesitan que las marcas existan antes de crear programas.
- El script no valida campos opcionales como `tema_json`; depende del schema de Strapi para rechazar datos inválidos.
- Las URLs públicas y temas visuales forman parte del contenido semilla y pueden afectar la presentación del portal.

**Fuentes de sección**
- [seed-marcas.mjs:16-89](file://strapi/scripts/seed-marcas.mjs#L16-L89)
- [seed-marcas.mjs:91-131](file://strapi/scripts/seed-marcas.mjs#L91-L131)

### seed-pilotos-fase1.mjs

#### Propósito

Siembrar tres pilotos que combinan contenido local y sincronización desde otras instancias de Strapi.

#### Interacciones externas

| Origen | Variable | Uso |
|---|---|---|
| Formacion Strapi | `STRAPI_URL` y `STRAPI_TOKEN` | Destino de programas, módulos, lecciones y ediciones. |
| Espacios Plus | `ESPACIOS_STRAPI_URL` | Lectura de recursos y actividades. |
| Marca Personal | `MP_STRAPI_URL` | Lectura de productos digitales. |

#### Lógica de precio

La función `parsePriceCop` acepta números positivos, extrae dígitos de cadenas y convierte valores como `gratis` en `null`. Esto permite que recursos gratuitos tengan `requiere_pago: false` y nivel de acceso introductorio.

#### Riesgo de dependencia

Si `seed-marcas.mjs` no se ejecutó primero, `getMarcaDocId` lanza un error indicando que falta la marca. Ese fallo interrumpe la semilla completa.

**Fuentes de sección**
- [seed-pilotos-fase1.mjs:12-20](file://strapi/scripts/seed-pilotos-fase1.mjs#L12-L20)
- [seed-pilotos-fase1.mjs:52-74](file://strapi/scripts/seed-pilotos-fase1.mjs#L52-L74)
- [seed-pilotos-fase1.mjs:116-125](file://strapi/scripts/seed-pilotos-fase1.mjs#L116-L125)
- [seed-pilotos-fase1.mjs:127-257](file://strapi/scripts/seed-pilotos-fase1.mjs#L127-L257)
- [seed-pilotos-fase1.mjs:259-331](file://strapi/scripts/seed-pilotos-fase1.mjs#L259-L331)
- [seed-pilotos-fase1.mjs:333-380](file://strapi/scripts/seed-pilotos-fase1.mjs#L333-L380)

### seed-escuela-iwagranja-fase2.mjs

#### Propósito

Construir la Escuela IwaGranja como un programa integral y como ocho rutas independientes.

#### Modelo de lección

Cada entrada de `LESSONS` define:

- Identificador único.
- Ruta asociada.
- Título y nivel.
- Duración.
- Propósitos y especies.
- Diez campos de la plantilla `campo-10-pasos`.
- Metadatos editoriales.

La función `buildBloques` transforma esa definición en bloques de Strapi, incluyendo el componente `leccion.campo-10-pasos`, un checklist y una referencia externa a la guía de la app.

#### Relación con la aplicación

Los slugs de lección y los enlaces a `/ubicaciones`, `/inventarios/alimentacion`, `/sanidad/bioseguridad`, `/analisis/razas`, `/finanzas/egresos`, `/finanzas/ventas`, `/escanear` y `/operaciones/compostaje` muestran que esta semilla está diseñada para integrarse con la operación real de IwaGranja.

**Fuentes de sección**
- [seed-escuela-iwagranja-fase2.mjs:126-183](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L126-L183)
- [seed-escuela-iwagranja-fase2.mjs:185-422](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L185-L422)
- [seed-escuela-iwagranja-fase2.mjs:424-541](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L424-L541)

### seed-iwage-marcas-fase3.mjs

#### Propósito

Siembra diez programas reales de cinco marcas restantes de Iwagé, con módulos, lecciones y, en algunos casos, ediciones de cohorte.

#### Catálogo estructurado

El archivo mantiene un array `CATALOGO_FASE3` donde cada elemento describe:

- Marca destino.
- Slug canónico.
- Títulos y descripciones.
- Modalidad, nivel y nivel de acceso.
- Precio y moneda.
- Configuración de certificado.
- Módulos y lecciones anidadas.
- Edición opcional.

#### Validación implícita

El script requiere que la marca exista antes de crear el programa. Si la búsqueda por `published` no devuelve un `documentId`, el script falla antes de escribir nada más.

**Fuentes de sección**
- [seed-iwage-marcas-fase3.mjs:144-1006](file://strapi/scripts/seed-iwage-marcas-fase3.mjs#L144-L1006)

### provision-staging-token.js

#### Propósito

Reemplazar tokens full-access heredados por un token granular con permisos mínimos y expiración explícita.

#### Proceso de rotación

```mermaid
flowchart TD
Inicio["Inicio del script"] --> CargarStrapi["Cargar Strapi desde dist"]
CargarStrapi --> ResolverServicio["Resolver admin::api-token"]
ResolverServicio --> ValidarAcciones["Validar acciones disponibles en contentAPI"]
ValidarAcciones --> ListarTokens["Listar todos los tokens"]
ListarTokens --> RevisarNombre{"¿Coincide TOKEN_NAME<br/>o es full-access?"}
RevisarNombre --> |Sí| Revocar["Revocar token existente"]
RevisarNombre --> |No| Saltar["Saltar token"]
Revocar --> Crear["Crear token custom con 90 días"]
Saltar --> Crear
Crear --> VerificarAccessKey{"¿Devuelve accessKey?"}
VerificarAccessKey --> |No| ErrorKey["Error y salida con código 1"]
VerificarAccessKey --> |Sí| Imprimir["Imprimir metadatos y TOKEN_GENERADO"]
Imprimir --> Salir["Salir con código 0"]
```

**Fuentes del diagrama**
- [provision-staging-token.js:170-220](file://strapi/scripts/provision-staging-token.js#L170-L220)

#### Advertencia de seguridad

El script revoca explícitamente tokens `full-access`. Eso reduce el riesgo de que un token antiguo con privilegios amplios siga activo en staging. Sin embargo, el `accessKey` resultante debe tratarse como secreto y no debe incluirse en logs públicos, repositorios ni mensajes compartidos por canales no seguros.

**Fuentes de sección**
- [provision-staging-token.js:14-18](file://strapi/scripts/provision-staging-token.js#L14-L18)
- [provision-staging-token.js:19-168](file://strapi/scripts/provision-staging-token.js#L19-L168)
- [provision-staging-token.js:170-220](file://strapi/scripts/provision-staging-token.js#L170-L220)

## Dependencias y ejecución

### Requisitos de Node

El paquete de Strapi declara `engines.node >= 22.0.0 <= 26.x.x`. Aunque la instrucción del proyecto menciona Node >= 26 como requisito normativo, el archivo `package.json` permite rangos hasta `26.x.x`. Antes de ejecutar cualquiera de estos scripts, verifica que el runtime cumpla ese rango.

### Dependencias declaradas

| Dependencia | Rol relevante para los scripts |
|---|---|
| `@strapi/strapi` | Usado por `provision-staging-token.js` para cargar Strapi y acceder al servicio de tokens. |
| `pg` | Controlador PostgreSQL usado por Strapi para persistir los content-types de formación. |
| `react`, `react-dom`, `react-router-dom`, `styled-components` | Dependencias de Strapi; no son usadas directamente por los scripts de seed. |

### Comandos útiles

| Acción | Comando |
|---|---|
| Ejecutar semilla de marcas | `cd strapi && node scripts/seed-marcas.mjs` |
| Ejecutar pilotos de Fase 1 | `cd strapi && STRAPI_URL=http://127.0.0.1:1341 STRAPI_TOKEN=<token> node scripts/seed-pilotos-fase1.mjs` |
| Ejecutar Escuela IwaGranja de Fase 2 | `cd strapi && node scripts/seed-escuela-iwagranja-fase2.mjs` |
| Ejecutar marcas de Fase 3 | `cd strapi && node scripts/seed-iwage-marcas-fase3.mjs` |
| Aprovisionar token de staging | `cd strapi && node scripts/provision-staging-token.js` |

El script `seed-marcas.mjs` también registra el script npm `seed:marcas`, aunque la ejecución directa con `node` es más explícita y fácil de auditar.

**Fuentes de sección**
- [package.json:6-12](file://strapi/package.json#L6-L12)
- [package.json:13-29](file://strapi/package.json#L13-L29)

## Interacción con PostgreSQL

Strapi actúa como capa intermedia. Los scripts no conectan directamente a PostgreSQL; Strapi lo hace por ellos.

La configuración de base de datos lee:

- `DATABASE_HOST`
- `DATABASE_PORT`
- `DATABASE_NAME`
- `DATABASE_USERNAME`
- `DATABASE_PASSWORD`
- `DATABASE_SSL`
- `DATABASE_POOL_MIN`
- `DATABASE_MAX`

Por defecto, el cliente es `postgres`, el puerto es `5432`, la base de datos es `formacion` y el usuario es `admin`.

Esto significa que:

- Los errores de conexión provienen de Strapi o del driver `pg`.
- Los timeouts de red de los scripts no sustituyen la configuración de pool de Strapi.
- Las transacciones y restricciones de integridad dependen del schema de Strapi y de PostgreSQL, no del script.

```mermaid
graph LR
Script["Script de seed"] --> Fetch["Fetch a /api de Strapi"]
Fetch --> StrapiCore["Núcleo de Strapi"]
StrapiCore --> PGDriver["Driver pg"]
PGDriver --> Postgres["Base de datos PostgreSQL"]
```

**Fuentes del diagrama**
- [database.ts:3-15](file://strapi/config/database.ts#L3-L15)
- [seed-marcas.mjs:91-107](file://strapi/scripts/seed-marcas.mjs#L91-L107)

**Fuentes de sección**
- [database.ts:1-17](file://strapi/config/database.ts#L1-L17)

## Idempotencia, duplicación y sobrescritura

### Patrón upsert por campo estable

Los scripts implementan un patrón común:

1. Buscar en estado `draft` por un campo estable.
2. Si encuentra un `documentId`, hacer `PUT` con `status=published`.
3. Si no encuentra nada, hacer `POST` con `status=published`.

Campos estables usados:

| Script | Campo de identidad |
|---|---|
| `seed-marcas.mjs` | `slug` de marca. |
| `seed-pilotos-fase1.mjs` | `slug` de programa, `orden` de módulo, `slug` de lección, `codigo` de edición. |
| `seed-escuela-iwagranja-fase2.mjs` | `slug` de programa, `orden` de módulo, `slug` de lección. |
| `seed-iwage-marcas-fase3.mjs` | `slug` de programa, `codigo` de edición, `orden` de módulo, `slug` de lección. |

### Riesgos residuales

A pesar del patrón upsert, existen riesgos reales:

- **Cambios manuales:** si alguien edita un programa directamente en Strapi, el script puede sobrescribirlo en la siguiente ejecución.
- **Slugs duplicados fuera del script:** si un slug idéntico fue creado manualmente, la búsqueda puede devolver un documento inesperado.
- **Ediciones con mismo código:** si dos scripts o dos ejecuciones intentan crear ediciones con el mismo `codigo`, el comportamiento depende de cómo Strapi resuelva el `documentId` encontrado.
- **Programas vinculados a marcas:** si la marca cambia de `documentId`, los programas existentes mantienen su enlace anterior; el script no reasigna automáticamente programas antiguos a una nueva marca.

### Recomendaciones operativas

1. Ejecuta `seed-marcas.mjs` antes de cualquier otro script de semilla.
2. Usa un entorno aislado para pruebas.
3. Exporta un snapshot antes de ejecutar scripts de contenido.
4. Revisa el resumen impreso: `✓ Actualizada` no significa lo mismo que `+ Creada`.
5. No ejecutes el mismo script varias veces seguidas sin verificar que no haya duplicados manuales.
6. Para producción, aplica estos scripts solo durante migraciones controladas y con rollback definido.

**Fuentes de sección**
- [seed-marcas.mjs:112-131](file://strapi/scripts/seed-marcas.mjs#L112-L131)
- [seed-pilotos-fase1.mjs:59-114](file://strapi/scripts/seed-pilotos-fase1.mjs#L59-L114)
- [seed-escuela-iwagranja-fase2.mjs:69-124](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L69-L124)
- [seed-iwage-marcas-fase3.mjs:70-142](file://strapi/scripts/seed-iwage-marcas-fase3.mjs#L70-L142)

## Guía para crear nuevos scripts de seed

### Convención recomendada

Un nuevo script debe seguir estas reglas:

1. Guardarlo en `strapi/scripts/`.
2. Usar extensión `.mjs` cuando dependa únicamente de la API pública.
3. Usar extensión `.js` con `'use strict'` solo cuando necesites cargar Strapi internamente, como `provision-staging-token.js`.
4. Leer credenciales desde variables de entorno.
5. Permitir `STRAPI_TOKEN` o `STRAPI_FORMACION_TOKEN`.
6. Permitir sobrescribir `STRAPI_URL`.
7. Implementar búsqueda por campo estable antes de crear.
8. Publicar documentos con `status=published`.
9. Imprimir resultados claros de creación y actualización.
10. Terminar con `process.exit(1)` ante errores fatales.

### Estructura mínima sugerida

| Sección | Responsabilidad |
|---|---|
| Cabecera JSDoc | Descripción, fases afectadas y comando de ejemplo. |
| Variables de entorno | URL, token y orígenes externos. |
| Función API | `fetch` con `Content-Type` y `Authorization`. |
| Función de identidad | Búsqueda por `slug`, `codigo` u otro identificador estable. |
| Función upsert | `PUT` si existe, `POST` si no. |
| Datos semilla | Array o objeto constante, no lógica dispersa. |
| Función principal | Orden de ejecución y resumen final. |
| Manejo de errores | Mensaje legible y `process.exit(1)`. |

### Validación previa

Antes de ejecutar un nuevo script:

- Verifica que las dependencias de contenido ya existan.
- Confirma que el content-type correspondiente esté registrado en Strapi.
- Prueba primero contra un entorno de staging.
- Añade un mensaje de éxito específico por entidad.
- Documenta el campo estable que garantiza idempotencia.

### Integración con pipelines

Si el script forma parte de un pipeline de despliegue:

- Haz que falle rápidamente si falta el token.
- Evita imprimir secretos.
- Devuelve código de salida distinto para error de autenticación, error de red y error de datos.
- Registra solo identificadores, slugs y códigos, nunca `accessKey` ni contraseñas.

**Fuentes de sección**
- [seed-marcas.mjs:1-14](file://strapi/scripts/seed-marcas.mjs#L1-L14)
- [seed-pilotos-fase1.mjs:1-20](file://strapi/scripts/seed-pilotos-fase1.mjs#L1-L20)
- [seed-escuela-iwagranja-fase2.mjs:1-37](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L1-L37)
- [seed-iwage-marcas-fase3.mjs:1-38](file://strapi/scripts/seed-iwage-marcas-fase3.mjs#L1-L38)
- [provision-staging-token.js:1-18](file://strapi/scripts/provision-staging-token.js#L1-L18)

## Consideraciones de rendimiento

Los scripts realizan llamadas HTTP secuenciales y, en el caso de `seed-pilotos-fase1.mjs`, lecturas paralelas limitadas a `Promise.all` para recursos y actividades.

Puntos a considerar:

- Cada upsert realiza al menos dos peticiones: búsqueda y creación o actualización.
- Los timeouts internos son de 10 segundos para fuentes externas y 15 segundos para la API de formación.
- `seed-iwage-marcas-fase3.mjs` y `seed-escuela-iwagranja-fase2.mjs` pueden generar cientos de llamadas si el catálogo crece.
- `provision-staging-token.js` carga todo Strapi, lo cual es más pesado que una simple petición HTTP.

Optimizaciones razonables:

- Agrupa lecturas independientes con `Promise.all` cuando no haya dependencias entre ellas.
- Reduce el tamaño del catálogo si se ejecuta frecuentemente.
- Evita buscar por campos no indexados en Strapi.
- Monitorea el número de llamadas por ejecución.
- No ejecute scripts de semilla completos en cada request del portal.

[No se requieren fuentes porque esta sección ofrece orientación general basada en el comportamiento observable de los scripts.]

## Guía de solución de problemas

### Falta STRAPI_TOKEN

Todos los scripts imprimen un error claro cuando no encuentran `STRAPI_TOKEN` o `STRAPI_FORMACION_TOKEN`. Verifica que la variable esté disponible en el proceso que ejecuta el script.

**Fuentes de sección**
- [seed-marcas.mjs:11-14](file://strapi/scripts/seed-marcas.mjs#L11-L14)
- [seed-pilotos-fase1.mjs:17-20](file://strapi/scripts/seed-pilotos-fase1.mjs#L17-L20)
- [seed-escuela-iwagranja-fase2.mjs:34-37](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L34-L37)
- [seed-iwage-marcas-fase3.mjs:35-38](file://strapi/scripts/seed-iwage-marcas-fase3.mjs#L35-L38)

### Marca no encontrada

Si un script intenta obtener `documentId` de una marca y no existe, lanza un error indicando que debe ejecutarse primero `seed-marcas.mjs`.

**Fuentes de sección**
- [seed-pilotos-fase1.mjs:52-57](file://strapi/scripts/seed-pilotos-fase1.mjs#L52-L57)
- [seed-escuela-iwagranja-fase2.mjs:62-67](file://strapi/scripts/seed-escuela-iwagranja-fase2.mjs#L62-L67)
- [seed-iwage-marcas-fase3.mjs:63-68](file://strapi/scripts/seed-iwage-marcas-fase3.mjs#L63-L68)

### Error HTTP de Strapi

Las funciones API capturan el texto de respuesta y lanzan un error con el estado HTTP y la ruta. Revisa:

- Autenticación.
- Rutas correctas.
- Estado `draft` vs `published`.
- Filtros de query.
- Conexión a PostgreSQL.

**Fuentes de sección**
- [seed-marcas.mjs:91-107](file://strapi/scripts/seed-marcas.mjs#L91-L107)
- [seed-pilotos-fase1.mjs:22-39](file://strapi/scripts/seed-pilotos-fase1.mjs#L22-L39)

### Permisos no registrados en provision-staging-token.js

El script valida las acciones contra `contentAPI.permissions.providers.action.keys()`. Si alguna acción falta, lanza un error listándolas. Esto protege contra desincronización entre el script y el schema de Strapi.

**Fuentes de sección**
- [provision-staging-token.js:178-183](file://strapi/scripts/provision-staging-token.js#L178-L183)

### Token no devuelto

Si Strapi no devuelve `accessKey`, el script termina con error. Esto suele indicar un problema interno del servicio de tokens o una versión incompatible de Strapi.

**Fuentes de sección**
- [provision-staging-token.js:202-204](file://strapi/scripts/provision-staging-token.js#L202-L204)

### No ejecutar scripts de producción desde staging

Los scripts de semilla pueden sobrescribir programas, módulos, lecciones y ediciones. El generador de token puede revocar tokens activos. Por eso:

- Nunca ejecutes `provision-staging-token.js` contra producción sin autorización expresa.
- Nunca ejecutes scripts de semilla contra producción sin copia de seguridad y plan de rollback.
- Separa tokens por entorno.
- Usa nombres de token descriptivos y revisa periódicamente su expiración.
- Trata `TOKEN_GENERADO` como secreto.

[No se requieren fuentes porque esta sección resume advertencias operativas derivadas del comportamiento documentado de los scripts.]

## Conclusión

Los scripts de `strapi/scripts/` cumplen roles complementarios:

- `seed-marcas.mjs` establece la identidad de marca.
- `seed-pilotos-fase1.mjs` conecta pilotos locales con ecosistemas externos.
- `seed-escuela-iwagranja-fase2.mjs` estructura la Escuela IwaGranja alrededor de operaciones reales.
- `seed-iwage-marcas-fase3.mjs` escala programas reales por marca.
- `provision-staging-token.js` endurece el acceso del BFF de staging mediante un token granular con expiración.

Su valor operativo depende de tres prácticas:

1. Ejecutarlos en orden correcto.
2. Basarse en campos estables para garantizar idempotencia.
3. Tratarlos como operaciones de infraestructura, no como comandos triviales.

Antes de escalarlos a producción, valida permisos, conexiones a PostgreSQL, snapshots de base de datos y planes de reversión. Mantén siempre separados los entornos de staging y producción, y trata los tokens como secretos con ciclo de vida explícito.

[No se requieren fuentes porque esta sección resume hallazgos sin analizar archivos específicos.]