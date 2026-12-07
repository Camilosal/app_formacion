# PM-04 — Dependencias y secuencia

DAG de 40 historias y 61 aristas; orden topológico comprobado. Las puertas de franja son adicionales al grafo. No iniciar una franja siguiente hasta aprobación de la anterior. EP-14 ejecuta controles en todas las franjas.

## Orden topológico técnico (no calendario)

HU-00-01 → HU-00-02 → HU-00-03 → HU-01-01 → HU-14-01 → HU-14-02 → HU-01-02 → HU-01-03 → HU-02-01 → HU-02-02 → HU-03-01 → HU-03-02 → HU-03-03 → HU-03-04 → HU-04-01 → HU-05-01 → HU-04-02 → HU-05-02 → HU-06-01 → HU-06-02 → HU-06-03 → HU-07-01 → HU-08-01 → HU-08-02 → HU-09-01 → HU-09-02 → HU-09-03 → HU-10-01 → HU-10-02 → HU-10-03 → HU-11-01 → HU-12-01 → HU-11-02 → HU-12-02 → HU-13-01 → HU-12-03 → HU-13-02 → HU-15-01 → HU-15-02 → HU-15-03

## Reglas

- I0: AUT-I0 antes de G014-1. I0.5: G014-1 + autorización específica. I1: G014-2 + I0.5 probado.
- I2–I4: gate previo y regresión del candidato. I5: cierre de todas las historias aplicables; excepciones documentadas.
- El trabajo concurrente de KH-13 se incorpora mediante integración explícita y nueva baseline si cambia un contrato.
- La ruta crítica por gates es I0 → I0.5 → I1 → I2 → I3 → I4 → I5; duración indeterminada hasta estimación real.
- PM-04-Dependencias.csv es fuente del DAG. No confundir dependencia técnica con autorización.
