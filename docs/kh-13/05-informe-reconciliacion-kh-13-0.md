# KH-13.0 — Reconciliación arquitectónica, funcional, editorial y normativa

> Denominación de trabajo solicitada: KH-12.0 editorial. Se propone KH-13.0 para evitar la colisión comprobada con KH-12 de ADR-010. En el corte original la renumeración requería aprobación; posteriormente el titular adoptó KH-13 y solicitó centralizar ADR-011. No se cambia ningún archivo del repositorio en esta edición.


> **Nota de centralización documental (2026-12-06):** copia de la versión de origen 0.1.0, con ajuste de referencias editoriales y ubicación para KH-13. ADR-010/KH-12 conservan su significado de rutas aplicadas; ADR-011/KH-13 corresponden a la capa editorial. Esta edición de organización no aprueba decisiones técnicas, políticas ni gates. Véase [CHANGELOG.md](CHANGELOG.md).

## 0. Control documental

| Campo | Valor |
|---|---|
| ID provisional | KH-13.0 (anteriormente KH-12.0 editorial) |
| Versión | 0.1.0 |
| Corte | 2026-12-06 |
| ADR rector | ADR-011 v0.1.0 — propuesta, no aprobada |
| Estado | Reconciliación estática bilateral; diseño físico y validación efectiva pendientes |
| Dictamen | GO condicionado para diseño detallado no destructivo y producción de borradores; NO-GO para apertura comercial |
| Formación | `ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1` |
| Reservas | `10b181579f579980d75f821c4cc15683b5dd364d` |

### 0.1. Método y alcance

Se inspeccionaron árboles completos no truncados de `main` en ambos repositorios, archivos seleccionados, esquemas, contratos y actas versionadas; se leyeron los cinco Markdown rectores locales (WP-IC-001, BM-IC-001, MMC-IC-001, MCN-IC-001, ADR-011). Se distingue evidencia directa de código (E), evidencia declarada en acta (A), inferencia o brecha en superficies inspeccionadas (B), propuesta (P). Ausencia en el inventario de rutas/colecciones no prueba inexistencia en otros servicios o configuraciones del servidor. No se ejecutaron pruebas, no se consultó la BD ni se inspeccionó la interfaz en vivo; no se verificaron valores de entorno ni políticas del dominio raíz. No se repite ni sustituye la revisión jurídica de MCN; sus fuentes y aplicabilidad deben validarse antes de aprobar políticas. No se modificó código, producción ni documentación original.

### 0.2. Reconciliación de identificadores

| Referencia previa | Referencia propuesta | Tratamiento |
|---|---|---|
| ADR-009 / KH-11 | Sin cambio | Acompañamiento |
| ADR-010 / KH-12 | Sin cambio | Rutas agregadoras; programa existente |
| ADR-011 / KH-12 editorial | ADR-011 / KH-13 | Renumerar exclusivamente referencias editoriales, previa aprobación |
| KH-12.0–12.12 editorial | KH-13.0–13.12 | Equivalencia uno a uno de sufijos |
| WP, BM, MMC, MCN, AY, CF, POL, INS, GLO, REQ, T, NC, DN, DA, GN | Sin cambio | Mantener identidad y trazabilidad |

El árbol de Formación contiene `docs/kh-12/README.md`, plan, especificaciones 2A/B/C y gates de rutas. No se encontró `docs/kh-13/` ni ADR-011 en el árbol consultado. No sobrescribir los documentos de ADR-010 ni renumerar sus IDs D-KH12. Registrar el alias histórico solo en los cinco entregables editoriales; revisar cada referencia según su significado, nunca reemplazar globalmente `KH-12`. Propuesta: `docs/kh-13/05-informe-reconciliacion-kh-13-0.md` y ADR-011 en `docs/kh-13/ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md`.

## 1. Resumen ejecutivo

El portal dispone de un núcleo funcional considerable, incluyendo rutas y acompañamiento. La capa editorial no requiere otra aplicación. Reusar Strapi, Astro, sesiones, roles, componentes UI, ayuda existente, snapshots, eventos, revisión de pagos y experiencia de Studio. Se necesitan nuevas responsabilidades lógicas para contenido público canónico, política versionada, evidencia de aceptación/autorización y atención formal. No usar recursos de aprendizaje, eventos de pago o revisiones financieras como sustituto de estos dominios.

Los puntos críticos para lanzamiento son identidad contractual y operador jurídico, clasificación de oferta, consentimientos y evidencia de contratación, reclamaciones/retracto/reversión y su plazo, facturación, privacidad transversal y revisión de afirmaciones institucionales. La evidencia de pruebas de KH-11/12 no certifica estos nuevos controles.

## 2. Línea base funcional: acompañamiento y rutas

- **KH-11:** F05 registra cierre 13/13 hallazgos V-01–13 en código, build y 326/326 pruebas Formación en el cierre de adenda, condicionado a reconstrucción y despliegue autorizado. El acta anterior registra 166 pruebas Reservas y 3 omitidas; no extrapolar cifras entre commits. Reconciliar imagen efectiva y las obligaciones reales. Mantener grabación deshabilitada y restricción de Wompi Sandbox.
- **KH-12:** F01 identifica ADR-010 v0.4.0, ruta separada de recurso, composición por referencia, autonomía Fase 1, progreso derivado y PED-01. F03 reporta clasificación de 223 reservables, migración de 12 filas (6 document IDs), publicación del piloto Implementar mi meliponario y prueba Wompi Sandbox de paquete incremental (195.000 COP). Reporta 336 pruebas Formación y 175 Reservas, 3 omitidas, en el corte 2A/B. Las fases 2A/B/C se declaran desplegadas en F04; no se verificó el servidor. El README F02 conserva texto inicial de planeación: actualizar estado por evidencia, no confiar solo en su cabecera. F04 mantiene pendientes de oferta real, enums, servicios 2c, trazabilidad externa y Wompi producción.
- **TAX-01:** F17 aún contiene `programa_ruta` y `kit_tecnico`, pese al conteo cero reportado en BD. `formato` existe; no asumir un literal `plantilla` nuevo. La etiqueta pública «plantilla» puede mapearse a `formato` cuando corresponda; si se necesita tipo físico propio, corresponde a ADR-010, no a este bloque. Validar por recurso guía/plantilla y demás reclasificaciones acordadas, preservar IDs, licencias, URLs y concesiones. No eliminar enums ni migrar datos en KH-13.
- **Editorial:** AY-36–41 pasan de borradores conceptuales a candidatos a instrucciones verificadas por alcance. Publicar primero navegación, propósito y lectura de ruta; compra incremental real, seguimiento externo y procedimientos de publicación solo tras confirmar las funciones y gates respectivos. No presentar el piloto Sandbox como venta real. INS-05 y glosario deben distinguir curso, ruta, oferta y proyecto.

## 3. Inventario AS-IS y disposición

| Capacidad | Evidencia | Disposición |
|---|---|---|
| Ayuda contextual | F06: 619 líneas SECTION_HELP / FIELD_HELP; títulos del Studio anterior; componentes InlineHelp, HelpSectionCard y tests | Reusar componentes y claves; extraer artículos canónicos y separar texto público/operativo |
| Navegación y roles | F08 distingue especialistas, facilitadores y editores | Extender sección editorial con permisos propios; no otorgar permisos legales a autores de recursos |
| Shell público | F07 título, descripción, noindex de staging; F18 site y React | Extender canonical, metadatos, sitemap, robots y clasificación por visibilidad; revisar shell compartido real |
| Identidad institucional | F20 mensaje Aprender haciendo y catálogo; no rutas institucionales dedicadas en árbol | Crear páginas derivadas del WP aprobado |
| Registro editorial | F09 relación a recurso-conocimiento, acciones, actor/estado, metadata | Reusar patrón, no introducir registros de políticas como recursos ficticios. Diseñar sujeto editorial genérico o auditoría independiente |
| Sesión e identidad | F10 sesión, cookie HttpOnly/SameSite, SSO/magic link y subjectKey | Reusar identidad; autorización en servidor y titularidad, acceso sin cuenta para PQR cuando aplique |
| Consentimiento portafolio | F11/F12 valida titular, nivel de privacidad y fecha de autorización/revocación | Conservar autoridad pedagógica; enlazar evidencia y versión/finalidad, no extender por simple booleano a toda privacidad |
| Ruta y logro | F19 proyecto, checkout, consentimiento revocable de logro, clínica | Documentar por etapa y estado; no prometer logro por compra |
| Snapshot | F13/F14, F15/F16: `politicas_ref` ya existe, en rutas contiene origen/paquete/descuento | Extensión compatible: referencias de política, versión, digest y aceptación; conservar marcadores comerciales actuales |
| Orden | R01/R02 verifica snapshot, total/moneda, correspondencia de paquete y conserva metadata | Reusar, agregar validación de aplicabilidad y aceptación previa al pago; no asumir que firma equivale a consentimiento |
| Reserva directa | R03 ruta separada de órdenes | Reconciliar checkout presencial y todos los orígenes; no limitar controles a órdenes de rutas |
| Atención financiera | R08 casos auditables de revisión Wompi; R05 void administrativo; R06 cancelación propia | Reusar como casos especializados vinculados; crear registro de PQR independiente y procedimiento de devolución/reversión |
| Portal Reservas | R07 links a `iwage.co/ayuda/usuarios/mi-cuenta` y `/legal/terminos-y-condiciones`, noindex | Confirmar contenidos y autoridad del dominio raíz; mantener enlaces útiles, usar scope y canonical; no declarar rotos sin consulta |
| Identidad cliente y orden | R09/R10 metadata y cliente asociado | No guardar autorizaciones solo en JSON mutable; diseño de evidencia durable |
| CMS editorial específico | No se localizaron colecciones/páginas de ayuda, política, PQR o identidad en árboles | Construir núcleo mínimo; investigar servicios externos antes de decidir ubicación física |
| Chatwoot, facturación, analítica, SEO efectivo, DNS | No comprobados por esta revisión | Verificar configuración, contratos y procedimientos reales; no suponer activos en producción |

## 4. Hallazgos de reconciliación

| ID | Prioridad | Hallazgo y alcance | Resolución / evidencia requerida |
|---|---|---|---|
| HE-01 | P0 | Colisión KH-12 (E, F01–04) | Aprobar KH-13 y mapeo de referencias, conservar historial |
| HE-02 | P0 | Ayuda de Studio anterior en código (E, F06/F08) | Inventario clave→artículo, revisión por tarea/rol, enlaces profundos, fallback seguro |
| HE-03 | P0 | No se localizó CMS público dedicado ni taxonomía editorial (B) | Esquema de contenido no comercial, búsqueda pública, publicación por rol |
| HE-04 | P0 | `registro-editorial` específico de recursos (E, F09) | Reusar patrón sin debilitar ACL ni acoplar política a curso; auditoría de transición |
| HE-05 | P0 | No se encontró registro canónico de políticas vigentes/históricas (B) | Documento/versiones inmutables, scope, aprobación, hash y referencia recuperable |
| HE-06 | P0 | Snapshot firmado admite campo libre de política; ruta usa banderas de paquete (E, F15/F16/R04) | Mantener compatibilidad y añadir referencias de versión aplicable y prueba de aceptación; verificar emisor, sujeto, oferta, vencimiento, persistencia |
| HE-07 | P0 | Checkout por orden, reserva directa, ruta gratis y paquete son recorridos distintos (E, F13/F14/R03) | Inventariar ingreso gratuito/pago/presencial/externo y aplicar reglas según modalidad, evitar bypass |
| HE-08 | P0 | Consentimiento de portafolio ya existe pero no prueba autorización general (E, F11/F12) | Separar aceptación, autorización y preferencias; enlazar revocación y purga de proyecciones |
| HE-09 | P0 | No se localizó radicación general con seguimiento/reloj (B, R08 solo revisión financiera) | Diseñar registro único PQR y derechos de datos, autenticación de seguimiento, SLA, contingencia humana |
| HE-10 | P0 | Void y cancelación no demuestran retracto/reversión ni devolución parcial (E, R05/R06) | Procedimientos distintos, responsable, trazabilidad de ejecución y nota crédito cuando aplique |
| HE-11 | P0 | Shell solo evidencia meta básica y noindex staging; no sitemap/canonical editorial localizado (E/B, F07/F18) | Indexación por allowlist de publicados; noindex y no-store de privados, ACL no reemplazable por robots |
| HE-12 | P0 | Enlaces a ayuda/legal del sitio raíz en Reservas (E, R07) | Verificar destino, propietario, contrato de vigencia y redirecciones; no crear duplicado legal |
| HE-13 | P0 | Enums antiguos aún en código; acta de BD reporta cero (E/A, F17/F03/F04) | Validar con ADR-010 y mantener taxonomía pública reconciliada |
| HE-14 | P0 | Actas de R1 y rutas no sustituyen validación de build efectivo y venta real (A, F03/F05) | Evidencia SHA/imagen, gates, sandbox, prueba real solo autorizada |
| HE-15 | P0 | Operador, facturación, clasificación educativa y tratamientos no verificados | Resolver DN-01–14 y preparar políticas sin datos inventados |
| HE-16 | P1 | Asistente y analítica futuros deben aislar corpus público y datos de soporte | Diferir IA; pruebas de minimización, abstención y escalamiento |

## 5. Modelo mínimo recomendado (TO-BE)

```mermaid
flowchart TD
 A[Astro: ayuda confianza nosotros] --> B[Proyección pública aprobada]
 C[Studio editorial y revisión] --> D[Strapi: contenido editorial y versiones]
 D --> B
 B --> E[Búsqueda pública y ayuda contextual]
 D --> F[Resolución de políticas]
 F --> G[Formación: quote y aceptación]
 G --> H[Reservas: orden y snapshot]
 A --> I[PQR / derechos de datos]
 I --> J[Registro privado y reloj]
 J --> K[Atención humana]
 J --> L[Casos financieros de Reservas]
```

| Responsabilidad | Implementación candidata | Autoridad |
|---|---|---|
| Contenido general | Una colección editorial con tipo ayuda/institucional/glosario/novedad, audiencia, relaciones, versión y estado; categoría como componente o taxonomía | Formación |
| Contexto de ayuda | Mapa estable de claves y artículos; mantener ayudas breves locales en caso de indisponibilidad | Formación y Reservas por ámbito |
| Política | Identidad estable + colección separada de versión inmutable; alcance, aplicabilidad, fecha, digest, aprobación | Editor autorizado por operador jurídico correspondiente |
| Aceptación | Registro append-only, sujeto/comprador, finalidad, documento/version/digest, evento, fecha, quote/orden, mecanismo; acceso limitado | Autoridad del contrato; Reservas conserva referencia comercial, Formación referencias pedagógicas |
| Autorización de datos | Registro por finalidad, base/aviso, concesión o revocación, titular y fuente; preservar portafolio | Responsable del tratamiento, ubicación física pendiente |
| PQR | Registro privado de caso y eventos, radicado único, canal, vencimiento, clasificación y acceso verificado; enlace a revisión pago | Operador responsable; decidir único registro tras evaluar Chatwoot |
| Evidencias | Matriz versionada de control, prueba, responsable y evidencia restringida; inicialmente Markdown/registro operativo sin CMS complejo | Responsable del control |

No imponer nuevas colecciones para toda entidad lógica. MVP: búsqueda PostgreSQL o índice de publicados sencillo, sin nuevo vector store ni microservicio. Aprovechar componentes existentes; elegir tecnología tras verificar consultas y rendimiento. Chatwoot, si está disponible, puede atender conversaciones, pero no sustituye radicado legal y reloj sin evidencia. No exponer credenciales, expedientes, reclamaciones ni autorizaciones a búsqueda, sitemap, RAG o caché público.

### 5.1. Contratación y política aplicable

Resolver scope jurídico por vendedor, modalidad, SKU, ruta y componente antes de emitir cotización. Mantener `politicas_ref.es_paquete_ruta` y otras propiedades existentes; añadir estructura versionada compatible, por ejemplo `documentos[]` con código, versionId, digest, alcance y `aceptacion_id` cuando proceda. La referencia proviene de servidor, no de navegador. Mostrar texto y resumen antes de aceptación; si quote expira o cambia documento aplicable, revalidar y solicitar nueva aceptación cuando corresponda. Conservar snapshot firmado y acuse recuperable por titular. No alterar compras históricas ni reconstruir consentimientos inexistentes. Validar en `/api/ordenes`, `/api/reservas`, flujo gratuito y cualquier checkout externo aplicable. Diseño bilateral debe decidir versión del contrato; no romper `kh11.quote.v1` unilateralmente. Separar la aceptación de términos de autorización de datos, marketing y publicación opcional. El rechazo de una finalidad opcional no impide compra por defecto.

### 5.2. Radicación y protección de datos

PQR, retracto, reversión, devolución contractual, queja por calidad y consulta/reclamo de datos son procesos distintos. Registrar hora y fecha, acuse, caso, responsable, vencimiento y calendario aplicable; evitar fuga por enumeración de radicados usando enlace/token seguro o sesión con titularidad. Tratar prórrogas y excepciones según matriz normativa aprobada; no decidir automáticamente denegaciones de derechos. Operación de reembolso debe vincular caso, orden, devolución efectiva y reconciliación sin revocar componentes ajenos. Inventariar cookies, localStorage/offline, Redis, archivos, Qdrant/RAG, logs, backup, proveedores de pago, correo, videoconferencia y futuras integraciones. Verificar no-store, autorización, retención, revocación y eliminación de proyecciones donde proceda.

## 6. Reconciliación de las 18 decisiones ADR-011

| ID | Decisión ADR | Disposición propuesta |
|---|---|---|
| D-ADR011-01 | Tres centros públicos en el portal existente, no tres aplicaciones | Confirmar arquitectura modular; HE-03 |
| D-ADR011-02 | Identidad editorial estable y taxonomía separada de recursos pedagógicos | Confirmar separación; HE-13 |
| D-ADR011-03 | Ayuda por tarea, audiencia, contexto y versión, con contenido canónico reutilizado | Extender base F06; HE-02 |
| D-ADR011-04 | Política canónica y versiones publicadas inmutables, vigencia y alcance explícitos | Nuevo registro; HE-05 |
| D-ADR011-05 | Política vinculada a regla, control, procedimiento y evidencia | Nuevo mapa control/evidencia; HE-15 |
| D-ADR011-06 | Separar aceptación contractual, autorización de datos, consentimientos opcionales y preferencias | Reusar F11 sin mezclar finalidades; HE-08 |
| D-ADR011-07 | Congelar condiciones y referencias de políticas por orden/línea/componente en Reservas | Extender snapshot y ambos checkout; HE-06/07 |
| D-ADR011-08 | Radicación accesible sin cuenta cuando corresponda, seguimiento privado y reloj de trámite | Nuevo caso formal; HE-09/10 |
| D-ADR011-09 | Identidad institucional trazada a WP y evidencia factual | Derivar WP con verificación; HE-03/14 |
| D-ADR011-10 | Workflow editorial con revisión por competencia y aprobación separada | Reusar patrón F09; HE-04 |
| D-ADR011-11 | Proyección de lectura pública separada de borradores y registros privados | ACL y proyección pública; HE-08/11 |
| D-ADR011-12 | SEO técnico, accesibilidad y navegación como criterios de liberación | Extender layout y navegación; HE-11/12 |
| D-ADR011-13 | Soporte humano, retroalimentación y métricas minimizadas | Reusar revisión financiera y evaluar soporte; HE-09 |
| D-ADR011-14 | Integración por contratos versionados, sin duplicar autoridad de dominio | Contratos bilaterales; HE-06/07/12 |
| D-ADR011-15 | Gates independientes para publicación informativa, comercio y fase 2 | Separar GN; HE-14/15 |
| D-ADR011-16 | Asistente IA posterior, corpus aprobado, citas, abstención y escalamiento | Diferir IA; HE-16 |
| D-ADR011-17 | Modelo evolutivo mínimo, reconciliación previa, migración aditiva y rollback seguro | Diseño mínimo aditivo; HE-01/03/04 |
| D-ADR011-18 | Relación con Iwagé Conecta por referencia y finalidad autorizada, no fusión de perfiles | Futuro, sin migrar actores ni compartir datos por defecto; HE-15/16 |

## 7. Reconciliación editorial

Mantener 72 unidades L0 (35 AY, 12 CF, 10 INS, 15 GLO), 158 objetivo (95/12/16/35) y 12 candidatos AY-96–107 adicionales. AY-36–41 pertenecen al objetivo de 95, no duplicar en el total. Los 25 POL se consolidan en 12 CF, no publicar 25 promesas distintas. El alcance L0 es candidato, no cuota de lanzamiento. Todo contenido crítico debe estar aprobado; publicar por recorrido completo y no por número de documentos.

| Lote | Disposición |
|---|---|
| Identidad y glosario | Redactar desde WP, reconciliar TAX y estado de ruta; aprobar origen/misión/visión y afirmaciones verificables |
| Ayuda de cuenta, catálogo y biblioteca | Recorrido real, capturas sin datos personales, revisar URLs, roles y alcance |
| Ayuda de acompañamiento | Usar R1 y acta efectiva, comprobar agenda/política y acceso tras recarga |
| Ayuda de rutas | AY-36–41: actualizar alcance conforme a F03/F04; compra real condicionada |
| Centro de confianza | Borradores CF; no publicar con datos jurídicos ficticios o mecanismos sin validar |
| Ayuda financiera y PQR | No prometer devolución instantánea; validar trámite, acuse, seguimiento y reloj |

### 7.1. Equivalencia de políticas públicas

| ID | Documento | POL | Disposición de reconciliación |
|---|---|---|---|
| CF-01 | Términos generales y condiciones de uso | 01,25 | Identidad y contratación pendientes |
| CF-02 | Tratamiento de datos y aviso de privacidad | 02,03,06 | Inventario y autorización pendientes |
| CF-03 | Cookies, almacenamiento y preferencias | 04 | Auditar navegador y proveedores |
| CF-04 | Condiciones de compra y acceso | 07,09,11 | Snapshot existente, condiciones/aceptación pendientes |
| CF-05 | Retracto, devoluciones, reversión y reclamaciones | 08 | PQR y procedimientos financieros pendientes |
| CF-06 | Acompañamientos, cancelación y reprogramación | 10,14 | Reusar política de sesiones, validar R1 y derechos legales |
| CF-07 | Calidad, evaluación y reconocimientos | 12,13 | Clasificación educativa y reconocimientos pendientes |
| CF-08 | Evidencias, proyectos y portafolio | 15 | Consentimiento específico presente, revisar versión y revocación |
| CF-09 | Autoría, propiedad intelectual y licencias | 17,19 | Reusar licencia por recurso, verificar contratos de autoría |
| CF-10 | Comunidad, moderación y prestadores | 18,20,21 | Roles y comunidad existentes, gobernanza y reclamaciones pendientes |
| CF-11 | Seguridad, IA e interoperabilidad | 05,22,23 | Seguridad parcial, inventario IA y acuerdos pendientes |
| CF-12 | Accesibilidad, inclusión y participación | 16,24 | Accesibilidad y barreras por comprobar |

## 8. Reconciliación normativa: 64 controles

Los estados siguientes son una **disposición preliminar por control**, no una auditoría legal ni acreditación. P = existe capacidad parcial a contrastar; NL = mecanismo específico no localizado; V = verificación de aplicabilidad/documental/operativa pendiente. Ninguno es PASS. Se conservan fuentes, plazos, exigencias y evidencias de MCN-IC-001; no se modifican por este informe. Cada fila debe revalidarse en la matriz original por responsable jurídico, técnico u operativo. No se afirma vigencia normativa nueva ni se aprueban excepciones a derechos del consumidor.

| Control | Referencia MCN | Clase | Disposición preliminar | Evidencia de cierre |
|---|---|---|---|---|
| MCN-COM-01 | N01 art. 50(a), N03 | L/P0 | NL | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-02 | N01 arts. 23,50(b,c); N02 art. 4 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-03 | N01 arts. 26,50; N02 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-04 | N01 arts. 29–33 | L/P0 | V | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-05 | N01 arts. 37,42–44,50 | L/P0 | V | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-06 | N01 art. 50(d,e); N05 arts. 6–12 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-07 | N01 art. 50(e,f); N05 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-08 | N01 art. 50(h), N02 art. 4 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-09 | N01 art. 50 parágrafo | L/P0 | NL | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-10 | N01 art. 53 | C/P0 | V | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-11 | N01 arts. 5,7–11,23 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-COM-12 | N01 arts. 23,50; N05 | L/P0 | P | NC-01–04; identidad, ficha, aceptación y snapshot según oferta; cumplir criterio específico de MCN. |
| MCN-REC-01 | N01 art. 47, N02 art. 3, N04 | C/P0 | V | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-02 | N01 art. 47 excepciones | C/P0 | V | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-03 | N02 art. 3; N04 | C/P0 | V | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-04 | N01 art. 50(h), N02 art. 4 | C/P0 | P | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-05 | N01 art. 51; N06 | C/P0 | V | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-06 | N02 art. 4(g); N01 art. 50(g) | L/P0 | NL | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-07 | N01 art. 58 num. 5 | C/P0 | NL | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-08 | N01 arts. 23,42,47,50 | L/P0 | P | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-09 | N01 arts. 23,50; N02; N05 | L/P0 | P | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-REC-10 | N01 arts. 23,50; N02 | V/P1 | V | NC-04–08; caso, radicado, plazo, devolución o reversión efectiva; cumplir criterio específico de MCN. |
| MCN-DAT-01 | N07 arts. 3,4,17,18; N08 cap. 25 | L/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-02 | N07 arts. 9,10,12,17; N08 cap. 25 | L/P0 | NL | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-03 | N07 arts. 8,12,17; N08 cap. 25 | L/P0 | NL | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-04 | N07 arts. 4,5,6,7,12; N08 | L/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-05 | N07 arts. 8,14; N08 | L/P0 | NL | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-06 | N07 arts. 8,15,16; N08 | L/P0 | NL | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-07 | N07 arts. 4,8,17; N08 cap. 25 | L/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-08 | N07 arts. 4,17,18 | L/P0 | P | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-09 | N07 arts. 17,18; N09 instrucciones SIC | L/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-10 | N07 art. 25; N08 cap. 26; N10 | C/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-11 | N07 arts. 17,18,26; N08 cap. 25 | C/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-12 | N07 arts. 4,9,12; N08 | L/P0 | NL | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-13 | N07 arts. 4,9,12; N11 | C/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-14 | N07 arts. 4,9,17; N08 | L/P0 | P | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-15 | N07 arts. 4,5,6,9,17 | L/P0 | P | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-16 | N07; N12 lineamientos SIC IA | C/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-DAT-17 | N07 arts. 4,9,17,18,26; N08 | C/P0 | V | NC-09–16; inventario, autorización, ACL, retención y derechos; cumplir criterio específico de MCN. |
| MCN-EDU-01 | N13 art. 2.6.6.8; N14 | C/P0 | V | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-02 | N13 art. 2.6.6.8 y parte 6 | C/P0 | V | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-03 | N13; N01 arts. 23,29 | C/P0 | V | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-04 | N01 arts. 23,29; N13 | L/P0 | P | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-05 | N01 arts. 23,7; normativa profesional específica por verificar | C/P0 | P | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-06 | N01 arts. 23,50; ADR-009 (interno) | L/P0 | P | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-07 | N01 arts. 6,7,23; normativa sectorial por verificar | C/P0 | V | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-08 | WP-IC-001; N01 art. 23 | V/P1 | P | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-EDU-09 | WP-IC-001; N07 | V/P1 | P | NC-17/18/23; clasificación, prestador, evidencia y publicidad; cumplir criterio específico de MCN. |
| MCN-PI-01 | N15 arts. 30,183 y modificaciones; N16 | L/P0 | V | NC-19; titularidad/licencia, contrato y reclamación; cumplir criterio específico de MCN. |
| MCN-PI-02 | N15 art. 183 modificado; N17 | C/P0 | V | NC-19; titularidad/licencia, contrato y reclamación; cumplir criterio específico de MCN. |
| MCN-PI-03 | N15, N16; N01 art. 23 | L/P0 | P | NC-19; titularidad/licencia, contrato y reclamación; cumplir criterio específico de MCN. |
| MCN-PI-04 | N15,N16; N07 | L/P0 | V | NC-19; titularidad/licencia, contrato y reclamación; cumplir criterio específico de MCN. |
| MCN-PI-05 | N15,N16; N01 art. 23 | C/P0 | V | NC-19; titularidad/licencia, contrato y reclamación; cumplir criterio específico de MCN. |
| MCN-COMU-01 | N01 arts. 37,42; N07; compromiso interno | V/P0 | P | NC-19; moderación y debido proceso; cumplir criterio específico de MCN. |
| MCN-ACC-01 | N18 arts. 14,16; N01 art. 23 | C/P0 | V | NC-20; tareas accesibles y revisión de aplicabilidad; cumplir criterio específico de MCN. |
| MCN-ACC-02 | N19 WCAG 2.2 | V/P1 | V | NC-20; tareas accesibles y revisión de aplicabilidad; cumplir criterio específico de MCN. |
| MCN-FIN-01 | N20; Código de Comercio y RUT según régimen | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-02 | N20 ET arts. 615,616-1,616-2; N21 | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-03 | N20 art. 616-1; N21 Decreto 442/2023 | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-04 | N20; Estatuto Tributario según operación | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-05 | N01 arts. 50,51; N05; N20 | L/P0 | P | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-06 | N22; estatuto rentas municipal vigente | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-07 | Contrato civil/comercial, laboral y seguridad social según hechos; N01 art. 23 | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |
| MCN-FIN-08 | N01 arts. 23,50,53; normativa financiera según modelo | C/P0 | V | NC-21/22; régimen, facturación, conciliación y convenios; cumplir criterio específico de MCN. |


El alcance por control depende de DN-01–14. Debe preservarse la diferenciación de 32 obligaciones legales, 27 condicionadas y 5 voluntarias de MCN; incluso una obligación condicionada puede ser P0 si aplica. No declarar no aplicable sin decisión motivada, responsable y evidencia. Verificar los plazos de MCN frente a textos oficiales actuales y revisión jurídica, incluidos retracto, reversión, reclamación y consultas/reclamos de datos; no programar un reloj genérico ni confundir días hábiles y calendario.

### 8.1. Decisiones jurídicas pendientes

| ID | Decisión | Responsable propuesto |
|---|---|---|
| DN-01 | Identidad jurídica de operador y vendedores por SKU, contratos de intermediación | DIR/JUR |
| DN-02 | Régimen tributario, factura, IVA, retenciones, ICA, cuentas y flujo de fondos | FIN/JUR |
| DN-03 | Clasificación educativa de cursos y rutas, intensidad y constancias | PED/JUR |
| DN-04 | Aplicabilidad retracto por modalidad/paquete y consentimiento de inicio | JUR/COM |
| DN-05 | Mecanismo real de reversión y devolución total/parcial, calendario y conciliación | FIN/JUR |
| DN-06 | Inventario de datos, responsables/encargados, países, contratos y RNBD | DAT/JUR/FIN |
| DN-07 | Edad mínima/población y tratamiento especial de menores y sensibles | DAT/JUR/PED |
| DN-08 | Tabla de retención por clase documental, expediente, financiero, backups y legal hold | DAT/FIN/JUR |
| DN-09 | Roles de especialista y profesiones, contratos, seguridad en campo | PED/JUR/COM |
| DN-10 | Derechos de autor, licencias y acuerdos de productores | ED/JUR |
| DN-11 | Alcance IA, proveedores, cookies y notificaciones comerciales | DAT/TEC/JUR |
| DN-12 | Canales efectivos de PQR, SLA, responsables y contingencia | SOP/DIR |
| DN-13 | Accesibilidad aplicable y objetivo WCAG, alternativas | ED/TEC/JUR |
| DN-14 | Integración Conecta y rutas: fines, roles, visibilidad y contratos | DIR/DAT/PED |

## 9. Resolución de DA-01–08 y plan de entrada

| ID | Propuesta | Estado |
|---|---|---|
| DA-01 | KH-13 editorial, ADR-011; aprobar alias y rutas documentales | Colisión comprobada, aprobación pendiente |
| DA-02 | CMS mínimo, política/version separada y auditoría editorial por sujeto | Diseño físico y permisos pendientes |
| DA-03 | Reusar subjectKey y autoridad existente, separar finalidad y evidencia | Ubicación definitiva de registros pendiente |
| DA-04 | Registro de caso único, Chatwoot como canal si satisface requisitos | Verificación operacional pendiente |
| DA-05 | Extender snapshot compatible con referencias de versiones y aceptaciones | Contrato bilateral pendiente |
| DA-06 | Búsqueda simple de publicados, índices y fallback | Diseñar y medir en staging |
| DA-07 | TAX residual en código; R1 y rutas con actas pero entorno no verificado | Reconciliación de servidor pendiente |
| DA-08 | Nombrar ED/JUR/PED/DAT/SOP/FIN/TEC y titular de gate | Pendiente |

### 9.1. Orden de trabajo inmediata (solo preparación)

1. Autorizar renumeración editorial y depositar los seis documentos sin sobrescribir KH-12; crear registro de equivalencias de referencias.
2. Reconciliar repos, ramas, SHA de imágenes, DB, roles/token granulares, rutas del dominio raíz, soporte, proveedor de pagos, facturación, almacenamiento y recursos disponibles. No extraer secretos ni datos personales.
3. Inventariar recorridos efectivos por actor y tipo de oferta; validar alcance de las rutas y R1. Preparar capturas sintéticas y mapeo de ayuda contextual.
4. Resolver DN y DA bloqueantes por fase; elegir autoridad de PQR y aceptación; acordar contrato compatible y diseño físico aditivo; proteger históricos.
5. Elaborar plan maestro KH-13, presupuesto editorial, esquema de pruebas, migración y rollback; obtener autorización separada para implementar.

### 9.2. Trazabilidad de requisitos (16)

| ID | Requisito | Bloque propuesto | Brecha principal |
|---|---|---|---|
| REQ-01 | Inventario de ayuda, políticas, rutas y actores | 13.0 | HE-01/13/14 |
| REQ-02 | Tipos documentales y taxonomía compartida | 13.1 | HE-03/13 |
| REQ-03 | Búsqueda por términos, preguntas y rol | 13.2 | HE-02/03 |
| REQ-04 | Ayuda contextual enlazada | 13.3 | HE-02 |
| REQ-05 | Política canónica, versiones e historial | 13.4 | HE-05 |
| REQ-06 | Relación política–regla–control–evidencia | 13.4 | HE-05/15 |
| REQ-07 | Aceptaciones y autorizaciones diferenciadas | 13.5 | HE-06/07/08 |
| REQ-08 | Portal institucional basado en White Paper | 13.6 | HE-03/14 |
| REQ-09 | Workflow editorial y versiones | 13.7 | HE-04 |
| REQ-10 | Navegación, SEO e indexación selectiva | 13.8 | HE-11/12 |
| REQ-11 | Accesibilidad y baja conectividad | 13.8 | HE-11 |
| REQ-12 | Atención humana, escalamiento y seguimiento | 13.9 | HE-09/10 |
| REQ-13 | Utilidad y mejora editorial | 13.9 | HE-09/16 |
| REQ-14 | Inventario MVP y validación de procedimientos | 13.10 | HE-02/13/14 |
| REQ-15 | Gate integral de lanzamiento | 13.11 | HE-14/15 |
| REQ-16 | Asistente fundamentado en ayuda pública | 13.12 (P1) | HE-16 |


## 10. Pruebas y gates

Se preservan las 40 pruebas de ADR-011 (12 T, 4 T-F2/TAX y 24 NC). Todas quedan sin ejecutar en este informe. Casos de tarea, privacidad, contratos y operaciones deben ejecutarse contra la versión efectiva, con usuario anónimo, dos titulares, autor, especialista, operador y administrador según rol. Casos negativos: acceso directo a borradores, PQR ajena, versiones alteradas, consentimiento de finalidad incorrecta, quote expirado, omisión de aceptación en POST, falla de entrega de acuse, doble radicado, cálculo de plazo, rollback sin perder reclamaciones. Pruebas Playwright, HTTP y BD reales de staging cuando proceda; fixtures sintéticos, no compra real sin autorización. Reusar regresiones KH-11/12, no sumar sus pruebas como aprobación de ADR-011.

| Gate | Condición | Estado |
|---|---|---|
| G0 reconciliación documental | Inventario y propuesta de corrección de IDs | Elaborado; aprobación pendiente |
| GN-0 | Operador/vendedor, clasificación y tratamiento aplicable definidos | Pendiente |
| GN-1 | Diseño físico, contratos, políticas y responsables aprobados | Pendiente |
| GN-2 | Controles efectivos y pruebas, R1/ADR-010 reconciliados | Pendiente |
| GN-3 | Publicación informativa revisada, accesible, privacidad y atención aplicables | Pendiente |
| GN-4 | Venta real, acuses, PQR, pagos, factura, restitución/devolución y soporte verificables | NO-GO hasta evidencia |
| GN-5 | Ampliación de rutas/Conecta según nuevos tratamientos y ofertas | Condicionado por alcance |

GN-3 no exige abrir pagos reales. Una oferta no elegible puede mostrarse como en preparación sin CTA de compra ni afirmaciones falsas. GN-5 no significa que las rutas no existan: corresponde a ampliar la comercialización e interoperabilidad con nuevos actores y tratamientos. Rollback deshabilita nuevas ventas/publicaciones sin perder documentos aceptados, casos abiertos, obligaciones, revocaciones o registros de auditoría. El control de acceso no depende de robots ni de ocultar enlaces.

## 11. Fuentes versionadas

- **F01:** [docs/kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/docs/kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md).
- **F02:** [docs/kh-12/README.md](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/docs/kh-12/README.md).
- **F03:** [docs/kh-12/GATE-KH-12-EVIDENCIAS.md](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/docs/kh-12/GATE-KH-12-EVIDENCIAS.md).
- **F04:** [docs/kh-12/05-plan-cierre-pendientes-kh12.md](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/docs/kh-12/05-plan-cierre-pendientes-kh12.md).
- **F05:** [docs/kh-11/20-acta-revalidacion-bilateral.md](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/docs/kh-11/20-acta-revalidacion-bilateral.md).
- **F06:** [src/lib/operacion-help.mjs](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/src/lib/operacion-help.mjs).
- **F07:** [src/components/PortalLayout.astro#L14-L65](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/src/components/PortalLayout.astro#L14-L65).
- **F08:** [src/lib/ui-navigation.mjs#L58-L216](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/src/lib/ui-navigation.mjs#L58-L216).
- **F09:** [strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L19-L103](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json#L19-L103).
- **F10:** [src/lib/portal-auth.ts](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/src/lib/portal-auth.ts).
- **F11:** [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L84](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L84).
- **F12:** [src/lib/kh-portfolio-core.mjs#L17-L90](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/src/lib/kh-portfolio-core.mjs#L17-L90).
- **F13:** [src/pages/api/checkout/iniciar.ts#L237-L336](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/src/pages/api/checkout/iniciar.ts#L237-L336).
- **F14:** [src/pages/api/checkout/ruta.ts#L173-L399](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/src/pages/api/checkout/ruta.ts#L173-L399).
- **F15:** [src/lib/kh11-commerce-core.mjs#L208-L442](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/src/lib/kh11-commerce-core.mjs#L208-L442).
- **F16:** [src/lib/kh12-commerce-core.mjs#L400-L410](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/src/lib/kh12-commerce-core.mjs#L400-L410).
- **F17:** [strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L38-L55](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L38-L55).
- **F18:** [astro.config.mjs](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/astro.config.mjs).
- **F19:** [src/pages/rutas/%5Bslug%5D.astro](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/src/pages/rutas/%5Bslug%5D.astro).
- **F20:** [src/pages/index.astro](https://github.com/Camilosal/app_formacion/blob/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1/src/pages/index.astro).
- **R01:** [src/pages/api/ordenes/index.ts#L189-L213](https://github.com/Camilosal/Portal-Reservas/blob/10b181579f579980d75f821c4cc15683b5dd364d/src/pages/api/ordenes/index.ts#L189-L213).
- **R02:** [src/pages/api/ordenes/index.ts#L469-L596](https://github.com/Camilosal/Portal-Reservas/blob/10b181579f579980d75f821c4cc15683b5dd364d/src/pages/api/ordenes/index.ts#L469-L596).
- **R03:** [src/pages/api/reservas/index.ts](https://github.com/Camilosal/Portal-Reservas/blob/10b181579f579980d75f821c4cc15683b5dd364d/src/pages/api/reservas/index.ts).
- **R04:** [src/lib/kh11-commerce-core.mjs#L123-L286](https://github.com/Camilosal/Portal-Reservas/blob/10b181579f579980d75f821c4cc15683b5dd364d/src/lib/kh11-commerce-core.mjs#L123-L286).
- **R05:** [src/pages/api/admin/pagos/%5Bid%5D/reembolsar.ts](https://github.com/Camilosal/Portal-Reservas/blob/10b181579f579980d75f821c4cc15683b5dd364d/src/pages/api/admin/pagos/%5Bid%5D/reembolsar.ts).
- **R06:** [src/pages/api/portal/reservas/%5Bcodigo%5D/cancelar.ts](https://github.com/Camilosal/Portal-Reservas/blob/10b181579f579980d75f821c4cc15683b5dd364d/src/pages/api/portal/reservas/%5Bcodigo%5D/cancelar.ts).
- **R07:** [src/components/portal/PublicPortalLayout.astro#L121-L131](https://github.com/Camilosal/Portal-Reservas/blob/10b181579f579980d75f821c4cc15683b5dd364d/src/components/portal/PublicPortalLayout.astro#L121-L131).
- **R08:** [strapi/src/api/pago-revision/content-types/pago-revision/schema.json](https://github.com/Camilosal/Portal-Reservas/blob/10b181579f579980d75f821c4cc15683b5dd364d/strapi/src/api/pago-revision/content-types/pago-revision/schema.json).
- **R09:** [strapi/src/api/orden/content-types/orden/schema.json](https://github.com/Camilosal/Portal-Reservas/blob/10b181579f579980d75f821c4cc15683b5dd364d/strapi/src/api/orden/content-types/orden/schema.json).
- **R10:** [strapi/src/api/cliente/content-types/cliente/schema.json](https://github.com/Camilosal/Portal-Reservas/blob/10b181579f579980d75f821c4cc15683b5dd364d/strapi/src/api/cliente/content-types/cliente/schema.json).


Árboles de evidencia: [Formación](https://github.com/Camilosal/app_formacion/tree/ce0d287c98f8b5cc695f50c9d9da171ae7b3c7e1), [Reservas](https://github.com/Camilosal/Portal-Reservas/tree/10b181579f579980d75f821c4cc15683b5dd364d). Los archivos no abiertos individualmente mencionados en el inventario se identificaron por path, no se certifica su comportamiento. Fuentes documentales locales: WP-IC-001, BM-IC-001, MMC-IC-001, MCN-IC-001 y ADR-011, todos v0.1.0. Las referencias legales oficiales se mantienen en MCN sección 11; su actualización es actividad del gate jurídico, no resultado de una nueva búsqueda de legislación.

## 12. Dictamen y control de versiones

**GO condicionado para diseño detallado y borradores editoriales.** La implementación estructural requiere aprobación de numeración, diseño, responsabilidades y gate de entrada. No se autoriza despliegue ni ventas públicas. No es necesario duplicar aplicaciones ni paralizar la redacción del WP y ayuda informativa por todos los pendientes comerciales. Mantener una línea de trabajo propia sin invadir ADR-010, KH-11 o Iwagé Conecta.

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1.0 | 2026-12-06 | Auditoría estática bilateral, propuesta de renumeración KH-13, conciliación de rutas y R1, brechas editoriales y normativas, gates y fuentes versionadas |

Aprobación del responsable: pendiente. Ejecución de pruebas nuevas: ninguna. Cambios en repositorios y servidor: ninguno.
