# ADR-003 (Revisado KH-00R.1): Almacenamiento Privado de Activos y Evidencias Estudiantiles + Seguridad Perimetral

- **Estado:** Aprobado (alcance exclusivo: staging — 2026-11-28)
- **Fecha:** 2026-11-27
- **Reemplaza/Amplía:** [`./v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md`](./v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md)

## Contexto

`KH-00` detectó la falta de montaje `/app/private-files` en `formacion_app` y el bypass ACL en `/uploads` para recursos descargables; `KH-00R` confirmó además que `src/pages/api/aula/entregas.ts:88-90` sube evidencias estudiantiles a `/public/uploads`. `KH-00R.1` (`AJ-04`, `AJ-10`) exige precisar la matriz de rutas perimetrales, el control granular de acceso a evidencias por rol/marca/programa, los requisitos de tokens Strapi y la secuencia obligatoria de ejecución de `KH-01`.

## Decisión Propuesta

1. **Orden obligatorio de ejecución en `KH-01` (`AJ-04`):**
   - `KH-01.4` (staging y línea base) -> `KH-01.1` (mount privado) -> `KH-01.2` (protección de activos) -> `KH-01.3` (protección de evidencias estudiantiles) -> `KH-01.5` (perímetro Nginx, footer y token granular) -> `GATE-KH-01`.

2. **Almacenamiento privado y segregación estricta:**
   - Montar `./data/app_formacion/strapi/private-files:/app/private-files` en `formacion_app` (y en `formacion_staging_app` con volumen independiente).
   - `/app/private-files/recursos/<recursoSlug>/<semver>/<uuid>-<archivo>`: para `KnowledgeAsset` (`solo_grant`).
   - `/app/private-files/evidencias/<subjectKey>/<entregaId>/<uuid>-<archivo>`: para archivos de `entrega-practica`.
   - `/public/uploads`: exclusivamente portadas y activos públicos (`visibilidad = publico`).

3. **Matriz de rutas y consumidores autorizados (`AJ-10`):**

| Ruta o servicio | Política objetivo |
|---|---|
| `/admin` | Acceso administrativo restringido (evaluar Cloudflare Access / red privada sin romper Strapi Admin) |
| `/users-permissions` | No exponer innecesariamente al público desde Nginx |
| `/content-type-builder` | Acceso administrativo restringido (bloqueado en proxy público en producción) |
| `/uploads` | Exclusivamente activos públicos (`Cache-Control: public`) |
| `/app/private-files` | Sin exposición HTTP directa (solo filesystem interno) |
| `/api/assets/[assetKey]/download` | Autorización por sesión (`formacion_session`) + `AccessGrant` válido + `version_scope` |
| `/api/evidencias/[entregaId]/archivo` | Titularidad (`subject_key`) o permiso explícito de revisión |
| `/operacion` | Acceso de operador autenticado (`formacion_op_session`) |
| API interna Strapi | Acceso desde servicios autorizados en red Docker interna con token granular |

   - **Inspección previa obligatoria:** antes de aplicar bloqueos en `nginx.conf`, inspeccionar en staging las dependencias reales de `/admin`, plugins de Strapi, BFF Astro y `/operacion` para no romper flujos legítimos. Evaluar uso de Cloudflare Access u otro mecanismo ya disponible en el ecosistema sin introducir servicios nuevos innecesarios.

4. **Control de acceso a evidencias estudiantiles (`AJ-10`):**
   - Un operador autenticado **no** obtiene automáticamente acceso a todas las evidencias de todos los estudiantes.
   - `GET /api/evidencias/[entregaId]/archivo` verificará: (a) si es estudiante, coincidencia exacta de `subject_key` con la matrícula propietaria; (b) si es operador, verificación explícita por **rol**, **marca o programa asignado** y **responsabilidad de revisión**.
   - **Autorización legacy por matrícula:** limitada estrictamente a recursos aún no migrados durante transición y **nunca** permite eludir un `AccessGrant` revocado o suspendido.

5. **Tokens Strapi y limpieza de footer (`AJ-10`):**
   - El token usado por `app_formacion` debe tener permisos mínimos por colección, estar limitado a operaciones requeridas, sin acceso a configuración global del sistema, con política de expiración y rotación, revocable y gestionado fuera del repositorio.
   - Retirar `<a href="/admin">CMS Strapi</a>` en `src/components/PortalLayout.astro:132` tras aprobar `D-07`, y ocultar enlaces de `/operacion` a usuarios sin permisos (medida de higiene UX, no sustituto de seguridad perimetral).

## Consecuencias

- Cero exposición pública de propiedad intelectual ni de evidencias privadas de estudiantes.
- Despliegue ordenado sobre staging evitando romper Strapi Admin o Studio durante el endurecimiento de Nginx.
