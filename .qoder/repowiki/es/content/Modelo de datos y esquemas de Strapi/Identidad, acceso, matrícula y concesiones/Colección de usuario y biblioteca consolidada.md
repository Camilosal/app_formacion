# Colección de usuario y biblioteca consolidada

<cite>
**Archivos referenciados en este documento**
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [colecciones.ts](file://src/pages/api/mi-biblioteca/colecciones.ts)
- [mi-biblioteca.ts (integración reservas)](file://src/pages/api/integrations/reservas/mi-biblioteca.ts)
- [mi-biblioteca.ts (portal)](file://src/pages/api/mi-biblioteca.ts)
- [schema.json (coleccion-usuario)](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [kh-collections-core.mjs](file://src/lib/kh-collections-core.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto relacionada con la biblioteca](#estructura-del-proyecto-relacionada-con-la-biblioteca)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guia-de-resolucion-de-problemas)
9. [Conclusiones](#conclusiones)

## Introducción

La documentación describe cómo el sistema construye la **colección personal** de un estudiante y cómo expone esa colección como una **biblioteca consolidada**. La colección se compone de:

- Concesiones activas vinculadas a un `subject_key` o a un `documentId` de estudiante.
- Matrículas asociadas a esas concesiones.
- Licencias institucionales que pueden generar concesiones.
- Colecciones manuales definidas por el estudiante, almacenadas en el content-type `coleccion-usuario`.

El loader `loadPersonalLibraryByIdentity` proyecta ese conjunto en una estructura uniforme para la interfaz del estudiante. El endpoint `/api/mi-biblioteca` sirve al portal con sesión de estudiante, mientras que `/api/integrations/reservas/mi-biblioteca` sirve a sistemas externos mediante firma HMAC. El endpoint `/api/mi-biblioteca/colecciones.ts` gestiona colecciones manuales y favoritos sin conceder acceso protegido.

Este documento explica el flujo de consolidación, los filtros aplicados, el comportamiento ante concesiones expiradas, la sincronización desde reservas y los errores más comunes cuando un recurso aparece en la lista pero no tiene acceso efectivo.

## Estructura del proyecto relacionada con la biblioteca

La funcionalidad se distribuye entre dos planos:

| Plano | Responsable | Archivos clave |
|---|---|---|
| BFF Astro SSR | Autenticación de estudiante, endpoints de biblioteca y colecciones | `src/pages/api/mi-biblioteca.ts`, `src/pages/api/mi-biblioteca/colecciones.ts`, `src/pages/api/integrations/reservas/mi-biblioteca.ts` |
| Strapi | Content-types, relaciones y almacenamiento de colecciones manuales | `strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json` |
| Núcleo de dominio | Evaluación de concesiones, versiones semver y disponibilidad comercial | `src/lib/kh-grant-core.mjs`, `src/lib/kh-domain-core.mjs`, `src/lib/kh-catalog-core.mjs` |

```mermaid
graph TB
Estudiante["Estudiante<br/>sesión portal"] --> PortalAPI["/api/mi-biblioteca"]
SistemaExterno["Sistema externo<br/>reservas"] --> IntegracionAPI["/api/integrations/reservas/mi-biblioteca"]
PortalAPI --> Loader["loadPersonalLibraryByIdentity"]
IntegracionAPI --> Loader
Loader --> StrapiConcesiones["Strapi: concesiones-acceso"]
Loader --> StrapiRecursos["Strapi: recursos-conocimiento"]
Loader --> StrapiActivos["Strapi: activos-conocimiento"]
ColeccionesAPI["/api/mi-biblioteca/colecciones.ts"] --> StrapiColecciones["Strapi: colecciones-usuario"]
Loader --> Dominio["kh-grant-core.mjs<br/>kh-domain-core.mjs"]
```

**Fuentes del diagrama**
- [mi-biblioteca.ts (portal):1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [mi-biblioteca.ts (integración reservas):1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [schema.json (coleccion-usuario):1-49](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json#L1-L49)

**Fuentes de sección**
- [mi-biblioteca.ts (portal):1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [mi-biblioteca.ts (integración reservas):1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [schema.json (coleccion-usuario):1-49](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json#L1-L49)

## Componentes principales

### Loader de biblioteca personal

`loadPersonalLibraryByIdentity` es el núcleo de la proyección. Recibe uno de estos identificadores:

- `subjectKey`.
- `estudianteDocumentId`.
- `email`.

Resuelve primero el estudiante, luego las concesiones agrupadas por `recurso.documentId`, marca el acceso vigente, registra orígenes, ediciones, matrículas, QR y asistencia, y finalmente calcula versiones accesibles.

#### Flujo de consolidación

```mermaid
flowchart TD
Inicio["Entrada con subjectKey, documentId o email"] --> BuscarEstudiante["Buscar estudiante en Strapi"]
BuscarEstudiante --> TieneEstudiante{"¿Estudiante encontrado?"}
TieneEstudiante --> |No| Vacio["Retornar lista vacía"]
TieneEstudiante --> |Sí| BuscarConcesiones["Consultar concesiones-acceso"]
BuscarConcesiones --> Agrupar["Agrupar por recurso.documentId"]
Agrupar --> MarcarActivo["Marcar accesoVigente con isGrantCurrentlyActive"]
MarcarActivo --> RegistrarOrigen["Registrar origen de cada concesión"]
RegistrarOrigen --> ResolverEdicion["Resolver edición y matrícula"]
ResolverEdicion --> EvaluarVersiones["Evaluar evaluateVersionAccess por versión"]
EvaluarVersiones --> ConsultarActivos["Consultar activos-conocimiento permitidos"]
ConsultarActivos --> CalcularPublicada["Calcular última versión publicada y actualización disponible"]
CalcularPublicada --> Agenda["Construir agenda personal"]
Agenda --> Resultado["Retornar items, subjectKey, grantsCount y agenda"]
```

**Fuentes del diagrama**
- [mi-biblioteca-loader.ts:8-262](file://src/lib/mi-biblioteca-loader.ts#L8-L262)
- [kh-grant-core.mjs:276-282](file://src/lib/kh-grant-core.mjs#L276-L282)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

**Fuentes de sección**
- [mi-biblioteca-loader.ts:8-262](file://src/lib/mi-biblioteca-loader.ts#L8-L262)

### Endpoint de colecciones manuales

`/api/mi-biblioteca/colecciones.ts` gestiona:

- Lectura de colecciones por `subject_key`.
- Favoritos automáticos.
- Creación, adición, eliminación y eliminación de recursos.
- Validación de propiedad mediante `validateCollectionOwnership`.

Las colecciones manuales son metadatos personales. No otorgan acceso a recursos protegidos; el acceso real sigue dependiendo de concesiones, matrículas y licencias.

**Fuentes de sección**
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [schema.json (coleccion-usuario):1-49](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json#L1-L49)

### Endpoint de integración de reservas

`/api/integrations/reservas/mi-biblioteca.ts` expone la misma lógica de loader bajo autenticación HMAC. Valida:

- `FORMACION_RESERVAS_HMAC_SECRET`.
- Cabeceras `x-formacion-timestamp` o `x-timestamp`.
- Cabeceras `x-formacion-signature` o `x-signature`.
- Parámetros `subjectKey` o `email`.

**Fuentes de sección**
- [mi-biblioteca.ts (integración reservas):1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)

### Endpoint de portal

`/api/mi-biblioteca.ts` requiere sesión de estudiante y delega toda la construcción al loader. Es el punto principal usado por el portal Astro.

**Fuentes de sección**
- [mi-biblioteca.ts (portal):1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Portal as "/api/mi-biblioteca"
participant Integracion as "/api/integrations/reservas/mi-biblioteca"
participant Loader as "loadPersonalLibraryByIdentity"
participant Strapi as "Strapi PostgreSQL"
participant Dominio as "kh-grant-core / kh-domain-core"
Note over Cliente : Solicitud con sesión o firma HMAC
alt Portal con cookie
Cliente->>Portal : GET /api/mi-biblioteca
Portal->>Loader : subjectKey + estudianteDocumentId + email
else Integración externa
Cliente->>Integracion : GET con cabeceras HMAC
Integracion->>Loader : subjectKey o email
end
Loader->>Strapi : Buscar estudiante
Loader->>Strapi : Obtener concesiones-acceso
Loader->>Dominio : isGrantCurrentlyActive
Loader->>Dominio : evaluateVersionAccess
Loader->>Strapi : Obtener activos-conocimiento permitidos
Loader-->>Portal : Biblioteca consolidada
Loader-->>Integracion : Biblioteca consolidada
```

**Fuentes del diagrama**
- [mi-biblioteca.ts (portal):1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [mi-biblioteca.ts (integración reservas):1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mi-biblioteca-loader.ts:8-262](file://src/lib/mi-biblioteca-loader.ts#L8-L262)
- [kh-grant-core.mjs:276-282](file://src/lib/kh-grant-core.mjs#L276-L282)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

## Análisis detallado por componente

### Construcción de la colección personal

La colección personal se construye por recurso, no por concesión individual. Cada entrada agrupa todas las concesiones que apuntan al mismo `recurso.documentId`. Esto permite mostrar:

- Acceso vigente.
- Orígenes múltiples.
- Matrícula y edición asociada.
- Token QR y asistencia confirmada.
- Versiones accesibles según política de versión.

#### Modelo de datos proyectado

```mermaid
classDiagram
class EntradaBiblioteca {
+string recursoDocumentId
+string recursoSlug
+string titulo
+string categoriaSlug
+boolean accesoVigente
+boolean actualizacionDisponible
+string ultimaVersionPublicada
+array origenes
+object matricula
+object edicion
+string qrToken
+array versionesAccesibles
}
class OrigenConcesion {
+string grantCodigo
+string estado
+boolean activoVigente
+string origenActivacion
+string ofertaCodigo
+string versionInicial
+string versionScope
+string licenciaSnapshot
+string otorgadoAt
+string expiraAt
+string revocadoAt
}
class VersionAccesible {
+string semver
+string tituloVersion
+string estado
+boolean esVigente
+array activos
}
EntradaBiblioteca "1" --> "*" OrigenConcesion : "agrupa"
EntradaBiblioteca "1" --> "*" VersionAccesible : "proyecta"
```

**Fuentes del diagrama**
- [mi-biblioteca-loader.ts:79-109](file://src/lib/mi-biblioteca-loader.ts#L79-L109)
- [mi-biblioteca-loader.ts:124-139](file://src/lib/mi-biblioteca-loader.ts#L124-L139)
- [mi-biblioteca-loader.ts:211-228](file://src/lib/mi-biblioteca-loader.ts#L211-L228)

**Fuentes de sección**
- [mi-biblioteca-loader.ts:67-185](file://src/lib/mi-biblioteca-loader.ts#L67-L185)

### Filtros por programa, versión, estado y disponibilidad comercial

Los filtros se aplican en capas:

| Capa | Filtro | Implementación |
|---|---|---|
| Identidad | `subject_key`, `documentId`, `email` | `mi-biblioteca-loader.ts` |
| Concesión | `subject_key` o `estudiante.documentId` | `mi-biblioteca-loader.ts` |
| Estado de concesión | `activo` y `expira_at` | `kh-grant-core.mjs` |
| Versión | `semver`, `version_inicial`, `version_scope`, `version_scope_base` | `kh-domain-core.mjs` |
| Disponibilidad comercial | `disponibilidad_comercial` | `kh-catalog-core.mjs` |
| Recursos manuales | `subject_key` y `slug` | `colecciones.ts` |

La disponibilidad comercial no filtra directamente la lista de concesiones; influye en la publicación y en la evaluación de prontitud del recurso. Por tanto, un recurso puede aparecer en la biblioteca si existe una concesión válida, aunque su oferta comercial esté en preventa o no disponible.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:43-61](file://src/lib/mi-biblioteca-loader.ts#L43-L61)
- [kh-grant-core.mjs:276-282](file://src/lib/kh-grant-core.mjs#L276-L282)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [colecciones.ts:41-49](file://src/pages/api/mi-biblioteca/colecciones.ts#L41-L49)

### Comportamiento ante concesiones expiradas

Una concesión expirada ya no activa `accesoVigente`. Además, `evaluateVersionAccess` rechaza versiones cuando:

- La concesión no está activa.
- `expira_at` es anterior al momento actual.
- El scope de versión no coincide con la versión objetivo.
- El scope es `time_boxed` y falta `expira_at`.

Esto produce tres efectos visibles:

1. El recurso puede seguir apareciendo en la lista si hay otra concesión válida.
2. Si todas las concesiones están expiradas, `accesoVigente` queda falso.
3. Las versiones accesibles se reducen según `evaluateVersionAccess`.

```mermaid
flowchart TD
Concesion["Concesión consultada"] --> Estado{"estado === 'activo'"}
Estado --> |No| Rechazo["grant_inactive"]
Estado --> |Sí| Expira{"Tiene expira_at"}
Expira --> |Sí| Tiempo{"expira_at > ahora"}
Tiempo --> |No| Expirada["grant_expired"]
Tiempo --> |Sí| Scope{"version_scope"}
Expira --> |No| Scope
Scope --> Fixed["fixed_version"]
Scope --> Minor["minor_updates"]
Scope --> All["all_versions"]
Fixed --> Coincide{"semver igual"}
Minor --> MayorIgual{"mismo major y >= inicial"}
All --> Permitida["all_versions"]
Coincide --> |No| Denegada["fixed_version_mismatch"]
MayorIgual --> |No| Denegada
Coincide --> |Sí| Permitida
MayorIgual --> |Sí| Permitida
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [kh-grant-core.mjs:276-282](file://src/lib/kh-grant-core.mjs#L276-L282)

**Fuentes de sección**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [kh-grant-core.mjs:276-282](file://src/lib/kh-grant-core.mjs#L276-L282)

### Sincronización desde reservas

El endpoint de reservas actúa como puente seguro entre un sistema externo y el loader. El flujo es:

1. Verificar firma HMAC canónica.
2. Validar parámetro `subjectKey` o `email`.
3. Llamar a `loadPersonalLibraryByIdentity`.
4. Retornar la misma estructura usada por el portal.

Esto permite que reservas cree, actualice o consulte la biblioteca consolidada sin exponer sesiones de portal ni secretos internos.

```mermaid
sequenceDiagram
participant Reservas as "Sistema reservas"
participant API as "/api/integrations/reservas/mi-biblioteca"
participant HMAC as "verifyCanonicalRequest"
participant Loader as "loadPersonalLibraryByIdentity"
Reservas->>API : GET con timestamp y signature
API->>HMAC : Verificar canonical request
HMAC-->>API : ok o motivo de rechazo
API->>API : Validar subjectKey o email
API->>Loader : Ejecutar carga por identidad
Loader-->>API : Biblioteca consolidada
API-->>Reservas : Respuesta JSON
```

**Fuentes del diagrama**
- [mi-biblioteca.ts (integración reservas):1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mi-biblioteca-loader.ts:8-41](file://src/lib/mi-biblioteca-loader.ts#L8-L41)

**Fuentes de sección**
- [mi-biblioteca.ts (integración reservas):1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)

### Índices recomendados por subject_key

El sistema depende fuertemente de búsquedas por `subject_key`:

- Resolución de estudiante por `subject_key`.
- Filtrado de concesiones por `subject_key`.
- Filtrado de colecciones por `subject_key`.
- Validación de propiedad de colección por `subject_key`.

Por ello, los índices recomendados en PostgreSQL son:

| Tabla | Columna | Motivo |
|---|---|---|
| `estudiantes` | `subject_key` | Resolución única por identidad |
| `concesiones_acceso` | `subject_key` | Consulta principal de la biblioteca |
| `colecciones_usuario` | `subject_key` | Listado y validación de propiedad |
| `colecciones_usuario` | `subject_key + slug` | Búsqueda de favoritos y duplicados |

Si el rendimiento baja al cargar la biblioteca, verificar primero estos índices antes de optimizar consultas internas.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:15-33](file://src/lib/mi-biblioteca-loader.ts#L15-L33)
- [mi-biblioteca-loader.ts:43-61](file://src/lib/mi-biblioteca-loader.ts#L43-L61)
- [colecciones.ts:41-49](file://src/pages/api/mi-biblioteca/colecciones.ts#L41-L49)
- [colecciones.ts:51-75](file://src/pages/api/mi-biblioteca/colecciones.ts#L51-L75)

### Problemas frecuentes al mostrar recursos sin acceso efectivo

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| El recurso aparece pero `accesoVigente` es falso | Todas las concesiones están inactivas o expiradas | Revisar `estado`, `expira_at` y `version_scope` |
| El recurso aparece pero no descarga | `evaluateVersionAccess` rechazó la versión | Comparar `semver`, `version_inicial` y scope |
| Aparece en favoritos pero no se puede acceder | Los favoritos no conceden acceso | Tratar favoritos como metadato, no como permiso |
| La integración de reservas devuelve 401 | Firma HMAC inválida o timestamp fuera de skew | Verificar `FORMACION_RESERVAS_HMAC_SECRET` y cabeceras |
| La integración devuelve 400 | Falta `subjectKey` o `email` inválido | Validar formato de email y presencia de identificador |
| Colección devuelve 403 | `validateCollectionOwnership` falla | Confirmar que `subject_key` coincide |
| Actualización disponible marcada incorrectamente | Última versión publicada mayor que versión accesible | Revisar `ultimaVersionPublicada` y `versionesAccesibles` |

**Fuentes de sección**
- [mi-biblioteca-loader.ts:114-115](file://src/lib/mi-biblioteca-loader.ts#L114-L115)
- [mi-biblioteca-loader.ts:191-200](file://src/lib/mi-biblioteca-loader.ts#L191-L200)
- [mi-biblioteca-loader.ts:231-247](file://src/lib/mi-biblioteca-loader.ts#L231-L247)
- [mi-biblioteca.ts (integración reservas):16-33](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L16-L33)
- [colecciones.ts:218-219](file://src/pages/api/mi-biblioteca/colecciones.ts#L218-L219)

## Análisis de dependencias

```mermaid
graph LR
PortalAPI["/api/mi-biblioteca.ts"] --> Loader["mi-biblioteca-loader.ts"]
IntegracionAPI["/api/integrations/reservas/mi-biblioteca.ts"] --> Loader
ColeccionesAPI["/api/mi-biblioteca/colecciones.ts"] --> CollectionsCore["kh-collections-core.mjs"]
ColeccionesAPI --> StrapiColecciones["colecciones-usuario"]
Loader --> GrantCore["kh-grant-core.mjs"]
Loader --> DomainCore["kh-domain-core.mjs"]
Loader --> CatalogCore["kh-catalog-core.mjs"]
GrantCore --> DomainCore
```

**Fuentes del diagrama**
- [mi-biblioteca.ts (portal):1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [mi-biblioteca.ts (integración reservas):1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [mi-biblioteca-loader.ts:1-6](file://src/lib/mi-biblioteca-loader.ts#L1-L6)
- [kh-grant-core.mjs:1-424](file://src/lib/kh-grant-core.mjs#L1-L424)
- [kh-domain-core.mjs:70-269](file://src/lib/kh-domain-core.mjs#L70-L269)

**Fuentes de sección**
- [mi-biblioteca.ts (portal):1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [mi-biblioteca.ts (integración reservas):1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

## Consideraciones de rendimiento

La biblioteca realiza varias llamadas a Strapi por recurso. Para mejorar el rendimiento:

1. Asegurar índices por `subject_key` en estudiantes, concesiones y colecciones.
2. Limitar `pageSize` donde sea posible; el loader usa 100 para concesiones y 25 para activos.
3. Evitar reconsultar la misma identidad en cada petición.
4. Usar `Cache-Control: private, no-store` solo cuando la respuesta depende de la sesión.
5. Monitorear latencia de `evaluateVersionAccess` cuando un recurso tenga muchas versiones.
6. Revisar `grantsCount` para detectar usuarios con gran cantidad de concesiones.

No se debe exponer contenido privado mediante URLs directas. Los activos descargables usan `asset_key` y un endpoint de descarga controlado por ACL.

[No se añaden fuentes porque esta sección ofrece orientación general basada en el comportamiento observado.]

## Guía de resolución de problemas

### Diagnóstico rápido

| Pregunta | Dónde revisar |
|---|---|
| ¿El estudiante fue resuelto? | `mi-biblioteca-loader.ts`, búsqueda por `documentId`, `subject_key` o `email` |
| ¿Existen concesiones? | `mi-biblioteca-loader.ts`, consulta a `concesiones-acceso` |
| ¿La concesión está activa? | `kh-grant-core.mjs`, `isGrantCurrentlyActive` |
| ¿La versión está permitida? | `kh-domain-core.mjs`, `evaluateVersionAccess` |
| ¿La colección pertenece al usuario? | `colecciones.ts`, `validateCollectionOwnership` |
| ¿La firma HMAC es válida? | `mi-biblioteca.ts (integración reservas)` |

### Errores esperados

| Código o mensaje | Significado | Solución |
|---|---|---|
| `auth_required` | Sesión requerida en portal | Iniciar sesión en el portal |
| `identity_unavailable` | No se resolvió `subject_key` | Verificar estudiante y `subject_key` |
| `not_found` | Recurso o colección no encontrados | Validar slug y `documentId` |
| `forbidden` | Propiedad de colección inválida | Confirmar coincidencia de `subject_key` |
| `duplicate_collection` | Nombre equivalente ya existe | Cambiar nombre o usar slug existente |
| `cannot_delete_favorites` | Intento de eliminar favoritos | No eliminar la colección favorita |
| `unauthorized` | Firma HMAC inválida | Corregir secreto, timestamp y signature |

**Fuentes de sección**
- [colecciones.ts:86-121](file://src/pages/api/mi-biblioteca/colecciones.ts#L86-L121)
- [colecciones.ts:123-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L123-L268)
- [mi-biblioteca.ts (integración reservas):16-43](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L16-L43)

## Conclusiones

La colección de usuario combina permisos reales con metadatos personales. Las concesiones activas, las matrículas, las licencias institucionales y las colecciones manuales coexisten, pero solo las primeras determinan acceso efectivo. El loader centraliza esa lógica y proyecta una estructura estable para el estudiante.

Los puntos críticos son:

- `subject_key` es el eje de identidad y debe estar indexado.
- `accesoVigente` depende de `isGrantCurrentlyActive`.
- Las versiones dependen de `evaluateVersionAccess`.
- Los favoritos son colecciones manuales sin efecto sobre permisos.
- La integración de reservas protege el acceso con HMAC canónico.
- La disponibilidad comercial afecta publicación y prontitud, no necesariamente la presencia de una concesión ya emitida.

Esta separación entre metadato personal y permiso real evita inconsistencias visuales y mantiene la seguridad centrada en concesiones, matrículas y licencias.

[No se añaden fuentes porque esta sección resume hallazgos sin analizar archivos específicos.]