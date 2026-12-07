# PM-10 — Mandato de ejecución por agentes

## Primera instrucción (una vez aprobado PM-00)

> Inicia KH-14.2 con revisión documental, no implementación. Lee PM-00 a PM-10, ADR-014 y REC-00 a REC-06 en KH-14.1. Confirma SHA, numeración y que no existan cambios concurrentes sin atribuir. Valida el paquete y las 135 referencias. Registra las decisiones E/B/A únicamente si el promotor las firma. Ejecuta I0-00 solo si AUT-I0 está explícitamente concedida y en laboratorio aislado; inventaría comandos y destinos antes de correrlos. Entrega BASELINE.md con pruebas, capturas, fallos, condiciones y propuesta de G014-1. No modifiques código funcional, datos de producción ni infraestructura; no ejecutes I0.5 ni IDS. Detente para revisión.

## Instrucción para I0.5 (separada, tras autorización)

> Ejecuta HU-01-01 a HU-01-03 sobre candidato aprobado. Verifica ADR-010 y consumidores antes de fijar contrato de readiness. Reusa fuente de verdad, protege mutación server-side y evita bypass por peticiones directas o carreras. No cambies otras reglas del negocio. Prueba V06 viable/inviable y regresión KH-12/KH-13/KH-05, auth y comercio aplicables. Ensaya rollback que conserve gate o suspenda temporalmente solo iniciar_ruta. Entrega acta GI05 y detente; no inicies IDS.

## Instrucción repetible I1–I4

> Ejecuta exclusivamente historias autorizadas de la franja y dependencias cerradas. Revisa archivos candidatos y fuente de verdad antes de editar; reutiliza/adapta/compone, no crees por defecto. Mantén metodología de seis momentos y documentación contextual con capacidades existentes. No introducir K10–K13 especializado, nuevas entidades, duplicación de datos ni contratos sin decisión. Aplica EP-14 transversal. Ejecuta baseline y regresión pertinente y suite acordada. Entrega diff atribuible, evidencias, PM-05 actualizado con resultados, defectos, rollback y acta; espera autorización de franja siguiente.

## Instrucción I5

> Verifica cierre de historias aplicables, escenarios V01–V16 y partes pedagógicas V17/V18; registra NA de subsistema persistido. Ejecuta auditoría y pruebas integralmente en staging. Prepara release y rollback sin desplegar hasta G014-5 aprobado. Tras autorización y seguimiento, registra G014-6 y retoma DEC-EXP con el promotor. No abrir automáticamente otro proyecto.

## Reglas para todo agente

No alterar trabajo concurrente KH-13, secretos, datos reales o entornos no autorizados. No simular resultados, no declarar éxito por test no ejecutado. No copiar prototipo como código productivo. Detenerse si aparece migración, contrato incompatible, P0, permiso insuficiente o necesidad de nuevo dominio. Proponer cambio con evidencia y aprobación antes de ejecutar.
