# 18-acta — GO de implementación en producción del núcleo KH-13.1 (forma mínima)

- **Fecha:** 2026-12-07 · **Base:** `a81a3da` (main local; `origin/main` en `c5926c9`)
- **Firma:** el titular de gate (DIR) designado y acumulado en [15-acta §2/§8](15-acta-designacion-titulares-kh13.md).
- **Qué es:** un solo acto que aprueba **desplegar el núcleo aditivo con el flag público apagado**. No es un informe de estado: las cuatro casillas de abajo son el contenido de la autorización.
- **Por qué en forma mínima:** el registro de firmas ([16](16-registro-firmas-kh13.md)) ya particiona suficientemente los actos; duplicar ese detalle en una acta nueva sería burocracia, y así lo decidió quien firma.

## 1. Las cuatro casillas

| # | Casilla | Qué se afirma | Límite que queda escrito |
|---|---|---|---|
| 1 | **GN-1 aprobada** — diseño, permisos, contrato técnico interno y plan de pruebas/rollback del ámbito | Alcance y diseño mínimo firmados hoy ([17-acta](17-acta-aceptacion-alcance-kh13-1.md)); ACL default-deny y negación por ausencia de flag en código; rollback decidido en Cond.7 | El plan de pruebas no incluye los 5 casos de navegador (`ProcessSingleton`) ni los 2 escenarios Strapi/PG bilaterales: defecto aceptado que **vuelve a bloquear en KH-13.7.02 y KH-13.8** |
| 2 | **GN-2 aprobada** — controles técnicos y operativos aplicables al núcleo | Baterías del repo en verde (26/26 de guardas, incluida la del propio registro de evidencias), laboratorio aislado sin red compartida, regresión KH-11/12 del Task 16 | Los [64 controles](08-reconciliacion-controles-normativos.md) MCN/DN siguen **sin dictamen**: diferidos a GN-3/GN-4. Aprobar GN-2 para el núcleo no es conformidad normativa del epic |
| 3 | **Orden de despliegue obligatorio** | (a) `pg_dump -Fc` de la base de Formación con manifiesto y SHA-256; (b) arrancar Strapi y dejar correr el sync; (c) **verificar después del arranque** `hash`, recuento de tablas y los 3 índices en `pg_indexes`; (d) si el log muestra `stopWithError` o `DDL omitido`, parar ahí | La verificación es por lectura de la base, nunca por el log ni por `/api/content-type-builder`. El paso (a) **no está ejecutado al firmar esta acta**: sin respaldo verificado, el despliegue no arranca |
| 4 | **Rollback** | Dejar el flag off o revertir el commit; las colecciones nuevas pueden quedar vacías sin afectar nada ajeno | El `DROP` de esquema no está autorizado por esta acta y exige acto aparte |

## 2. Lo que explícitamente NO autoriza

Abrir el lector público (**GN-3**, acto separado), habilitar o alterar cobro y el flag `WOMPI_ONLINE_ENABLED` (**GN-4**, acto separado), publicar contenido real, ejecutar migraciones de usuario, tocar una colección de KH-11/12, ni cambiar cualquier variable de entorno de producción salvo las que esta acta manda declarar en el paso 3.

## 3. Efecto sobre los instrumentos vigentes

`GATE-ENTRADA` filas `:25` y `:26` pasan a *Aprobada con límite para el núcleo aditivo*; la `:13` se reconcilia con lo que ya decían E-13E-18/E-13E-19 (Cond.5 acreditada con límite (i), no pendiente). En el registro: las casillas de GN-1/GN-2 y la del acto "desplegar" quedan firmadas **con precondición de respaldo**, y sigue vacía la de "aceptar el resultado del sync", que solo puede firmarse con la medición post-arranque en la mano.

## 4. Firma

| Acto | Rol | Nombre | Firma | Fecha |
|---|---|---|---|---|
| GO de despliegue aditivo con flag off (casillas 1–4) | Titular de gate (DIR) | Camilo Saldarriaga | firmado electrónicamente en este documento | 2026-12-07 |

Con esta firma queda autorizado el despliegue **una vez** se ejecute y verifique el respaldo del paso 3(a). Nada más queda pendiente de este lado para llegar a producción: lo que sigue (GN-3, GN-4) es un acto de voluntad distinto, no trabajo acumulado.

## 5. Constancia de ejecución (no altera lo firmado arriba)

El despliegue se ejecutó el 2026-12-07: respaldo verificado con SHA-256 `288d2576…`, imagen construida desde un árbol cuyo código es idéntico a `origin/main`, contenedor recreado 21:09:07Z→21:09:30Z, y verificación post-arranque **por lectura de la base** (no por log): 4 tablas nuevas, 0 perdidas, huella `5c1d8f45…`→`f734ec42…`, invariante de vigente presente, 0 filas, 403 en los endpoints sin credencial y 0 rutas públicas en el build desplegado. La ventana sin API fue de unos 44 segundos. Detalle en [16-registro §5.1](16-registro-firmas-kh13.md) y en la fila E-13E-28.

Dos cosas que esta acta **no** hizo, para que no se lean como hechas: no reconstruyó `formacion_app`, así que el lector público no está desplegado en absoluto (abrir GN-3 exige ese build, no solo encender el flag), y no se tomó ni se probó restauración bilateral con Reservas.
