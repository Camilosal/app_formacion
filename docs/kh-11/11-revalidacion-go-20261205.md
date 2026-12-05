# 11 — Revalidación del gate KH-11.1

> **Actualización posterior:** el usuario informó que el administrador retiró los volúmenes históricos al compilar main para liberar espacio, y que los productos estaban validados. Se trabajará con main y producción actuales sin repetir la acumulación de contenedores. [Registro y límites](evidencias/volumenes-staging-ausentes.txt); esta actualización prevalece sobre el texto histórico de causa desconocida.

**Corte:** 2026-12-05, 15:16, Colombia. **Resultado:** se mantiene **NO-GO para implementar KH-11.1** y **NO-GO para venta** según el [gate vigente](GATE-ENTRADA-KH11.md). Esta revisión no constituye aceptación de riesgos ni aprobación de diseño o implementación.

La validación de los flujos de dinero, derechos y reservas corresponde a riesgo **R4**. No se ejecutaron pagos, órdenes, sincronizaciones, migraciones, despliegues ni pruebas contra servicios activos. El inventario Docker se consultó en lectura y las pruebas adicionales usaron datos sintéticos o una imagen candidata sin red.

## Revisiones y evidencia nueva

| Comprobación | Revisión, destino y resultado | Límite |
|---|---|---|
| Repositorios | Formación `4339c5cc294634fbfbd919c6afb366d87c07b448`; Reservas `663a82d453acd92f88fde7f4ae9ace4a480b5ad7`. Coinciden con el [acta](09-acta-solicitud-go.md); los documentos de Formación permanecen sin seguimiento de Git y Reservas no mostró cambios locales. | No se consultaron los remotos en vivo ni se demuestra identidad completa con el despliegue. |
| Identidad de eventos | **PASS de reproducción del hallazgo.** `node docs/kh-11/evidencias/prueba-colision-eventos.mjs`, ejecutado desde Formación, con datos sintéticos y sin red ni base de datos: dos líneas/componentes distintos del mismo target producen el mismo `eventId`. | La prueba confirma una colisión posible, no una pérdida de derechos ni un incidente real. El código actual no incorpora línea ni componente en el digest. |
| Metadatos de dependencias existentes | **PASS.** `python3 docs/kh-11/laboratorio/comprobar-dependencias.py`, desde Formación: Formación Astro, Reservas Astro y Reservas Strapi mantienen cero faltantes obligatorios, paquetes adicionales, discrepancias declaradas o manifiestos inválidos. | No recalcula integridad de archivos, no acredita instalación limpia ni identidad de las imágenes activas. |
| Imagen candidata de Strapi Formación | **PASS parcial**, 15:15:52–15:15:54 Colombia. `bash docs/kh-11/laboratorio/comprobar-dependencias-strapi-imagen.sh`, desde Formación, sin red, montajes ni inicio de Strapi y con sistema de archivos de solo lectura. La imagen candidata `sha256:888f20cd920645c5a066bea440661037575b82251e82dc93ee2840cc187082e0` tiene el mismo SHA-256 de `package-lock.json` que el checkout: `4982f16583d3cd51f227308b17fee675358ae3b793bbd48e89667aae91b70a52`. Se cotejaron 1454 entradas instaladas: 0 adicionales, 0 faltantes obligatorios o de desarrollo, 129 opcionales ausentes, 0 discrepancias declaradas y 0 manifiestos inválidos. La comprobación sintáctica `bash -n` del script también pasó. | Compara metadatos declarados y versiones de manifiestos, no hashes del contenido ni una instalación limpia. La imagen candidata **no** se ha identificado como equivalente al Strapi activo; tampoco se demuestra su procedencia integral. |
| Imágenes activas y volúmenes | **BLOCKED.** En el almacén Docker siguen sin encontrarse las imágenes con prefijos `aec3ce622a0d` y `4727dddd70bf` indicadas en [recuperación](08-recuperacion-y-rollback.md). Los cinco volúmenes de staging enumerados en la [evidencia anterior](evidencias/volumenes-staging-ausentes.txt) siguen sin aparecer en `docker volume ls`. | No se conoce la causa ni el contenido de esos volúmenes. Los respaldos de producción no acreditan recuperar el staging anterior. |

Las evidencias bilaterales y de recuperación anteriores siguen siendo válidas solo dentro de sus límites: pasaron recorridos gratuitos y sintéticos, y se restauró una copia local; no se probó el pago ni el outbox completo, una recuperación externa, el punto común entre sistemas o los objetivos RPO/RTO.

## Trabajo restante para el GO de implementación

1. **Definir y aceptar el alcance.** Revisar ADR-009, adenda y decisiones; registrar responsables, las decisiones aceptadas o diferidas con justificación y la autorización de KH-11.1. Las políticas comerciales que solo apliquen a venta conservan su gate posterior.
2. **Resolver el staging histórico y la trazabilidad.** Investigar con Infraestructura y los dueños de los datos la desaparición de los cinco volúmenes, su contenido y posibles copias. Identificar o reconstruir y ensayar artefactos compatibles de Formación y Reservas, sin atribuir equivalencia a la imagen candidata por esta prueba parcial.
3. **Cerrar integridad y durabilidad.** Diseñar y probar la identidad por línea/componente con compatibilidad para eventos anteriores; resolver o mitigar el inbox sin unicidad física y la recuperación del fallo de enqueue. La aceptación de una mitigación corresponde al responsable del riesgo.
4. **Completar el ensayo bilateral aislado.** Cubrir emisión automática, outbox, reintentos, acceso, reservas y la integración con Wompi Sandbox en un entorno dedicado y sin ruta a producción; conservar como evidencia parcial los casos sintéticos ya aprobados. Acreditar dependencias y artefactos según el alcance acordado.
5. **Acordar y ensayar recuperación.** Definir RPO/RTO, retención, cifrado, copia externa, roles y procedimiento de conciliación entre bases, archivos, pagos y derechos. Demostrar restauración funcional y rollback compatible sin perder obligaciones posteriores.
6. **Resolver las discrepancias del piloto y el plan de cambio.** Producto y Operaciones deben decidir sobre horario de Café, capacidad de Naturaleza y diferencia de catálogo; el dueño de Espacios Plus revisa sus duplicados. Mantener los cambios futuros revisables, compatibles y con flags apagados por defecto.

Los criterios completos y las firmas pendientes están en el [acta de solicitud](09-acta-solicitud-go.md). La implementación, la migración, el despliegue y la venta conservan ámbitos de decisión distintos; esta revisión no los autoriza.

## Actualización: superficie de KH-11.1 en main

**Corte de esta actualización:** 2026-12-05, aproximadamente 15:20–15:25, Colombia.

La inspección siguiente es preparatoria y no cambia el estado del gate. Se hizo en Formación `4339c5cc294634fbfbd919c6afb366d87c07b448` y Reservas `663a82d453acd92f88fde7f4ae9ace4a480b5ad7`. Se buscaron `tipo_recurso`, `tipoRecurso` y consumidores de las constantes y clasificadores relevantes; el inventario es focalizado y no demuestra que se hayan cubierto todos los consumidores indirectos o índices. No se cambiaron modelos ni se conectaron pruebas a servicios activos.

| Superficie | Comportamiento actual y consecuencia al diseñar `acompanamiento` |
|---|---|
| [Esquema Strapi](../../strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json) y [constantes de dominio](../../src/lib/kh-domain-core.mjs) | El enum obligatorio y `RESOURCE_TYPES` tienen once tipos y no incluyen `acompanamiento`. La [API de operación](../../src/pages/api/operacion/recursos/index.ts) rechaza tipos fuera de la lista; los formularios de Studio usan esa constante. Deben evolucionar de forma compatible y coordinada. |
| [Publicación / readiness](../../src/lib/kh-domain-core.mjs) | La función comprueba publicación, licencia, versión y oferta; solo aplica activos a descargables y ediciones a los tipos de evento existentes. Si se añade únicamente el tipo nuevo, no hay todavía validación específica de especialista, capacidad o condiciones del acompañamiento. Se necesitan guardas específicas antes de permitir su publicación. |
| [Catálogo y biblioteca](../../src/lib/kh-catalog-core.mjs) | Un tipo no reconocido cae en la presentación `academico` y el nombre visible recurre a la clave sin etiqueta. [Mi Biblioteca](../../src/lib/mi-biblioteca-loader.ts), [la ficha](../../src/components/recurso/ResourceAccessPanel.astro) y los filtros consumen esa clasificación o etiquetas; deben poder representar el servicio y sus acciones sin alterar los recursos existentes. El contrato de tipos de [catálogo](../../src/lib/kh-catalog-core.d.mts) también limita las categorías actuales. |
| [Agenda](../../src/lib/kh-events-core.mjs) y [sincronización con Reservas](../../src/lib/reservas-sync.ts) | Un recurso sintético `acompanamiento` con modalidad `sincronico` y sin edición no se clasifica como evento ni exige franja. En ese caso la sincronización actual escogería el tipo `producto`. La modalidad y el requisito de agenda necesitan un contrato explícito; no basta con añadir un enum. |
| [Derechos existentes](../../strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts) | El controlador aplica valores por defecto para alcance de versión y determina QR con tipos de evento o modalidad física. La evolución debe preservar derechos existentes y decidir expresamente qué corresponde al nuevo servicio. |

**Comprobación sintética local, sin red ni contenedores:** se invocaron directamente `RESOURCE_TYPES`, `classifyResourcePresentation`, `evaluateReleaseReadiness` y `classifyEventBookingMode` con un recurso hipotético de tipo `acompanamiento`, modalidad `sincronico`, publicado, con licencia, versión vigente y oferta disponible. Resultado: el enum actual no lo acepta; el clasificador devuelve `academico`; readiness devuelve `eligible: true` sin datos de especialista o capacidad; y la agenda devuelve `isEvent: false` y `requiresReservasSlot: false`. La API actual rechaza este tipo, por lo que esto es un **riesgo de implementación futura**, no una demostración de que exista un acompañamiento publicable en producción.

Antes de habilitar el nuevo tipo deben cubrirse al menos: rechazo sin habilitación/capacidad/política exigibles, publicación de un caso sintético elegible, clasificación y acción de la ficha acordadas, semántica de agenda virtual o presencial, y regresión de los once tipos actuales. Las comprobaciones deberán mantenerse locales o aisladas y proporcionadas al cambio, evitando duplicar contenedores o avances parciales.

**Regresión focalizada:** `env -i PATH="$PATH" node --test tests/kh-domain-core.test.mjs tests/kh04-catalog-collections-ui.test.mjs tests/kh06-events-agenda-checkin.test.mjs`, ejecutada desde el checkout de Formación con Node `v22.23.4`: **11 pruebas aprobadas, 0 fallidas y 0 omitidas**. Esta selección prueba comportamientos existentes de dominio, catálogo y agenda; no equivale a una regresión integral ni a una prueba del futuro tipo. El `package.json` del proyecto indica Node `>=26`, de modo que este resultado local no sustituye la ejecución en la versión requerida.

**Reproducción de las cuatro observaciones sintéticas:** ejecutar desde la raíz de Formación; el código solo importa funciones puras y no escribe ni usa red.

```bash
node --input-type=module <<'NODE'
import assert from 'node:assert/strict';
import { RESOURCE_TYPES, evaluateReleaseReadiness } from './src/lib/kh-domain-core.mjs';
import { classifyResourcePresentation } from './src/lib/kh-catalog-core.mjs';
import { classifyEventBookingMode } from './src/lib/kh-events-core.mjs';
const recurso = { tipo_recurso: 'acompanamiento', modalidad_entrega: 'sincronico', estado_editorial: 'publicado', licencia_tipo: 'institucional' };
const resultado = evaluateReleaseReadiness({ recurso, versionVigente: { estado: 'publicada', es_vigente: true }, oferta: { disponibilidad_comercial: 'disponible', version_scope: 'minor_updates' }, activos: [], ediciones: [] });
assert.equal(RESOURCE_TYPES.includes('acompanamiento'), false);
assert.equal(classifyResourcePresentation('acompanamiento'), 'academico');
assert.equal(resultado.eligible, true);
assert.deepEqual(classifyEventBookingMode(recurso), { isEvent: false, isVirtualOnly: false, requiresReservasSlot: false });
console.log('Diagnóstico reproducido; el tipo actual no está habilitado.');
NODE
```

## Actualización: tipado, identidad y ejecución de pruebas

- Se corrigió en el checkout la comprobación del resultado nulo de actualización de concesiones. La compilación TypeScript de Strapi pasó con `--noEmit` sobre una copia aislada con la versión corregida; el staging en ejecución conserva su snapshot anterior.
- Se preparó y probó en Reservas una identidad v2 que distingue línea, componente y beneficiario, conservando el hash legacy. Su envío está bloqueado expresamente: el receptor, el outbox y la recuperación integral del nuevo modelo aún no están integrados ni validados. Las compras nuevas siguen deshabilitadas.
- Se diseñaron las reglas de publicación y agenda en [05](05-diseno-detallado-propuesto.md#8-reglas-concretas-para-kh-111-publicación-y-agenda); aún deben implementarse y verificarse.
- Una primera ejecución local de las pruebas de webhook y reembolso usó sin querer el Redis compartido de producción en `127.0.0.1:6379`, por el valor predeterminado de la aplicación. El test de reembolso invoca `invalidateCache('pagos')`, que consulta y puede borrar claves de caché `strapi:pagos*`; no se conoce qué claves existían antes ni si alguna fue borrada. Los endpoints de Strapi y Wompi de ese test eran simulados. No hay evidencia de cambios en registros de pagos o reservas. Se modificaron esas pruebas para utilizar Redis en memoria y se repitieron en el namespace sin red del staging: 7 aprobadas, 0 fallidas. Esta repetición no demuestra que no hubiera invalidación de caché en la primera ejecución.
