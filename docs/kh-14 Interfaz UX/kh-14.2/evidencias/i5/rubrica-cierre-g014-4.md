# Rúbrica de cierre G014-4 — repaso humano de release (HU-15-01)

> Qué es: la lista corta de comprobaciones que **tú** ejecutas para pasar G014-4 de
> **Condicional → PASS**. No es un comité ni un subsistema: son repasos propios de release.
> La parte automatizada ya está verde y reproducible (ver `README.md` y `matriz-validacion.csv`).
> Regla (PM-09): NOT_RUN ≠ PASS. Si un repaso destapa un defecto **real**, se arregla como los
> dos de este incremento (`aria-current`, `.ui-table-wrap`), no se justifica.

## Antes de empezar (1 comando)

```bash
# deja el SSR construido sirviendo en 127.0.0.1:4399 (requiere el docker de staging Up)
bash .tmp-ux/run-preview.sh   # en otra terminal; abre http://127.0.0.1:4399
```

Si el preview no arranca por el docker, usa el harness aislado (`node --test` de los tests
Playwright) — el objetivo es caminar la interfaz, no el entorno concreto.

## Los 3 repasos que sí puedes ejecutar

| # | Escenario | Qué hago (2–4 pasos) | Criterio de paso | Fecha · observado (rellenar) |
|---|-----------|----------------------|------------------|------------------------------|
| 1 | **V01 / V07 — dogfooding** | Entro como estudiante (magic-link) → recorro `/`, `/explorar`, una ficha `/p/[slug]`, `/mi-aprendizaje`, un recurso de comunidad. Navego **solo con teclado** una vez. | Ningún flujo se siente roto o engañoso; estados vacíos con orientación; foco/retorno visibles al teclear. | ______ |
| 2 | **V10 — escucha con lector** | Con NVDA/VoiceOver abro `/operacion/gobernanza` y `/explorar`. Tabulo hasta la tabla y el filtro de estado. | El lector anuncia la región desplazable, el filtro activo (`aria-current`) y los enlaces sin leer basura. (Lo automatizado ya dio 0 violaciones axe.) | ______ |
| 3 | **V09 / V16 — compra live staging** | `node scripts/verify-live-reservas-wompi-staging.mjs` (necesita `/tmp/formacion-staging.env` y `/tmp/reservas-staging.env` con claves `pub_test_`/`prv_test_`). O una compra manual de prueba en el staging. | La transacción sandbox llega a estado confirmado y el portal refleja el acceso; sin críticos. | ______ |

## La 1 exclusión que se confirma, no se ejecuta

| # | Escenario | Resolución honesta | Fecha · confirmado (rellenar) |
|---|-----------|--------------------|-------------------------------|
| 4 | **V11 — RUM p75 en campo** | **No accionable en laboratorio.** `BASELINE.md` §6 declara `p75 de campo = NA` (no hay CWV de campo autorizados; Swetrix no cubre este portal) y el ADR de KH-14 lo difiere. El número de campo no sustituye a los 18 datos de laboratorio ya capturados. Queda como **exclusión documentada**, no como tarea pendiente. | ______ |

## Criterio de cierre

- **G014-4 = PASS** cuando los repasos 1–3 estén marcados con fecha y sin críticos, y el 4 quede
  confirmado como exclusión. Se registra la evidencia aquí mismo (o en una acta breve) con el SHA
  sobre el que se ejecutaron.
- Si un repaso revela un fallo crítico → **bloquear release**, corregir y repetir ese repaso
  (reversal de HU-15-01). Los no-críticos se anotan como backlog sin bloquear el gate.
- Al pasar a PASS, actualizar en `PM-09-Gates-Actas.md` (fila y bloque G014-4) y en `PM-03-Backlog.md`
  / `PM-03-Backlog.csv` (HU-15-01: "En implementación" → "Aceptada") y `PM-05-Trazabilidad.csv` (D014-13).
