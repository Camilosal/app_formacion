# Validación del paquete

- Fuente documental consultada en GitHub: `81999ca6f8b6621761e9fe83327cd2e2f404df60`. Último commit recuperado en esta sesión; no se encontró nueva baseline ni acta firmada en ese listado.
- 16 épicas, 40 historias únicas, 135 IDs REC-02 únicos; conjunto exacto por familias S17/B11/P8/K18/AX13/IX13/V18/D014-16/UX-14/J7; ninguna referencia huérfana ni externa a ese conjunto.
- 61 aristas, todas referencian historias existentes; orden topológico completo, sin ciclos técnicos. Gate de franja adicional documentado.
- CSV leídos por csv.reader: ancho constante, sin filas duplicadas; sumas clasificación original {'Reutilizar': 43, 'Crear': 11, 'Componer': 5, 'Diferir': 12, 'No aplica': 2, 'Bloqueado': 1, 'Adaptar': 61}; evidencia original {'OBS': 112, 'NV': 17, 'NOT_RUN': 6}.
- Cobertura documental no equivale a prueba ni conformidad. No se ejecutó aplicación, CI, staging, Playwright, Wompi ni auditoría WCAG. Estimación relativa; candidatos de archivos sujetos a verificación en I0.
- No se modificó repositorio ni servidor; no se aprobaron decisiones en nombre del promotor.

## Verificación local en el repositorio (ciclo KH-14.2-I0, 2026-12-07, worktree `ce872ee`)

- MANIFEST.sha256: 16/16 OK antes de la firma de PM-00.
- Matrices confirmadas: 16 épicas, 40 HU únicas (M:23 L:16 S:1), 61 aristas con DAG acíclico, 135 IDs PM-05 = conjunto exacto REC-02 y transcripción idéntica a `81999ca`; sin referencias huérfanas; CSVs de ancho constante.
- Contraste con HEAD `ce872ee`: `estado_evidencia` sin deriva; 8 clasificaciones corrimieron por la reclasificación del promotor (I0.2) — ver AJ-07 en ACTA-I0-KH14-2.md.
- Correcciones de inventario: 93 archivos `tests/*.test.mjs` (no ~90), 47 componentes `.astro` (no 26), 36 content-types Strapi confirmado, 10 specs Playwright, 10 verificadoras staging.
- Línea base ejecutada tras esta validación: ver BASELINE.md.
