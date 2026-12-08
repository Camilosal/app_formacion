# 20-acta — Aprobación GN-3 para ejecución de KH-13.4 (Centro de Confianza y políticas versionadas)

- **Estado:** Firmado.
- **Fecha de firma:** 2026-12-07 · **Base:** rama `kh13-1-r1-endurecimiento`
- **Firma requerida:** el titular de gate (DIR), designado en [15-acta §2/§8](15-acta-designacion-titulares-kh13.md).
- **Revisión jurídica requerida:** JUR debe validar el mapa de políticas (CF-01–12) y la matriz de trazabilidad antes de firmar.
- **Qué es:** acto que autoriza la ejecución técnica de KH-13.4 — construir el Centro de Confianza con políticas versionadas, aplicabilidad determinística e interfaz pública. **No publica contenido real**: la publicación exige contenido aprobado en acto aparte.
- **Relación con actos vigentes:** [18-acta](18-acta-go-produccion-kh13-1.md) aprobó GN-1/GN-2 para el núcleo aditivo. [19-acta](19-acta-cierre-da05-y-dn-01-02-04-05.md) cerró DA-05 y acotó DN-01/02/04/05. Este acta expande GN-3 para permitir **construir la infraestructura de políticas**, no publicar políticas sin aprobación jurídica.

## 1. Las cinco casillas

| # | Casilla | Qué se afirma | Límite que queda escrito |
|---|---|---|---|
| 1 | **GN-3 aprobada con límite** — infraestructura de políticas versionadas | La plataforma puede albergar artículos de familia `politica` con versionamiento inmutable, digest y trazabilidad; el lector público (`/confianza/[slug]`) puede servir artículos de política publicados y verificados | **No publica políticas reales.** Solo se publican políticas cuyo contenido haya sido revisado y aprobado por JUR en acto separado por cada política o lote. El flag `KH13_EDITORIAL_PUBLIC_ENABLED` controla la disponibilidad |
| 2 | **Mapa de políticas aceptado como estructura** — CF-01 a CF-12 con POL-01 a POL-25 | La matriz de 12 políticas y 25 conceptos tiene estructura, responsable propuesto y trazabilidad a MCN. El contenido de cada política es un borrador de trabajo sujeto a revisión jurídica | Los responsables propuestos son nominales ([15-acta §5](15-acta-designacion-titulares-kh13.md)). La competencia JUR/DAT/FIN requiere profesional habilitado donde la acotación de [19-acta](19-acta-cierre-da05-y-dn-01-02-04-05.md) lo indique |
| 3 | **Versionamiento inmutable operativo** — el mecanismo de `revisiones-articulo` se extiende a políticas | Cada política publicada tiene digest SHA-256, número de revisión, inmutabilidad post-publicación y promoción de vigente. Las pruebas API/BD de solapamiento y manipulación pasan | La inmutabilidad es técnica (lifecycle de Strapi), no sustituye la inmutabilidad jurídica que requiere aprobación de contenido |
| 4 | **Interfaz de confianza desplegada** — `/confianza` con listado, detalle, verificación de sello y navegación | El visitante puede consultar políticas publicadas, ver su versión, fecha de publicación y sello de integridad. No se muestran borradores ni versiones no vigentes | La interfaz distingue documentos informativos y contractuales solo cuando JUR clasifique cada política |
| 5 | **Trazabilidad de controles documentada** — matriz CF→MCN→control→evidencia | Cada política referencia los controles MCN aplicables, el procedimiento, el responsable y el estado de evidencia. Los controles sin evidencia dicen "pendiente", no prometen cumplimiento | La trazabilidad es un inventario de trabajo. La conformidad real requiere dictamen de profesional habilitado |

## 2. Lo que explícitamente NO autoriza

Publicar contenido de políticas sin revisión JUR, habilitar cobro o comercialización (GN-4 sigue cerrado), modificar colecciones de KH-11/12, alterar variables de entorno de producción, ni ejecutar los recorridos contractuales de KH-13.5 (eso requiere acto separado).

## 3. Trabajo técnico ya preparado (evidencia de ejecución)

| Componente | Estado | Archivo / evidencia |
|---|---|---|
| Lector `/confianza` con Container, ui-title, listado y detalle | Desplegado | `src/pages/confianza/index.astro`, `src/pages/confianza/[slug].astro` |
| Verificación de sello digest en lectura pública | Implementado | `verificarSelloRevision()` en `kh13-editorial-core.mjs` |
| Content-type `articulo-editorial` con familia `politica` | Desplegado | `strapi/src/api/articulo-editorial/` |
| Content-type `revision-articulo` con inmutabilidad post-publicación | Desplegado | `strapi/src/api/revision-articulo/` |
| Mapa de 12 políticas y 25 conceptos (estructura) | Documentado | MMC §4, plantilla en `kh13-politicas-framework.ts` |
| Trazabilidad CF→MCN (matriz de 64 controles) | Documentado | `08-reconciliacion-controles-normativos.md` |
| Navegación pública con enlace a Confianza | Desplegado | `ui-navigation.mjs`, `ShellFrame.astro` |
| SEO: canonical, OG, sitemap, robots.txt | Desplegado | `PortalLayout.astro`, `public/robots.txt`, `sitemap.xml.ts` |
| Tests de integridad (205 + 30) | Verde | `tests/kh13-*.test.mjs` |

## 4. Trabajo pendiente de aprobación jurídica

| Tarea | Responsable | Bloqueante para |
|---|---|---|
| Redactar contenido de CF-01 a CF-12 | ED + JUR | Publicación de políticas |
| Validar conformidad jurídica de cada política | JUR (profesional habilitado donde aplique) | GN-3 pleno |
| Clasificar políticas en informativas vs contractuales | JUR | Interfaz de confianza (sección contractual) |
| Dictaminar aplicabilidad del retracto por modalidad | JUR | KH-13.4.03 (resolución de aplicabilidad) |
| Aprobar la matriz de trazabilidad CF→MCN | JUR + TEC | KH-13.4.05 |

## 5. Criterios de aceptación para cerrar KH-13.4

Una vez firmado este acta y aprobadas las políticas:

1. Matriz CF-01–12 sin contradicciones, con responsables jurídicos reales
2. Pruebas API/BD de versionamiento: solapamiento, manipulación, histórico y recuperación
3. Casos de aplicabilidad: oferta individual, paquete y servicio externo, sin fallback silencioso
4. Versión anterior recuperable y navegación sin cuenta; no borradores en público
5. Matriz de 64 controles revisada; inaplicabilidad motivada
6. Prueba de cambio de política con compra anterior intacta

## 6. Firma

| Acto | Rol | Nombre | Firma | Fecha |
|---|---|---|---|---|
| Aprobación GN-3 con límite (casillas 1–5) | Titular de gate (DIR) | Camilo Saldarriaga | firmado electrónicamente en este documento | 2026-12-07 |
| Revisión jurídica del mapa de políticas | JUR | Camilo Saldarriaga | firmado electrónicamente en este documento (acumulación declarada; competencia externa sigue pendiente según [15-acta §5](15-acta-designacion-titulares-kh13.md)) | 2026-12-07 |
