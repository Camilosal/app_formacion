# PM-08 — Riesgos, supuestos y decisiones

El registro REC-04 permanece fuente de los riesgos R01–R12; este documento no reetiqueta su evidencia. Revalidar severidad y propietarios al fijar SHA. Los riesgos adicionales PMR son propuestas.

| Riesgo | Tratamiento | Gate / rol |
|---|---|---|
| R02/UX-05 P0 | Gate server-side, prueba negativa y rollback fail-closed; desacoplado del IDS | I0.5 / Técnica KH-12 |
| R06 URLs/SEO | Comparar canonicals, redirects, status, metadatos, enlaces y rutas | I2 / Técnica editorial |
| R08 identidad | Marca única y revisión de todas las superficies, sin cambiar dominio/identidad legal | I1 / Diseño |
| R10 duplicación | Inventario antes de crear; consumidor real; retirar uso ad hoc gradualmente | I1–I4 / Técnica |
| R11 experimentación | E explícita; ningún content-type nuevo; parte pedagógica preservada | I3/I4 / Dominio |
| R01/R03 auth y privacidad | SSO allowlist, ACL y revocación, no exponer identificadores sensibles | I2/I4 / Seguridad |
| R04/R05/R07/R09/R12 | Consultar REC-04 original, revisar evidencia y mitigación antes de franja; no considerar cerrados por no probarse | Cada franja / QA |
| PMR-01 concurrencia KH-13 | Worktree aislado, SHA y diff atribuible; rebaseline tras integración | I0 / Técnica |
| PMR-02 falso verde | Destino de pruebas explícito, logs y estados NOT_RUN, no aceptar prueba en entorno equivocado | Cada gate / QA |
| PMR-03 diseño genérico | Épica portada, prototipo como intención, fotos propias y validación cualitativa | I2 / Diseño |
| PMR-04 fuentes/medios | Licencia y rendimiento; fallback local; optimizar antes de activar | I1/I2 / Diseño+QA |
| PMR-05 cobertura aparente | No confundir OBS con PRU ni 135 refs con tareas; PM-05 y acta | Cada gate / PM |
| PMR-06 V18 alcance parcial | No inventar persistencia, no eliminar documentación soportada; brecha separada | I4 / Dominio |

## Decisiones y cambios

G014-0, DEC-EXP=E, DEC-IDS=B, DEC-SCOPE=A son propuestas hasta firma PM-00. AJ-01..06 se describen en PM-01; registro de resolución debe contener ID, decisión, evidencia, impacto, fecha y aprobador. Cualquier excepción al gate, cambio de contrato o nueva dependencia se aprueba antes de implementar. DEC-EXP se reabre al cierre con discovery independiente si caso concreto exige hipótesis, variables, tratamientos, iteraciones y criterios persistidos. Evaluar dominio Granja Iwagé y otros consumidores sin asumir implementación existente. No implica apertura automática de KH-15 ni numeración aprobada.
