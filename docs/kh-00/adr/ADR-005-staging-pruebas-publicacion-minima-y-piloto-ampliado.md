# ADR-005 (Revisado KH-00R.1): Aislamiento Integral de Staging, Estrategia de Pruebas, Publicación Mínima y Piloto Ampliado

- **Estado:** Aprobado (alcance exclusivo: staging — 2026-11-28)
- **Fecha:** 2026-11-27
- **Reemplaza/Amplía:** [`./v1-kh00/ADR-005-entorno-staging-y-pruebas-aisladas.md`](./v1-kh00/ADR-005-entorno-staging-y-pruebas-aisladas.md)

## Contexto

`KH-00R.1` (`AJ-04`, `AJ-05`, `AJ-08`, `AJ-09`) requiere precisar que `staging` exige aislamiento integral en los 13 componentes de infraestructura y datos (no solo una BD aparte), que la suite de **23 casos existentes constituye únicamente el mínimo de regresión** (debiendo aprobarse además todas las pruebas nuevas de cada épica), y que `KH-01.4` (staging) es la primera tarea obligatoria antes de cualquier cambio técnico en `KH-01`.

## Decisión Propuesta

1. **Aislamiento integral de staging (`KH-01.4`, `AJ-08`):**

| Componente | Requisito obligatorio de aislamiento |
|---|---|
| Runtime Node.js | **Node.js 26 Active LTS (`node:26-alpine`)** por seguridad (verificada compatibilidad con `astro 7.4.13` y `@strapi/strapi 5.63.0`) |
| PostgreSQL | Base `formacion_staging`, usuario y permisos independientes sin acceso a `formacion` |
| Strapi | Instancia `formacion_staging_strapi`, configuración y tokens independientes |
| Astro | Instancia `formacion_staging_app` con variables y endpoints de staging |
| Redis | Instancia independiente o aislamiento verificable equivalente (prefijo + DB/instancia dedicada) |
| Sesiones | Cookies (`formacion_staging_session`), secretos y dominios independientes |
| Almacenamiento | Volúmenes privados y públicos independientes (`staging-private-files`, `staging-uploads`) |
| Wompi | Credenciales y webhooks exclusivamente **sandbox** |
| SMTP | Captura de correos (Mailpit/log) o destinatarios controlados; prohibido enviar a clientes reales |
| n8n | Flujos de prueba aislados sin acciones comerciales o CRM productivas |
| SSO | Secretos y emisores de prueba independientes |
| Cloudflare / Nginx | Acceso restringido (no indexable en buscadores, `noindex` / acceso controlado) y rutas independientes |
| Logs | Exclusión estricta de secretos, tokens, URLs firmadas y datos sensibles |
| Datos | Exclusivamente información sintética o anonimizada |

   - **Verificación negativa obligatoria:** pruebas que demuestren que `formacion_staging` no puede leer ni escribir en bases productivas, órdenes reales, cobros reales, sesiones ni volúmenes de producción.

2. **Estrategia de pruebas y gates de calidad (`AJ-09`):**
   - **Regla fundamental:** la suite original de **23 casos (`13` archivos `tests/*.test.mjs`) constituye el mínimo de regresión**. Todo gate de épica exige aprobar los 23 casos base **más todas las pruebas nuevas** (unitarias, integración, seguridad y E2E) correspondientes a dicha épica, ejecutadas dentro de contenedor **Node 26 Active LTS (`node:26-alpine`)** con dependencias reales.
   - No se eliminan ni desactivan pruebas para lograr un resultado positivo; no se cuentan como aprobadas pruebas no ejecutadas; y cualquier gate bloquea si existen fallos críticos/bloqueantes.
   - **Formato obligatorio de informe de evidencia:** commit/versión evaluada, entorno, comando ejecutado, casos ejecutados, aprobados, fallidos, omitidos con justificación, evidencias relevantes y riesgos residuales.

3. **Desacople de publicación mínima (`KH-03.4`) y autorización independiente de producción (`AJ-05`):**
   - `KH-03.4` implementa carga privada + `ResourceVersion` + `CommercialOffer` mínima para desbloquear el Piloto Vertical (`KH-04`) sin esperar el refactor completo de `cursos/[slug].astro` (`KH-05`).
   - Ninguna autorización de trabajo en staging equivale a autorización de despliegue productivo; toda liberación a producción exige informe de cambios, evidencias de pruebas, riesgos residuales, rollback probado y aprobación explícita.

4. **Criterios ampliados del Piloto Vertical (`KH-04.4`):**
   Sobre `tierras-protocolo-vap-propietarios` (gratis) y `ep-guia-acabados-barnizado` (COP 25.000):
   - **`CA-1` a `CA-6` (Base):** almacenamiento privado fuera de `/uploads`, ACL `401`/`403`/`200`, idempotencia dual ante reintentos y concurrencia, visibilidad en biblioteca unificada (`/mi-aprendizaje` + `mi-cuenta/aprendizaje`), revocación inmediata ante reembolso y cero regresión en URLs/APIs existentes.
   - **`CA-7` (Recuperación transaccional y eventos fuera de orden):** caída simulada de `formacion_staging_app` -> retención en `pago_eventos` -> reconciliación exitosa; más verificación de que un evento tardío `paid` no reactiva una concesión previamente revocada.
   - **`CA-8` (Múltiples derechos e independencia N:1):** 2 concesiones activas sobre el mismo recurso/matrícula -> revocación de 1 origen -> el acceso continúa válido (`200`) y se conserva el progreso académico.
   - **`CA-9` (Políticas de acceso por versión `AJ-07`):** adquirir `1.2.0` -> probar acceso a `1.0.0` (no incluida en `minor_updates` por defecto), `1.1.0` (no incluida), `1.2.0` (incluida), `1.2.1` (incluida), `1.3.0` (incluida), `2.0.0` (no incluida en `minor_updates`), versión archivada (conservada para comprador histórico), cambio posterior de licencia (snapshot intacto), concesión expirada (`403`) y múltiples concesiones con distinto alcance.
   - **`CA-10` (Integridad y apertura del producto):** el binario descargado coincide con `sha256` registrado y abre válidamente como PDF legible.

## Consecuencias

- Garantiza staging 100% seguro, pruebas sin falsos positivos ni omisiones y piloto vertical exhaustivo antes de liberar V1.
