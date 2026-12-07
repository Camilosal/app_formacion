# PM-07 — Implementación, despliegue y rollback

## Procedimiento por franja

1. Autorizar alcance y gate; crear worktree/branch desde SHA acordado, verificar git status y trabajos concurrentes. No reset, stash, clean o checkout destructivo sobre árbol ajeno. No cherry-pick ciego. Fijar candidato y conservar manifest.
2. Revisar código real, contratos, ADR y tests; elegir reutilizar/adaptar/componer antes de crear. Identificar componentes consumidores; cambios pequeños y atribuibles. No cambios de schema, servicios, dependencias mayores, auth, pagos ni configuración fuera de alcance sin decisión.
3. Ejecutar pruebas de baseline y regresión aplicables en entorno aislado; usar sandbox, fixtures y datos minimizados. Generar capturas y logs sanitizados. Revisar diferencias visuales con prototipo y requisitos de accesibilidad.
4. Revisar diff y compatibilidad: URLs/SEO, ACL, grants, estados editoriales y flags KH-13, integraciones. Registrar rollback con candidato anterior probado. Si se requiere migración no autorizada, detener historia y formular decisión separada.
5. Entregar acta, manifest, resultados, defectos y propuesta de gate. No pasar de franja automáticamente. Merge/despliegue solo según aprobación y procedimiento existente.

## Estabilización R02 (obligatoria)

Reusar evaluación de readiness existente si realmente cubre la semántica de ADR-010/KH-12. El servidor evalúa condiciones autorizadas en el punto de mutación, evita carreras y efectos parciales; comprobar coherencia transaccional/idempotencia según infraestructura existente. Verificar cómo se tratan proyectos ya iniciados, ruta sin nodos, nodos opcionales, dependencias físicas/servicios, derechos y disponibilidad desconocida: no asumir que un estado editorial o madurez aislado define viabilidad. Proponer contrato 409 ped01_readiness_required tras comprobar consumidores y formato de error vigente. UI consume decisión del servidor, no calcula permiso propio. Registrar motivos seguros sin revelar información privada. Pruebas negativas deben demostrar ausencia de creación de proyecto/efectos derivados y caso positivo debe funcionar.

Rollback nunca restaura iniciar_ruta sin gate. Opción A: retirar UI nueva conservando validación API. Opción B: suspender únicamente acción de iniciar, con estado temporal compatible acordado (503 si procede, no adoptar 410 sin justificar), mensaje, observabilidad y recuperación; preservar otras acciones de rutas. Ensayar mecanismo antes de liberar. No revertir por completo commit de gate sin protección equivalente.

## Release I5

Confirmar G014-3 y G014-4; candidato exacto, imágenes y configuración, pruebas aisladas verdes, backup/restauración según runbook vigente y rollback ensayado. G014-5 requiere aprobación humana explícita. Liberar por mecanismo existente, no imponer blue-green/feature flags nuevos; si ya hay flag, verificar estado y destino. Smoke inmediato: inicio, buscar, ruta bloqueada/viable con cuenta de prueba, acceso y lectura, descarga, pago/retorno solo sandbox, evidencia privada, ayuda, métricas. Producción no usa fixtures destructivos ni pagos de prueba reales. Vigilar errores HTTP, latencia, abandonos de CTA, accesos denegados, inconsistencias de readiness y derechos; comparar baseline. Responsable y ventana de seguimiento se acuerdan antes de release (propuesta 24–72 h inicial + revisión 7 días). Si falla contrato crítico o hay fuga de datos, detener liberación y activar rollback seguro. Registrar incidente y evidencia. G014-6 solo tras seguimiento real.
