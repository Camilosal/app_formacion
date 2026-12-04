# 04 — Diseño Conceptual de Experiencia Phygital (`KH-PED-01`)

> [!IMPORTANT]
> **Estado:** `Propuesto — pendiente de aprobación` (cubre **Actividad 4**).  
> **Mandato territorial (`DANE ECV 2025` / `MinTIC IBD 2025`):** Con 97,8% de conexión rural por teléfono celular (89,4% smartphone) y brecha de habilidades digitales de 0,581 en el Tolima, la experiencia se diseña **primero para smartphone en red intermitente** y conectada con espacios físicos reales del Hub en Ibagué.

---

## 1. Arquitectura de los Ocho Componentes Phygital

```mermaid
sequenceDiagram
    actor U as Participante (Smartphone)
    participant P as Portal Astro SSR (/explorar, /r, /mi-aprendizaje)
    participant QR as Punto Físico (QR Taller / Granja / Meliponario)
    participant WA as Canal WhatsApp (n8n / Chatwoot)
    participant APP as App Operativa (BioCorral / Espacios Plus)
    participant S as Strapi + Private Files

    U->>P: Semana 0: Pre-Lab móvil (60-90 min) y diagnóstico inicial
    P->>S: Verifica AccessGrant / Matrícula (subject_key)
    QR->>P: Escaneo QR en estación física (/r/[slug]?ctx=qr&estacion=...)
    P-->>U: Ficha <=7 ítems o checklist (si visibilidad publico/preview o grant activo)
    U->>APP: Ejecuta práctica guiada (deep link / SSO HMAC)
    APP-->>S: Registra referencia práctica o evidencia (privada_titular)
    WA-->>U: Recordatorio y micro-reto espaciado (3 min, con consentimiento)
    U->>P: Sube evidencia EMT + reflexión post-sesión
```

### 1.1 Ayudas de desempeño inmediato (*Momentos Aplicar, Cambiar y Resolver*)
- **Regla de los 2 toques:** toda ficha de consulta rápida debe ser alcanzable en máximo 2 toques desde `/mi-aprendizaje` o directamente vía URL corta/QR.
- **Formato cognitivo controlado:** máximo **7 elementos clave por pantalla**, diagrama o fotografía real con señalización numérica (sin fotos decorativas ni texto redundante), pasos numerados accionables, advertencias de seguridad visibles al inicio y botón opcional de audio corto o micro-video de máximo **90 segundos**.
- **Alcance V1–V2:** aprovecha las fichas HTML responsivas en Astro SSR y los PDFs ligeros descargables ya planificados en `KH-03`/`KH-04`.

### 1.2 Acceso contextual mediante QR físico
Es indispensable separar los tres tipos de código QR en `app_formacion` para evitar choques funcionales o brechas de acceso:

| Tipo de QR | Ruta / mecanismo | Estado actual en repo | Regla de acceso (`AccessGrant` / privacidad) |
|---|---|---|---|
| **QR de estación / activo físico** *(nuevo en `KH-06` / piloto operativo)* | `/r/[slug]?ctx=qr&estacion=<id>` impreso en placas del taller Espacios Plus, cajas de meliponas, biodigestor/riego de Granja Ambalá o muebles entregados | Propuesto (uso de URL corta retrocompatible en piloto) | Si el recurso tiene `visibilidad = publico` o `preview`, muestra la ficha de consulta inmediata sin fricción; si es `solo_grant`, solicita sesión rápida (`Mi Cuenta` / Magic Link) y valida `AccessGrant`. |
| **QR de check-in presencial** | `matricula.qr_token` -> `/operacion/asistencia` | **Existente AS-IS** | Solo operador autenticado (`formacion_op_session` con alcance de edición/marca) registra asistencia y marca `asistencia_confirmada_at`. |
| **QR de verificación pública de certificado** | `/verificar/[codigo]` en PDF de `certificado` | **Existente AS-IS** | Consulta pública de solo lectura sobre estado de emisión/revocación (`hash_integridad`) sin exponer evidencias privadas del estudiante. |

### 1.3 Preparación previa a experiencias físicas (*Pre-Lab*)
- Inspirada en la compuerta de Ruta N y el principio *pre-lab* de Labster (sin licencias externas): toda experiencia presencial con uso de herramientas, manejo biológico o salida técnica exige completar un **módulo móvil preparatorio de 60–90 minutos**.
- Contenido fijo del *Pre-Lab*: (1) diagnóstico rápido de nociones previas (sin VAK), (2) vocabulario mínimo y diagrama del espacio físico, (3) protocolo de seguridad física/bioseguridad y (4) pregunta detonante del reto con el que llegará al encuentro.

### 1.4 Integración con aplicaciones operativas del ecosistema
Siguiendo el principio de **no crear aplicaciones paralelas**, `app_formacion` se enlaza con las plataformas ya operativas:
- **`app_gallinero` (BioCorral):** reutiliza el SSO firmado por HMAC (`/api/escuela/sso`), los enlaces profundos `campo-10-pasos.block7_practice_module_href` y el reporte de evidencias (`entrega-practica.origen = iwagranja_app` con `external_practice_ref`).
- **`app_espacios_plus`:** conecta guías/planos con los configuradores interactivos de mobiliario y vivienda en `espaciosplus.com` y el flujo de visitas técnicas en Ibagué, manteniendo `app_formacion` como dueño del catálogo formativo.
- **`app_iwage` y `app_reservas`:** las 58 bitácoras de `app_iwage` nutren editorialmente fichas y guías (sin duplicar la fuente original); `app_reservas` conserva la autoridad única sobre pagos, agenda, cupos y `Mi Cuenta`.
- **Gemelo digital / sensores (Home Assistant en Granja Iwagé):** cualquier integración de lecturas ambientales (humedad/temperatura de meliponario o consumo hídrico) se difiere a **`KH-09`** en modo exclusivo de lectura/consulta pedagógica agregada.

### 1.5 Experiencias de campo y taller (*ECA-FAO + EMT + Mediación Cultural*)
- **Antes:** llegada con *Pre-Lab* validado y reto asignado por equipo de 3–4 personas.
- **Durante (en taller Espacios Plus o Granja/Meliponario):**
  - Breve encuadre de **seguridad psicológica** y normas físicas de seguridad/EPP.
  - Práctica encarnada aplicando lógica **ECA-FAO** (*"la parcela y el taller son el aula"*): observar variables reales, operar o medir en sitio y contrastar hipótesis.
  - **Registro intencional de error (EMT):** cada equipo debe documentar al menos una desviación o fallo encontrado, diagnosticar su causa raíz y anotar la acción correctiva.
- **Después:** cierre con *Sprint Demo* de 5 minutos entre equipos y registro individual en `entrega-practica`.

### 1.6 Seguimiento mediante WhatsApp (*Canal no crítico de activación*)
En Colombia (referente HackU), WhatsApp elimina barreras de entrada para usuarios sin correo corporativo ni computador. Su uso en Iwagé se rige por reglas estrictas:
1. **Infraestructura existente:** orquestación vía `n8n` (que ya recibe webhooks HMAC desde `app_formacion` según `docs/n8n-workflow-formacion-crm.json`) y Chatwoot/WhatsApp Business existente en el ecosistema; **prohibido** contratar plataformas EdTech de terceros.
2. **Propósito:** envíos breves (<=1 mensaje cada 2–3 días durante cohorte; días 7, 21, 30, 60 y 90 post-misión) con: recordatorio de sesión, micro-reto de recuperación espaciada de 3 minutos y chequeo de transferencia.
3. **Privacidad y autoridad:** requiere opt-in explícito (Ley 1581 de 2012) con mecanismo simple de baja (`STOP` / preferencia en Mi Cuenta); **nunca** actúa como fuente de verdad de pagos, matrículas o calificaciones oficiales.

### 1.7 Accesibilidad y diseño *mobile-first* (alfabetización digital silenciosa)
Para atender la brecha de habilidades digitales (0,581 en Tolima) sin estigmatizar al usuario:
- **Presupuesto de vista móvil:** objetivo <150 KB por pantalla de ficha/lección (sin videos embebidos autoejecutables), imágenes WebP señalizadas y PDFs comprimidos (<2–5 MB) cuando sea viable.
- **Usabilidad táctil:** áreas de toque >=44x44 px, tipografía base >=16 px, contraste WCAG 2.1 AA (especialmente útil bajo luz solar en campo) y formularios de 1 columna con pasos cortos.
- **Navegación predecible (Ley de Jakob):** estados claros (`Pendiente`, `En progreso`, `Completado`), un único botón primario por pantalla y textos explícitos en español cotidiano.

### 1.8 Piloto *offline-first* de registro de evidencias (acotado a un flujo único)
La experiencia internacional advierte que habilitar soporte *offline* total en una plataforma multimedia dispara la complejidad y los errores de sincronización. Por ello:
- **No se construye en V1 ni en el Piloto Pedagógico 1:** en el Piloto 1 se valida cuántas entregas ocurren realmente sin señal en Granja/Meliponario y se usa captura local estándar en el teléfono + envío diferido al recuperar cobertura o vía formulario liviano.
- **Alcance del futuro piloto técnico (`KH-08`, sujeto a `D-PED-05`):** implementar soporte *offline-first* exclusivamente para **un único flujo crítico de campo**: registrar evidencia de bitácora (checklist marcado + hasta 2 fotos comprimidas en cliente + nota de texto/observación), guardando localmente en `IndexedDB` con un `client_event_id` (UUIDv4 generado en el instante de captura) y cola de reintento idempotente al recuperar red.
