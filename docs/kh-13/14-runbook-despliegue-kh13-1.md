# Runbook de Despliegue KH-13.1 (Núcleo Editorial)

**Fecha (UTC):** `2026-12-07`
**Naturaleza:** documento de **preparación**. No autoriza el despliegue, no abre GN-2/GN-3/GN-4 y no acredita la procedencia imagen↔commit (Cond.5).
**Línea base de código:** `e381129` + los endurecimientos `f5f4283` (DDL y concesión de acción), `0c6e120` (guarda de build) y `bdeb889` (suite de guardas).
**Referencias:** diseño [11](11-diseno-kh13-1-nucleo-editorial.md), plan [13](13-plan-implementacion-kh13-1.md), evidencias [GATE-KH-13-EVIDENCIAS.md](GATE-KH-13-EVIDENCIAS.md) (filas E-13E-16 y E-13E-17), mecánica verificada en `strapi/node_modules/@strapi/`.

---

## 1. Qué le pasa a la base de datos en el primer arranque (no es opcional)

Strapi **5.63.0 no tiene `autoSync`**: la llamada es incondicional en el arranque (`@strapi/core/dist/Strapi.js:377`, dentro de `bootstrap()`) y `sync()` no lee ninguna bandera (`@strapi/database/dist/schema/index.js:79-100`); el TODO upstream que lo reconoce sigue en el fuente (`schema/index.js:76-78`). `settings.runMigrations` solo omite migraciones de usuario y `settings.forceMigration` solo puertas de **caída** — ninguna impide **crear** tablas (`@strapi/database/dist/index.js:266-270`, `schema/builder.js:72,92,206,256`). `strapi/config/database.ts` no define `settings`, así que rigen los defaults.

Consecuencia operativa: **el primer arranque de un contenedor con este código modifica la base de datos.** En una base ya poblada con KH-13.1 el efecto es aditivo; en una base donde aún no existe, crea `articulos_editoriales`, `revisiones_articulo` y sus dos tablas de enlace (`articulos_editoriales_revision_vigente_lnk`, `revisiones_articulo_articulo_lnk`) y después ejecuta el `bootstrap()` de `strapi/src/index.ts`, que aplica los DDL del array `ddlStatements`. Esto se verificó en régimen de producción contra una base virgen (E-13E-17: 158 tablas, las 4 de KH-13 incluidas).

Por eso el sync **debe ser un paso explícito, respaldado y autorizado por Dirección**, nunca un efecto colateral del boot:

1. Respaldo lógico previo de la base de Formación (`pg_dump -Fc`), con manifiesto y SHA-256, en la misma forma que el punto 1 del acta de KH-11.
2. Ejecución en la ventana acordada, con el contenedor monitorizado y el log a la vista (`docker logs -f formacion_strapi`).
3. Chequeo inmediato de sección 3 antes de tocar cualquier flag o de exponer ruta alguna.
4. Si el arranque muestra un `stopWithError` o un `DDL omitido`, se detiene ahí: no se avanza al paso de verificación funcional.

No usar `strapi/database/migrations/` como alternativa en este ciclo: las migraciones de usuario corren **antes** del sync (`schema/index.js:79-100`), así que en una base virgen las tablas de KH-13 aún no existirían; el sitio correcto hoy es el bootstrap, que corre después.

## 2. Token interno: el action propio ya no se añade a mano

Con `f5f4283`, el `bootstrap()` concede `api::revision-articulo.revision-articulo.promoverVigenteArticulo` a todo token `type=custom` que ya tenga `api::revision-articulo.revision-articulo.update` (`tokenActionGrants` en `strapi/src/index.ts`, mismo mecanismo KH-02 que `version-recurso.promoverVigente`: orden `api_token_permission_ord`, transacción e idempotencia por `whereNotExists`). **No hay que editar `STRAPI_TOKEN` para esta acción.** El `baseAction` elegido no es una conjetura: el BFF promueve estados con `strapiUpdate('revisiones-articulo', …)` → `PUT /api/revisiones-articulo/{doc}` (`src/pages/api/operacion/editorial/revisiones/[id]/transicion.ts:72`, `src/lib/strapi.ts:126`), de modo que un token que no tuviera `update` no serviría para el flujo en absoluto.

Verificación en la instancia (esperado: 5 filas CRUD + 1 con el action propio):

```sql
SELECT t.id, t.name, t.type, p.action
FROM strapi_api_tokens t
JOIN strapi_api_token_permissions_token_lnk l ON l.api_token_id = t.id
JOIN strapi_api_token_permissions p ON p.id = l.api_token_permission_id
WHERE t.name = '<token que alimenta STRAPI_TOKEN>' AND p.action LIKE 'api::revision-articulo%'
ORDER BY l.api_token_permission_ord;
```

El log del arranque deja la línea `[kh-02 bootstrap] Granted api::revision-articulo.revision-articulo.promoverVigenteArticulo to custom API token id=<n>`; si no aparece y la consulta devuelve solo las 5 CRUD, la concesión no se aplicó. Comprobar entonces, en orden: que el token sea `type=custom` (el bucle filtra por ese tipo), que tenga la acción base `…revision-articulo.update` y que `strapi_api_token_permissions` exista (las tablas de admin se crean en el primer arranque).

Si el token **no** es `type=custom`:

- `full` (acceso total): no necesita la concesión — el action propio ya está cubierto; verificar con la llamada funcional de 3.4 y registrar en el acta que el BFF opera con acceso total (riesgo de mínimo privilegio, fuera del alcance de este runbook).
- `read-only`: el bucle no concede nada y la promoción devolverá 403. Crear un token `custom` con las 5 acciones CRUD de `articulo-editorial` y `revision-articulo` (el propio bootstrap añade el action extra en el siguiente arranque) o, como solución transitoria y trazada, añadir el UID a mano en el panel de Admin → API Token.

## 3. Verificación post-arranque (obligatoria, en este orden)

### 3.1 Los tres índices UNIQUE existen en PG

```sql
SELECT tablename, indexname FROM pg_indexes
WHERE indexname IN ('ux_articulos_editoriales_clave',
                    'uq_revisiones_articulo_numero',
                    'uq_revisiones_articulo_unica_vigente');
```

**Esperado: 3 filas.** Cada DDL va envuelto en `try/catch` y un fallo solo emite `strapi.log.warn('[kh-02 bootstrap] DDL omitido o pendiente: …')` (`strapi/src/index.ts:88-93`), así que la ausencia de avisos no prueba nada: hay que consultar `pg_indexes`. Antes de desplegar, comprobar que no hay datos que impidan crear el índice (un `CREATE UNIQUE INDEX` sobre filas duplicadas falla en silencio):

```sql
SELECT clave, count(*) FROM articulos_editoriales GROUP BY clave HAVING count(*) > 1;
SELECT articulo_document_id, numero, count(*) FROM revisiones_articulo
 WHERE articulo_document_id IS NOT NULL GROUP BY 1,2 HAVING count(*) > 1;
SELECT articulo_document_id, count(*) FROM revisiones_articulo
 WHERE es_vigente = true GROUP BY 1 HAVING count(*) > 1;
SELECT count(*) FROM revisiones_articulo WHERE articulo_document_id IS NULL;
```

Los tres primeros deben dar `0` filas y el cuarto `0`: los índices son parciales sobre `… IS NOT NULL` porque replican exactamente lo que `assertNumeroUnico`/`assertUnicaVigente` comparan (`revision-articulo/…/lifecycles.ts:53-86`), y la columna es el atributo string denormalizado `articulo_document_id`, no una columna de la relación. Si la última consulta no da 0, la serie `(articulo, numero)` de esas filas queda fuera del índice: resolverlas antes de fiarse de la guarda de PG. Si falta un índice, corregir los duplicados y relanzar el contenedor (el DDL es idempotente).

### 3.2 `dist/src/components` no quedó vacío

```bash
docker exec formacion_strapi sh -c 'ls /app/dist/src/components && find /app/dist/src/components -type f -name "*.json" | wc -l'
```

**Esperado: `leccion` y `7`.** La imagen ya no puede construirse con ese directorio incompleto: `strapi/Dockerfile:18-23` compara los conteos de `src/components` y `dist/src/components` y falla el build. Un contenedor construido **antes** de `0c6e120` no tiene esa guarda, así que la comprobación se hace igualmente en el despliegue. Si el conteo difiere, no arrancar el sync con ese código: las tablas `components_leccion_*` desaparecerían del esquema (E-13E-17 documentó que sin el `cp` de la línea 16 el arranque no falla pero no crea ni una de las 7 tablas).

### 3.3 Estado del flag

`KH13_EDITORIAL_PUBLIC_ENABLED` debe seguir en `false` (default declarado en `.env.example:24`). El código solo lo considera activo si vale exactamente `'true'` (`src/pages/api/public/articulos/[familia]/[slug].ts:19`, `src/pages/api/operacion/editorial/revisiones/[id]/transicion.ts:29`), de modo que ausente = apagado. Verificar el valor efectivo del contenedor `formacion_web` y la consecuencia lectora: `GET /api/public/articulos/<familia>/<slug>` → **404** con `Cache-Control: no-store`, y el lector **no** debe consultar Strapi. Encenderlo es una decisión de Dirección aparte de este runbook.

### 3.4 Humo no destructivo de la ruta propia

Con el token del BFF, `POST /api/revisiones-articulo/promover-vigente` con cuerpo JSON `{articuloDocumentId, revisionDocumentId}` sobre datos de laboratorio: **200** con la promoción aplicada (la vigente anterior queda `archivada`/`f`), **409** si la revisión no está publicada, **404** si el documentId no existe, **403** si la concesión de la sección 2 no se aplicó. Sin token: **403**. Un JWT de admin no aplica en `/api/*` (**401**).

## 4. Rollback aditivo

Reversible sin tocar datos, en este orden y solo con lo nuevo de KH-13:

```sql
DROP INDEX IF EXISTS uq_revisiones_articulo_unica_vigente;
DROP INDEX IF EXISTS uq_revisiones_articulo_numero;
DROP INDEX IF EXISTS ux_articulos_editoriales_clave;
```

- **No** se hacen `DROP TABLE` de `articulos_editoriales` ni `revisiones_articulo`: los datos editoriales son la razón de ser del ciclo. Retirar el contenido equivale a desactivar el flag, no a borrar las tablas.
- **No** se revierte la imagen de Strapi a un tag anterior a KH-13 sin respaldo previo: un binario sin esos content-types declara ante el sync que las tablas "ya no están en el esquema de usuario" y, con `forceMigration` en `true`, las **derriba con sus filas** (`@strapi/database/dist/schema/diff.js:341-357` → `schema/builder.js:90-92`). Si hay que volver atrás, volcar antes esas dos tablas (`pg_dump -t`) o fijar `database.settings.forceMigration: false` en el arranque del rollback y dejar constancia en el acta.
- Las concesiones de token son aditivas e idempotentes; si se quisiera retirar la acción, se borra el permiso del token desde el panel de Admin.
- Restauración formal desde el `pg_dump -Fc` del paso 1 si el sync produjo algo no previsto.

## 5. Procedencia y lo que este runbook NO cierra

- **Cond.5:** no se despliega sin procedencia imagen↔commit acreditada (rebuild desde un commit conocido con `ARG GIT_SHA` + etiqueta OCI verificable, y comprobación del SHA construido). Una imagen "sana" sin procedencia demostrada no es un candidato de despliegue.
- **GN-2/GN-3/GN-4:** este documento **no** las cierra ni las acorta. Endurecer el esquema, conceder el action y documentar la ventana de sync son trabajo técnico de despliegue; la publicación efectiva del lector, el contenido y el dictamen de los 64 controles siguen en sus propios gates y requieren autorización expresa de Dirección. Los 4 flujos de navegador siguen diferidos por el defecto ambiental del `ProcessSingleton`.
- El índice UNIQUE existe desde el momento en que se crea: no desduplica el pasado ni sustituye a los lifecycles, que siguen siendo la primera línea (ventana de carrera cerrada solo en PG, no en la validación).
