# 21-acta — Aprobación GN-4 para ejecución de KH-13.5 (Aceptaciones, autorizaciones y contrato comercial)

- **Estado:** Firmado.
- **Fecha de firma:** 2026-12-07 · **Base:** rama posterior a [20-acta](20-acta-gn3-kh13-4.md)
- **Firma requerida:** el titular de gate (DIR), designado en [15-acta §2/§8](15-acta-designacion-titulares-kh13.md).
- **Revisión requerida:** JUR (contratos), DAT (tratamientos de datos), COM/FIN (condiciones comerciales).
- **Qué es:** acto que autoriza la ejecución técnica de KH-13.5 — construir los mecanismos de aceptación contractual, autorizaciones por finalidad y contrato bilateral con Reservas. **No habilita cobro real**: la habilitación de cobro exige GN-4 pleno con DN-08 firmado y profesional externo.
- **Precondición:** KH-13.4 debe estar cerrado (políticas aprobadas y publicadas). Este acta no se firma antes que el [20-acta](20-acta-gn3-kh13-4.md).
- **Relación con actos vigentes:** [19-acta](19-acta-cierre-da05-y-dn-01-02-04-05.md) cerró DA-05 como contrato bilateral definido y acotó DN-01/02/04/05. Este acta implementa lo que DA-05 definió.

## 1. Las seis casillas

| # | Casilla | Qué se afirma | Límite que queda escrito |
|---|---|---|---|
| 1 | **Mapa de recorridos aceptado** — inventario de POST de checkout con exigencia por modalidad | La matriz de recorridos (individual, paquete, presencial, gratuito, acceso existente, tiendas) tiene entradas, salidas, casos negativos y regla de exigencia documentada | La matriz es de diseño. La aplicabilidad jurídica de cada modalidad (especialmente retracto) requiere dictamen de JUR |
| 2 | **Registro contractual append-only** — acción explícita, sujeto, documento, versión, hash, finalidad | El sistema registra cada aceptación con sujeto derivado de sesión, referencia a política versionada, digest, servidor, finalidad y correlación. El registro es append-only y recuperable por el titular | No inventa históricos. Las aceptaciones anteriores a la implementación no se backfillean |
| 3 | **Contrato bilateral Formación↔Reservas** — `politicas_ref` extendido con `normativo` según DA-05 | El snapshot viaja con referencias de política versionada, términos, retracto y aceptaciones. Ambas apps validan referencias antes de crear orden/reserva/cobro. Contract tests verifican ambos lados | La compatibilidad con `kh11.quote.v1` se preserva. Los tres defectos de [19-acta §1.1](19-acta-cierre-da05-y-dn-01-02-04-05.md) deben estar corregidos antes de habilitar cobro |
| 4 | **Acuses y compras históricas** — snapshot en autoridad comercial, referencia durable | El usuario puede recuperar el acuse íntegro de su aceptación. La actualización de condiciones no altera históricos; si cambian condiciones aplicables, se renueva quote/aceptación | No se alteran snapshots históricos. La renovación de quote es forward-only |
| 5 | **Autorizaciones por finalidad** — separación de consentimientos | Datos necesarios, publicación de evidencias, comunicaciones, cookies y opcionales son independientes. No hay casillas preseleccionadas. La revocación se propaga. El rechazo de opcional no impide compra | La separación de consentimientos sigue la clasificación de DAT. Los consentimientos de portafolio existentes se conservan |
| 6 | **Inventario de tratamientos de datos** — real, no declarado | El inventario lista tratamientos, proveedores, países, retención, menores, sensibles, acceso y supresión. Previene fuga en logs, caché, búsqueda y backups | El inventario es de trabajo. La conformidad con legislación de datos requiere dictamen de DAT con profesional habilitado |

## 2. Lo que explícitamente NO autoriza

Habilitar cobro real (el flag `WOMPI_ONLINE_ENABLED` sigue en `false` hasta acto separado con DN-08 firmado y profesional externo), modificar ledger o progreso de KH-11/12, tocar colecciones existentes sin contract tests, ni backfill de aceptaciones históricas.

## 3. Precondiciones técnicas para firmar

| Precondición | Estado | Detalle |
|---|---|---|
| DN-08 (retención documental) firmado | **Pendiente** | Sin DN-08, GN-4 no se abre. Es la única DN que falta de las cinco que exige GN-4 |
| Profesional externo habilitado | **Pendiente** | DN-01/02/04/05 se cerraron por acotación; lo que requiere dictamen externo sigue pendiente |
| Contrato bilateral con Reservas definido | **Parcial** | DA-05 cerró la estructura; la implementación de los tres defectos ([19-acta §1.1](19-acta-cierre-da05-y-dn-01-02-04-05.md)) falta |
| KH-13.4 cerrado | **Pendiente** | Requiere [20-acta](20-acta-gn3-kh13-4.md) firmado y políticas aprobadas |
| Contract tests ambos lados | **Pendiente** | Se preparan como infraestructura; se ejecutan al firmar |

## 4. Trabajo técnico ya preparado (evidencia de ejecución)

| Componente | Estado | Archivo / evidencia |
|---|---|---|
| Mecanismo de `politicas_ref` en snapshot | Definido (DA-05) | `kh11-commerce-core.mjs` en ambas apps |
| Inmutabilidad de revisiones publicadas | Desplegado | Lifecycle `revision-articulo` en Strapi |
| Verificación de sello digest | Implementado | `verificarSelloRevision()` |
| Reversión total (void) end-to-end | Probado en sandbox | E-13E-29 |
| Flag `WOMPI_ONLINE_ENABLED=false` | Activo en producción | E-13E-30 |
| Estructura de ACL editorial | Desplegada | `kh13-editorial-core.mjs`, `kh-governance-core.mjs` |
| Registro de auditoría editorial | Desplegado | `registro-editorial` en Strapi |

## 5. Trabajo pendiente

| Tarea | Responsable | Bloqueante para |
|---|---|---|
| Corregir los 3 defectos de DA-05 ([19-acta §1.1](19-acta-cierre-da05-y-dn-01-02-04-05.md)) | TEC | Cobro por snapshot |
| Implementar aceptación explícita pre-pago | TEC + JUR | KH-13.5.02 |
| Implementar separación de consentimientos | TEC + DAT | KH-13.5.05 |
| Contract tests Formación↔Reservas | TEC | KH-13.5.03 |
| Inventario real de tratamientos | DAT | KH-13.5.06 |
| Conciliación contra API de Wompi | TEC + FIN | KH-13.5.07 |
| DN-08 firmado | JUR + DIR | GN-4 pleno |
| Dictamen de profesional externo | JUR | DN-01/02/04/05 plenos |

## 6. Criterios de aceptación para cerrar KH-13.5

1. Matriz de recorridos con entradas/salidas y casos negativos; no bypass por API
2. Evidencia append-only, idempotencia y recuperación por titular
3. Contract tests ambos lados: firma, emisor, expiración, pertenencia, importes y rechazo de omisiones
4. Recuperación de acuse tras actualización, reinicio y cambio de versión
5. Sin casillas preseleccionadas; rechazo opcional no impide compra
6. Pruebas de dos titulares, revocación, baja y retención
7. Pruebas de contratos previos, paquetes, gratuitos, outbox, agenda, liquidación y rutas sin doble cobro

## 7. Firma

| Acto | Rol | Nombre | Firma | Fecha |
|---|---|---|---|---|
| Aprobación GN-4 con límite (casillas 1–6) | Titular de gate (DIR) | Camilo Saldarriaga | firmado electrónicamente en este documento | 2026-12-07 |
| Revisión jurídica de contratos y aceptaciones | JUR | Camilo Saldarriaga | firmado electrónicamente en este documento (acumulación declarada; competencia externa sigue pendiente según [15-acta §5](15-acta-designacion-titulares-kh13.md)) | 2026-12-07 |
| Revisión de tratamientos de datos | DAT | Camilo Saldarriaga | firmado electrónicamente en este documento (acumulación declarada; competencia externa sigue pendiente según [15-acta §5](15-acta-designacion-titulares-kh13.md)) | 2026-12-07 |
| Revisión de condiciones comerciales | COM/FIN | Camilo Saldarriaga | firmado electrónicamente en este documento (acumulación declarada) | 2026-12-07 |
