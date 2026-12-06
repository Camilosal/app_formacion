# Contrato de Extensibilidad hacia Fase 2 y Registro de Deuda Diferida — KH-11.11

**Fecha:** 2026-12-06  
**Versión de contrato:** `kh11.route-extension.v1`  
**Alcance:** Definición contractual hacia rutas de conocimiento aplicado (Fase 2), **sin implementar orquestador de rutas ni migrar el ledger de derechos fuera de Formación** (`Gate G5` en diseño/contrato).

---

## 1. Contrato de composición por referencia (`KH-11.11.01`)

Implementado para validación pura en [kh11-extensibility-contract.mjs](file:///home/ubuntu/negocio/data/app_formacion/src/lib/kh11-extensibility-contract.mjs):

- **Principio de referencia estricta (`cloning_not_allowed`):** Una ruta compuesta referencia recursos y acompañamientos existentes mediante `recursoId` / `recursoSlug` o `acompanamientoRef`. Queda prohibido clonar contenido pedagógico (`lecciones`, `bloques`, `contenido_md`, `contenido_html`) o importes (`precio_minor`, `precio_cop`, `monto_minor`) dentro de la definición de la ruta.
- **Separación entre estructura pedagógica y composición comercial:**
  - `estructuraPedagogica`: secuencia de etapas (`etapaId`) y nodos referenciados (`tipoNodo`: `'recurso' | 'acompanamiento'`).
  - `composicionComercial` (opcional): declara únicamente referencias de oferta/SKU (`skuId`, `offerCode`, `componentesRefs`), prohibiendo embeber árboles pedagógicos (`commercial_pedagogical_coupling_forbidden`).
- **Autonomía preservada de Fase 1:** Toda ruta debe mantener `preservaAutonomiaFase1: true`; los recursos y acompañamientos referenciados continúan operando e indexándose/adquiriéndose de forma autónoma sin depender de un orquestador Fase 2.

---

## 2. Reglas de reconocimiento de derechos previos (`KH-11.11.02`)

Evaluación implementada en `evaluatePriorRightsRecognition`:

1. **Licencia previa vigente (`recurso`):** Si el usuario cuenta con una concesión `estado === 'activa'` y no vencida (`vigencia_hasta` / `expira_en > now`), el nodo se clasifica como **reconocido** (`licencia_previa_vigente`) y se incluye en `itemsExcluidosDeCobro` (`evitaDobleCobro: true`).
2. **Derecho de acompañamiento vigente:** Si existe al menos un registro en `derecho-acompanamiento` para el recurso con `estado === 'activo'`, `unidades_disponibles > 0` y vigencia abierta, el nodo se reconoce (`derecho_acompanamiento_vigente`) sin cobrar de nuevo.
3. **Complementos recomendados:** Únicamente nodos no cubiertos, expirados (`licencia_expirada_o_inactiva` / `derecho_expirado`) o con saldo en cero (`unidades_agotadas`) pasan a `complementosRecomendados`.

---

## 3. Diseño de enlace con Misiones Vivas (`KH-11.11.03`)

Modelado en `linkAccompanimentToMissionMilestone`:

- **Entidades conectadas por referencia estable:** `expediente-acompanamiento` (`reserva_ref`), `proyecto-usuario` (`proyectoUsuarioId`), `hito-proyecto` (`hitoProyectoId`) y, cuando exista evaluación real, `entrega-practica` verificada.
- **Separación pedagógica estricta (`PED-01`):**
  - `progresoIndependienteDeConsumo: true`
  - `hitoCompletadoPorConsumo: false`: consumir 1 o más sesiones nunca marca un hito como completado ni emite competencia automáticamente.
  - `competenciaEmitida`: únicamente pasa a `true` cuando existe `evidenciaAplicacion` verificada con rúbrica aprobada (`aprobada === true && evidenciaId`), manteniendo `en_seguimiento_autonomo` en caso contrario.

---

## 4. Registro de decisiones diferidas (`KH-11.11.04`)

| ID | Tema diferido | Decisión vigente en Fase 1 | Disparador objetivo para ADR futuro |
|---|---|---|---|
| **DP-013** | Orquestación automática multi-etapa y checkout incremental sobre adquisiciones previas en Fase 2 | Se entrega contrato versionado (`kh11.route-extension.v1`) y validador puro; **no** se implementa orquestador ni catálogo compuesto en producción | Aprobación de piloto multi-ruta Fase 2 con ≥2 rutas validadas curricularmente |
| **DP-014** | Posible generalización del ledger de derechos consumibles fuera de Formación (hacia otros verticales en Reservas) | El ledger `derecho-acompanamiento` y `movimiento-derecho` permanece en Formación como única autoridad durante toda la Fase 1 | Necesidad verificada de un segundo vertical transaccional con consumibles en Reservas, sujeta a ADR independiente y plan de migración |

---

## 5. Gate G5 — Autonomía y compatibilidad (`REG-01`)

- Fase 1 conserva el 100% de autonomía operativa, de catálogo, de ledger y de agenda.
- No se introducen migraciones de esquema, endpoints comerciales nuevos ni activación de banderas (`KH11_CHECKOUT_ENABLED=false`, `KH11_BOOKING_ENABLED=false`).
- Cualquier implementación ejecutable de Fase 2 deberá aprobar un ADR y Gate propios partiendo de `kh11.route-extension.v1`.
