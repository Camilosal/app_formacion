# KH-13.0-E — Diseño técnico mínimo propuesto

**Estado:** propuesta no aprobada; no autoriza esquemas, migraciones ni ejecución. Rector: [ADR-011](ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md). Las decisiones físicas, contratos y responsables requieren revisión bilateral y aprobación por alcance. [07](07-matriz-reutilizacion-y-brechas.md) fundamenta cada reutilización y [08](08-reconciliacion-controles-normativos.md) los controles.

## 1. Límites y autoridades

| Dominio | Autoridad propuesta | Regla |
|---|---|---|
| Recursos, rutas, versiones pedagógicas, proyectos y concesiones | Formación / modelos KH-11/12 | Mantener IDs, licencias, derechos, ledger, finalidad y ACL actuales; KH-13 enlaza, no replica saldos ni expedientes. |
| Reserva, orden, pago, prestación financiera y liquidación | Reservas | Conserva autoridad de transacción y copia durable del snapshot recibido; no delegar la decisión de cobro al CMS editorial. |
| Artículos, identidad y políticas públicas | Formación como candidato para publicación editorial | Fuente de documentos y revisiones aprobadas; DA-02 y autoridad del dominio raíz pendientes. Proyección pública contiene solo contenido expresamente publicado. |
| Aceptación contractual | **DA-03/05 pendiente**; candidato: evidencia durable con autoridad comercial verificable y referencia desde Formación | Un solo registro autoritativo por acto; accesible por contrato y controles definidos, sin copiar datos personales a proyección pública. |
| Autorizaciones de datos / preferencias | **DA-03/DN-06 pendiente** según responsable por finalidad | Actos separados de la contratación y del opt-in de portafolio existente; sin conferir permiso universal por SSO. |
| PQR / derechos de titulares | **DA-04/DN-12 pendiente** | Una autoridad de caso; Chatwoot puede ser canal o interfaz si el contrato prueba cobertura. Revisión financiera permanece en Reservas vinculada por referencia. |
| Identidad y perfiles | Infraestructura existente por aplicación | Reusar `subject_key` y SSO verificado. Invitados siguen flujo de verificación proporcionado; no publicar identificadores privados ni crear fusión de perfiles. |

Una decisión distinta exige explicar soberanía, retención, portabilidad, costos y modo degradado. No se implementa Iwagé Conecta ni se asume autorización para intercambiar perfiles.

## 2. Modelo lógico mínimo y necesidad de persistencia

1. **Documento editorial y revisión:** ID estable AY/INS/GLO, familia, idioma, slug/alias, audiencia, contexto, resumen, cuerpo sanitizado, relaciones, propietario, estado, revisores, fuentes y fecha de revisión. Publicar una revisión aprobada produce proyección de lectura; ninguna búsqueda, API o sitemap expone borrador. Evaluar una colección genérica con revisiones versus capacidades nativas de Strapi, según inmutabilidad y permisos reales. No reutilizar `recurso-conocimiento` como política ni crear una colección por cada familia sin necesidad.
2. **Política y versión:** `CF` estable, alcance/operador/oferta y una o varias versiones con número, texto íntegro y anexos, codificación canónica, digest, aprobador, fecha de publicación y vigencia, y relación de sustitución. Versiones publicadas no se editan ni borran; corregir mediante nueva versión y acto auditado. Definir precedencia, incompatibilidad y resolución determinista; ambigüedad impide nueva contratación afectada. Un hash sin los bytes y anexos no permite reconstruir el documento.
3. **Evidencia de aceptación:** ID e idempotency key, sujeto verificado o comprador validado, acto expreso, alcance y modalidad, referencias a versión y digest, instantánea de oferta/líneas/componentes, fecha/hora del servidor y correlación con cotización/orden, prueba de entrega/acuse y origen. La evidencia es append-only con ACL, retención y exportación; no se inventan aceptaciones de compras antiguas.
4. **Autorización y preferencia:** sujeto, finalidad específica, responsable, base/aviso y versión, otorgamiento o excepción documentada, fecha/canal y revocación. Preferencias de marketing o cookies no son aceptación contractual. Mantener el consentimiento de portafolio bajo su autoridad; conectar sus cambios sin suponer que autorizan otras finalidades.
5. **Caso y eventos de trámite:** ID/radicado único, clasificación, canal, titular verificado cuando corresponda, fechas, responsable, evidencias mínimas privadas, relaciones externas, decisiones y eventos auditados. Datos sensibles y adjuntos viven en almacenamiento privado con acceso por caso y expiración según decisión; nunca en Git, CMS público, logs o índice de búsqueda.

Estas son **responsabilidades lógicas**, no un número de colecciones físicas decidido. Se propone añadir persistencia solo donde los modelos existentes no garanticen autoridad, ACL, vida útil e inmutabilidad. La comparación técnica y de costos forma parte de DA-02–05. No se agregan Redis, PostgreSQL, cola, Qdrant, Chatwoot ni otra aplicación nueva sin demostrar una brecha medible.

## 3. Contrato de contratación bilateral

1. Formación/autoridad editorial resuelve la versión aplicable al operador, modalidad, oferta y componente; el cliente ve condiciones y acción explícita antes de contratar. El servidor deriva sujeto y alcance; no confía en un ID de política o precio enviado por navegador.
2. Crear prueba de aceptación y añadir a `politicas_ref` referencias de versión/hash y correlación mediante una versión de contrato acordada. Preservar semántica actual `kh11.quote.v1`, banderas de paquete, componentes, precios minor, vencimiento, emisor/destino y firma. Se debe especificar compatibilidad por versión, tratamiento de contratos antiguos y rechazo seguro si no existe política aplicable.
3. Reservas verifica firma, destinatario, sujeto, oferta, componentes, total, vencimiento y evidencia válida **antes** de crear la orden o activar pago. Igual cobertura para reserva directa, checkout individual, paquete, gratis y reintentos; sin reglas implícitas que hagan inválidas compras históricas. Una política nueva no modifica contratos ya celebrados; si cambia antes de contratar, renovar cotización y solicitar acto cuando corresponda.
4. Persistir copia del snapshot y referencia recuperable en autoridad comercial, acuse y eventos idempotentes. Conciliar fallos, duplicados, recarga, interrupción y recuperación sin generar cargo duplicado ni alterar ledger. `void`, cancelación, retracto, reversión y devolución parcial tienen decisiones y resultados separados.

## 4. Atención, plazos y privacidad

- Radicación accesible sin compra ni cuenta cuando corresponda; limitar automatización abusiva, no exigir información excesiva, generar acuse y código no enumerable. Seguimiento privado requiere autenticación o mecanismo de comprobación seguro y revocable; el identificador no basta como secreto. Registrar recepción aunque falle el envío de correo y ofrecer canal alterno.
- Clasificar solicitud antes de asignar regla: reclamación de consumo, retracto, reversión, consulta o reclamo de datos, garantía y solicitudes generales no comparten un único reloj. Fechas de inicio, calendario colombiano, suspensiones, prórrogas y avisos son parámetros versionados por tipo, modalidad y norma, **aprobados por JUR**. Registrar eventos de reloj y no reiniciarlo por cambio de responsable. SOP supervisa y puede actuar manualmente.
- Minimizar datos y permisos; separar borrador/editorial público, aceptación privada, expediente pedagógico y caso. Aplicar cifrado y ACL acordes al riesgo, prevención de IDOR y caché cruzada, `no-store` en privado, trazabilidad sin secretos, retención y borrado en proyecciones/índices/backups con excepciones documentadas. Robots y enlaces ocultos no sustituyen autorización.

## 5. Studio, ayuda, búsqueda y accesibilidad

Extender componentes de ayuda y Studio con roles separados de autor, revisor técnico/pedagógico/jurídico, aprobador y publicador; aplicar transición controlada, revisión concurrente, identidad de actor, motivo y auditoría. Mapear contexto y claves existentes a artículos canónicos con fallback explícito que nunca contradiga una política vigente.

Búsqueda inicial sobre títulos, resumen, texto autorizado, alias y roles; medir relevancia, acentos, resultados vacíos y rendimiento en datos sintéticos antes de añadir motor nuevo. Lista pública de versiones publicadas alimenta navegación, canonical y sitemap; excluir todo lo privado de proyección, caché y SEO. Comprobar HTML semántico, teclado/foco, lector, contraste, móvil, conectividad limitada y alternativa accesible; una prueba automática no es certificación WCAG.

## 6. Migración, compatibilidad y recuperación

- Solo tras aprobación: inventario y backup con restauración ensayada en laboratorio, preflight de permisos y volúmenes, migraciones aditivas reversibles, consumidores compatibles primero, importación con dry-run/idempotencia y control de colisiones. No usar datos reales como fixtures ni borrar registros.
- Habilitar por flags y alcance independiente: publicación de ayuda, políticas, PQR, aceptaciones y ventas. Un fallo en nueva publicación o compra nueva puede deshabilitarse sin suspender atención obligatoria, prestaciones ya contratadas, revocaciones ni recuperación de política histórica.
- Rollback de aplicación no revierte obligaciones ni borra casos, aceptaciones, snapshots, eventos o ledger. Ante incompatibilidad, conservar escrituras durables, desactivar nuevas operaciones afectadas y aplicar reconciliación manual auditada; restaurar solo según procedimiento y RPO/RTO aprobados. Ensayar recuperación bilateral, reintentos, vigencias y no duplicación en staging realmente aislado.

## 7. Aprobaciones antes de construir

DIR designa responsables, JUR/DAT/PED/FIN deciden aplicabilidad y tratamiento por alcance, TEC y Reservas aprueban autoridad/modelo/contrato y QA acuerda las pruebas negativas y el laboratorio. Las decisiones y condiciones específicas se registran en [GATE-ENTRADA-KH13](GATE-ENTRADA-KH13.md); una aprobación de diseño no equivale a permiso de despliegue ni a GN-3/GN-4.
