# 02. Arquitectura AS-IS, Arquitectura TO-BE y Mapa de Fuentes de Verdad

> Documento histórico de auditoría. Sus propuestas técnicas pueden haber sido sustituidas por KH-00R, KH-00R.1 y los ADR vigentes. Consultar el índice documental antes de implementar.

---

## 1. Diagrama de Arquitectura Actual (AS-IS)

```mermaid
flowchart TD
    User["Usuario / Productor / Cliente"] -->|"HTTPS formacion.iwage.co"| CF["Cloudflare Tunnel / CDN"]
    User -->|"HTTPS reservas.iwage.co/mi-cuenta"| ReservasWeb["reservas_web (Astro SSR + Nginx)"]
    User -->|"HTTPS biocorral.iwage.co"| IwaGranja["app_gallinero (IwaGranja Next.js)"]
    User -->|"HTTPS *.iwage.co"| IwageWeb["iwage_web (Astro SSR)"]

    CF -->|"HTTP 127.0.0.1:4328"| FormacionNginx["formacion_web: Nginx (:80)"]
    FormacionNginx -->|"/admin, /upload, /users-permissions"| FormacionStrapi["formacion_strapi (Strapi v5 :1337)"]
    FormacionNginx -->|"/uploads/* (bypass ACL)"| FormacionStrapi
    FormacionNginx -->|"/, /p/*, /aula/*, /api/*"| FormacionAstro["formacion_web: Astro SSR (:4328)"]

    FormacionAstro -->|"REST + full-access token"| FormacionStrapi
    FormacionAstro -->|"Sesiones, Magic Link, Nonces, Caché"| Redis["redis_app (:6379)"]
    FormacionStrapi -->|"DB formacion"| Postgres["sostenibilidad_db (PostgreSQL 16)"]
    FormacionStrapi -->|"Mount /app/private-files (NO montado en formacion_web)"| PrivateVol["strapi/private-files (Host)"]
    FormacionStrapi -->|"Webhook cache-invalidate"| FormacionAstro

    FormacionAstro -->|"POST /api/clientes/asegurar-formacion, /api/reservas, /api/ordenes"| ReservasWeb
    ReservasWeb -->|"SSO HMAC 60s + /api/integrations/reservas/*"| FormacionAstro
    IwaGranja -->|"SSO HMAC 60s (/auth/sso)"| FormacionAstro
    IwageWeb -->|"GET /api/public/programas"| FormacionAstro

    ReservasWeb -->|"DB reservas"| Postgres
    ReservasWeb -->|"Pagos online + Webhooks"| Wompi["Pasarela Wompi"]
    FormacionAstro -->|"Webhooks HMAC eventos formación"| N8N["n8n_app (:5678)"]
    FormacionAstro -->|"Magic Links y Bienvenida"| SMTP["Servidor SMTP"]
```

---

## 2. Diagramas de Secuencia de Flujos Críticos

### 2.1 Autenticación Unificada (SSO desde Mi Cuenta `reservas.iwage.co`)

```mermaid
sequenceDiagram
    participant U as Usuario
    participant R as reservas_web (Mi Cuenta)
    participant F as formacion_web (Astro SSR)
    participant Red as redis_app
    participant S as formacion_strapi

    U->>R: Abre /mi-cuenta/aprendizaje (sesión portal_session)
    R->>F: GET /api/integrations/reservas/mis-cursos?email=... (HMAC)
    F->>S: Consulta estudiante + matrículas + programas
    S-->>F: Datos de matrículas y progreso
    F-->>R: JSON matrículas y recomendados
    U->>R: Clic en "Entrar al aula" o recurso
    R->>R: Firma payload SSO (email, nombre, nonce, exp=60s)
    R-->>U: 302 Redirect a formacion.iwage.co/auth/sso?source=reservas&payload=...&sig=...
    U->>F: GET /auth/sso
    F->>F: Verifica HMAC-SHA256 y expiración
    F->>Red: SET frm:sso:nonce:reservas:<nonce> EX 120 NX
    F->>S: Upsert estudiante por email ($eqi)
    F->>Red: SET frm:session:<token> EX 7d
    F-->>U: 302 Set-Cookie formacion_session -> /aula/... o /mi-aprendizaje
```

### 2.2 Flujo Objetivo (TO-BE) de Adquisición Paga -> `AccessGrant` -> Descarga Segura

```mermaid
sequenceDiagram
    participant U as Usuario
    participant F as formacion_web (Astro SSR)
    participant R as reservas_web + Wompi
    participant S as formacion_strapi
    participant Priv as Almacenamiento Privado (/app/private-files)

    U->>F: POST /api/checkout/iniciar (offerCode / recursoSlug)
    F->>R: Asegura cliente y crea Orden/Reserva con metadata (resourceId, offerId, versionId)
    R-->>F: Retorna checkout_url de Wompi
    U->>R: Completa pago en Wompi
    R->>R: Webhook Wompi aprobado
    R->>F: POST /api/integrations/reservas/access-grant (HMAC + eventId idempotente)
    F->>S: Transacción: evento-inbox + Upsert estudiante + AccessGrant (y Matrícula si aplica)
    S-->>F: AccessGrant activo
    F-->>R: 200 OK {grantCode, grantStatus: "active"}
    U->>F: GET /api/assets/{assetKey}/download (cookie formacion_session)
    F->>S: Verifica AccessGrant vigente o recurso público + resuelve archivo y sha256
    F->>Priv: Lee stream desde almacenamiento privado (fuera de /uploads público)
    F-->>U: 200 Stream binario (no-store, nosniff, Content-Disposition)
```

---

## 3. Diagrama de Arquitectura Objetivo (TO-BE — Iwagé Conocimiento)

```mermaid
flowchart TD
    User["Usuario / Productor / Cliente"] -->|"HTTPS formacion.iwage.co"| CF["Cloudflare Tunnel"]
    User -->|"Mi Cuenta Unificado (reservas.iwage.co)"| ReservasWeb["reservas_web (Identidad + Comercio + Reservas)"]
    Ecosystem["Portales Ecosistema (iwage.co, espaciosplus.com, camilosaldarriaga.com, biocorral.iwage.co)"] -->|"API Catálogo + SSO"| FormacionNginx

    CF --> FormacionNginx["formacion_web: Nginx (:80)"]
    FormacionNginx -->|"/uploads/privado -> 403"| Deny["Bloqueo directo"]
    FormacionNginx -->|"/uploads/public/* (solo portadas)"| FormacionStrapi["formacion_strapi (Strapi v5)"]
    FormacionNginx -->|"/api/assets/*/download, /p/*, /r/*, /mi-aprendizaje, /aula/*"| FormacionAstro["formacion_web: Astro SSR (:4328)"]

    FormacionAstro -->|"KnowledgeResource, ResourceVersion, KnowledgeAsset, CommercialOffer, AccessGrant, LearningProgram, EventEdition"| FormacionStrapi
    FormacionAstro -->|"Lectura directa protegida por ACL"| PrivateVol["Volumen Privado Montado en Ambos (/app/private-files)"]
    FormacionStrapi -->|"Escritura / Gestión de activos privados"| PrivateVol
    FormacionStrapi -->|"DB formacion"| Postgres["sostenibilidad_db (PostgreSQL 16)"]
    FormacionAstro -->|"Sesiones, ACL Cache, Rate Limit, Catálogo"| Redis["redis_app (:6379)"]

    FormacionAstro <-->|"Sync ofertas, checkout y webhooks AccessGrant HMAC"| ReservasWeb
    ReservasWeb -->|"Wompi"| Wompi["Wompi"]
    FormacionAstro -->|"Eventos CRM / Descargas / Certificados"| N8N["n8n_app"]
```

---

## 4. Mapa de Fuentes de Verdad y Responsabilidades (TO-BE)

| Dominio funcional | Sistema Fuente de Verdad (SoR) | Responsabilidad estricta | Sistemas consumidores (solo lectura / proyección) |
|---|---|---|---|
| **Identidad de usuario final, credenciales y perfil base** | `app_reservas` (`users-permissions` + `clientes` en DB `reservas`) | Registro, login con contraseña, recuperación de clave, perfil base (`nombre`, `email`, `telefono`, `clienteId`) | `app_formacion` (proyecta `estudiante` por `email` como caché de identidad local) |
| **Sesión federada y SSO entre apps** | `app_reservas` + `app_gallinero` (emisores SSO) / `app_formacion` (sesión Redis `frm:session:*`) | Emisión de tokens SSO firmados HMAC (60s) y validación anti-replay en Redis; Magic Link para entrada directa sin clave | N/A |
| **Catálogo transversal de conocimiento (`KnowledgeResource`)** | `app_formacion` (`formacion_strapi`) | Taxonomía de tipos (curso, guía, protocolo, plano, formato, kit, taller, evento, programa), marca origen, categorías, SEO, slugs canónicos | `app_iwage`, `app_reservas`, `app_espacios_plus`, `app_marca_personal` |
| **Versionado y archivos entregables (`ResourceVersion`, `KnowledgeAsset`)** | `app_formacion` (`formacion_strapi` + almacenamiento `/app/private-files`) | Control de versiones (`v1.0.0`, `changelog`), metadatos técnicos, checksum `sha256`, almacenamiento privado de binarios | `app_formacion` BFF (sirve stream tras validar `AccessGrant`) |
| **Ofertas comerciales (`CommercialOffer`)** | `app_formacion` (definición comercial) -> sincronizada a `app_reservas` (`recursos_reservables`) | Definir modalidades de acceso (gratis, pago único, suscripción/entitlement, presencial por cohorte, incluido en compra), precio COP y vigencia | `app_reservas` (usa su copia sincronizada `recursos_reservables` como catálogo de cobro en checkout) |
| **Órdenes, pagos, pasarela Wompi, disponibilidad horaria, cupos y reservas** | `app_reservas` (`ordenes`, `pagos`, `reservas`, `disponibilidades`) | Cálculo de totales, cupones, transacciones Wompi, reembolsos, control de cupos y agenda presencial | `app_formacion` (consulta disponibilidad en vivo y reacciona a webhooks firmados) |
| **Derechos de acceso (`AccessGrant`) y Matrículas** | `app_formacion` (`concesiones_acceso` + `matriculas`) | Conceder, consultar, expirar o revocar acceso a un `KnowledgeResource`/`ResourceVersion` tras evento de pago, gratuito, beca o suscripción | `app_reservas` (`/mi-cuenta/aprendizaje` consulta `GET /api/integrations/reservas/mi-biblioteca`) |
| **Currículo, aula interactiva, progreso, entregas y certificados** | `app_formacion` (`programas`, `modulos`, `lecciones`, `progresos`, `entregas`, `certificados`) | Renderizado pedagógico, seguimiento de avance, revisión práctica y emisión/verificación de certificados PDF+QR | `app_reservas` (muestra resumen de progreso y link a certificado PDF) |
| **Ediciones de talleres, cohortes y eventos (`EventEdition`)** | `app_formacion` (`ediciones-cohortes`) + `app_reservas` (slots/cupos) | Fechas, sede/URL, instructor, QR check-in en `app_formacion`; cupos y reservas horarias en `app_reservas` | `app_iwage` (vigencia de talleres en vitrinas) |
| **Artículos editoriales, bitácoras y contenido de marca no empaquetado** | `iwage_strapi`, `espacios_plus_strapi`, `marca_personal_strapi` | Mantener artículos de blog/bitácoras/jardín digital en su CMS origen; referenciados mediante `referencia-externa` o enlace canónico sin duplicar contenido | `app_formacion` (enlaza sin copiar texto editorial completo) |
| **CRM, automatización y notificaciones transaccionales** | `n8n` + `SMTP` (`nodemailer`) + `twenty_crm` | Orquestar seguimiento post-descarga, post-matrícula y notificaciones | Disparado vía webhooks HMAC desde `app_formacion` |
