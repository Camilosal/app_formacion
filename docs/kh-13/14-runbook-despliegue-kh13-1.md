# Runbook de Despliegue KH-13.1 (Núcleo Editorial)

**Fecha (UTC):** `2026-12-07`
**Naturaleza:** documento de **preparación**. No autoriza el despliegue y no abre GN-2/GN-3/GN-4. La procedencia imagen↔commit (Cond.5) **no estaba acreditada** cuando este documento se redactó; quedó acreditada con el límite (i) en `119a9e1` (fila E-13E-18) y así se consigna en la sección 5.
**Línea base de código:** `e381129` + los endurecimientos `f5f4283` (DDL y concesión de acción), `0c6e120` (guarda de build) y `bdeb889` (suite de guardas).
**Referencias:** diseño [11](11-diseno-kh13-1-nucleo-editorial.md), plan [13](13-plan-implementacion-kh13-1.md), evidencias [GATE-KH-13-EVIDENCIAS.md](GATE-KH-13-EVIDENCIAS.md) (filas E-13E-16 y E-13E-17), mecánica verificada en `strapi/node_modules/@strapi/`.

---

## 1. Qué le pasa a la base de datos en el primer arranque (no es opcional)

Strapi **5.63.0 no tiene `autoSync`**: la llamada es incondicional en el arranque (`@strapi/core/dist/Strapi.js:377`, dentro de `bootstrap()`) y `sync()` no lee ninguna bandera (`@strapi/database/dist/schema/index.js:79-100`); el TODO upstream que lo reconoce sigue en el fuente (`schema/index.js:76-78`). `settings.runMigrations` solo omite migraciones de usuario y `settings.forceMigration` solo puertas de **caída** — ninguna impide **crear** tablas (`@strapi/database/dist/index.js:266-270`, `schema/builder.js:72,92,206,256`). `strapi/config/database.ts` no define `settings`, así que rigen los defaults.

**La llamada es incondicional; el efecto, no** (corrección de mecanismo impuesta por `paso3-lab-report.md` §2.3 y §2.4, ya enmendada por su auditoría — el resultado de la afirmación anterior se mantiene, su explicación no). Dentro de `sync()`, si `strapi_database_schema` ya tiene fila, Strapi compara la columna `hash` almacenada con `hashSchema(userSchema)` (`@strapi/database/dist/schema/index.js:91-93`) y **si coinciden sale por `'UNCHANGED'` sin emitir ni un DDL** (`:97-98`); solo cuando difieren vuelve a entrar en `syncSchema()` (`:95`). Las otras dos entradas a `syncSchema()` tampoco aplican aquí: que no haya esquema persistido (`:87-89`, el caso de base virgen de E-13E-17) o que haya migraciones de usuario pendientes (`:81-84`, y `strapi/database/migrations/` está vacío). La tabla del fingerprint se crea con las columnas `schema`, `time` y `hash` (`@strapi/database/dist/schema/storage.js:9,15-19`) y `hashSchema` es un sha256 del JSON con las tablas ordenadas por nombre (`storage.js:48-54`), así que **la variable que decide el despliegue es el `hash`, no el JSON ni el estado de las tablas en disco**.

Consecuencia operativa, ya medida sobre una base poblada: **desplegar código nuevo sí modifica la base de datos, y un arranque sin cambio de código no la repara.** Como el código de KH-13.1 declara 4 tablas que el fingerprint escrito por el código viejo no tiene, `hashSchema(userSchema)` cambia forzosamente, `sync()` entra y crea `articulos_editoriales`, `revisiones_articulo` y sus dos tablas de enlace (`articulos_editoriales_revision_vigente_lnk`, `revisiones_articulo_articulo_lnk`) **sin tocar el contenido ajeno**; después corre el `bootstrap()` de `strapi/src/index.ts`, que aplica los DDL del array `ddlStatements` (`:69-77`) y el bucle `tokenActionGrants` de la sección 2. Así ocurrió en el laboratorio: `hash` moviéndose `f734ec42…` → `76057af8…`, las 4 tablas y los 3 índices parciales apareciendo sobre una base con filas ajenas y las **61** tablas comparadas idénticas en recuento y md5 —las 61 son las que sobreviven al filtro del guion, que excluye 97 de 158, incluidas las 86 de enlace `_lnk`: `/tmp/paso3-h-aux.txt` (61 líneas, 0 `_lnk`) y `/tmp/paso3-conteos-antes.csv` (86 filas `_lnk`)— (§2.4, `/tmp/paso3-fase2c.out:6,19-27,78-79` y `/tmp/paso3-fase2b.out:29,31-32`). Contra una base virgen estaba ya verificado en régimen de producción (E-13E-17: 158 tablas, las 4 de KH-13 incluidas).

Y la mitad que el texto anterior no decía: **un borrado físico de las tablas sin cambio de código no las recrea.** Con las 4 tablas fuera y el `hash` intacto, `sync()` no creó nada y el contenedor quedó `running` con `/api/health` en `{"ok":true,…,"strapi":true,"redis":true}` y las tablas ausentes; lo único que se intentó fueron los 3 `CREATE UNIQUE INDEX` del `bootstrap()`, que salieron como 3 líneas `warn` —el log termina en el nombre del índice, sin detalle del fallo— (`/tmp/paso3-fase2b.out:16-26`; el mismo patrón en `/tmp/paso3-recup.out:6-16`). *Que* el motivo de ese fallo fue la ausencia de la relación **no sale del log**: sale de la sonda psql que el guion lanzó contra las tablas ya borradas (`/tmp/paso3-fase2b.err:1-2`) y se cita como tal, porque el filtro de esa fase descartó las líneas de continuación del `warn`. Podar solo el JSON del fingerprint dejando el `hash` viejo da el mismo resultado (`/tmp/paso3-fase2b.out:11`). *Límite honesto de esa medición:* la fase 2.4 no reconstruyó la huella histórica de una instalación previa a KH-13.1 —el JSON que quedó era el fingerprint *actual* de esa base sin las 4 tablas, `151 -> 151`—; lo que varió fue el `hash`. El caso de producción queda cubierto **por el mecanismo**, no por una simulación del histórico, y la huella pre-KH-13.1 sigue sin probarse.

**El atributo `"unique": true` del schema no crea restricción ni índice en PostgreSQL, pero tampoco es inerte** (segunda corrección de este ciclo: la fila E-13E-18 lo llamó «inerte», y eso era más fuerte de lo que los artefactos sostienen). Lo que hace Strapi es añadirle al validador de entidades un test `unique` que emite un `SELECT … findOne` y falla con `This attribute must be unique` (`@strapi/core/dist/services/entity-validator/validators.js:236`, consulta en `:283-288`, y solo se añade si el atributo es `uid` o declara `unique`, `:105`), con dos saltos que importan: ignora valor `nil` o cadena vacía (`:240`) y no valida borradores (`:250`). Es comprobación de capa de aplicación, **no atómica**, y por eso no sustituye al índice. El laboratorio la observó actuar: el seed del runner abortó con ese texto exacto al re-crear `activo-conocimiento.asset_key` y `oferta-comercial.codigo`, los dos con `"unique": true` (`/tmp/paso3-fase2.out:46`, `scripts/kh11-staging/formacion.cjs:50`, `strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json:17` y `strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json:17`). Para el núcleo editorial hay asimetría: `articulo-editorial.clave` **sí** lo declara (`strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json:12`), luego cuenta con guarda de capa además del índice; `revision-articulo.numero` **no** lo declara (solo `required`, `strapi/src/api/revision-articulo/content-types/revision-articulo/schema.json:19`), así que su unicidad la sostienen únicamente `assertNumeroUnico` (`strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts:72-86`) y el índice crudo del bootstrap.

Por eso el sync **debe ser un paso explícito, respaldado y autorizado por Dirección**, nunca un efecto colateral del boot:

1. Pre-vuelo del fingerprint (nuevo, y es el que decide): leer el `hash` almacenado y el recuento de tablas antes de arrancar — `SELECT hash, length(schema::text) FROM strapi_database_schema;` y `\dt` de las 4 de KH-13. Si el `hash` coincide con el que calcula el código desplegado, **no va a pasar nada**, por mucho que falten tablas: hay que forzar el cambio con el código correcto o asumir que el esquema no se aplica.
2. Respaldo lógico previo de la base de Formación (`pg_dump -Fc`), con manifiesto y SHA-256, en la misma forma que el punto 1 del acta de KH-11.
3. Ejecución en la ventana acordada, con el contenedor monitorizado y el log a la vista (`docker logs -f formacion_strapi`).
4. Chequeo inmediato de sección 3 antes de tocar cualquier flag o de exponer ruta alguna, y **después del arranque** con `\dt` + `pg_indexes` leídos en la base: ni `strapi.log` ni `/api/health` son señal de que el esquema exista —el laboratorio documentó un contenedor `running` con `strapi:true` y las 4 tablas ausentes (§2.3)—.
5. Si el arranque muestra un `stopWithError` o un `DDL omitido`, se detiene ahí: no se avanza al paso de verificación funcional.

No usar `strapi/database/migrations/` como alternativa en este ciclo: las migraciones de usuario corren **antes** de la comparación de esquema dentro del propio `sync()` (`schema/index.js:81-84`), así que en una base virgen las tablas de KH-13 aún no existirían; el sitio correcto hoy es el bootstrap, que corre después.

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

> Nota sobre `api_token_permission_ord`: no es un typo ni una columna de negocio. Existe porque la
> relación `api_token → permissions` es many-to-one con columna inversa, y Strapi materializa el
> orden de esa colección en la tabla de enlace (`@strapi/database/dist/metadata/relations.js:365-366`
> y `utils/identifiers/index.js:129-133`, vía `strapi_api_token_permissions_token_lnk`). El propio
> bootstrap la respeta al insertar: calcula `max(api_token_permission_ord)+1` dentro de la
> transacción (`strapi/src/index.ts:154-158`) para no reordenar los permisos que el panel ya muestra.

Alcance del bucle, para no prometer más de lo que hace: la concesión se aplica **solo** a tokens
`type='custom'` que **ya** tengan la acción base, y **solo en el arranque**. Los dos tokens por
defecto (`Read Only`, `Full Access`) no entran porque no son `custom`, y un token `custom` creado
después del arranque no recibe el UID hasta el siguiente reinicio (laboratorio §4.3).

El log del arranque deja la línea de éxito `info: [kh-02 bootstrap] Granted api::revision-articulo.revision-articulo.promoverVigenteArticulo to custom API token id=<n>` (`strapi/src/index.ts:177`). Las dos cadenas que hay que saber leer, literalmente:

| Cadena en el log | Fuente | Qué significa |
|---|---|---|
| `[kh-02 bootstrap] Granted …promoverVigenteArticulo to custom API token id=<n>` | `strapi/src/index.ts:177` | La concesión se aplicó en ESTE arranque (es la única vez que se aplica). |
| `[kh-02 bootstrap] No se pudo sincronizar permiso api::revision-articulo.revision-articulo.promoverVigenteArticulo: <causa>` | `strapi/src/index.ts:180` | El bucle falló y **siguió de largo**: el contenedor arranca "sano" y la promoción devuelve 403. Con este aviso presente, la afirmación «no hay que editar `STRAPI_TOKEN` a mano» **deja de ser cierta**: hay que intervenir el token. |

Si aparece el segundo aviso, confirmar en este orden y dejar constancia en el acta:

1. Que el fallo es del bucle y no de la existencia del token: `SELECT id, name, type FROM strapi_api_tokens;` — el bucle solo procesa `type='custom'` (`strapi/src/index.ts:135`).
2. Que la causa no es de esquema: en 5.63.0 verificado en laboratorio contra una base sincronizada desde cero, `strapi_api_token_permissions` **sí** tiene `document_id` y `published_at` (`\d` en `rh-lab-report.md` §4.1), luego el `insert` de `strapi/src/index.ts:159-167` no puede fallar por columna inexistente. Un fallo real apunta a permisos sobre las tablas de admin, a la transacción, o a que el esquema de esas tablas cambió de versión.
3. Que la fila no quedó a medias: la concesión se hace en una transacción por token (`:153-176`), así que o hay fila en `strapi_api_token_permissions` enlazada por `strapi_api_token_permissions_token_lnk`, o no hay nada. La consulta de la sección 2 resuelve la duda; `node scripts/verify-kh13-staging.mjs` la automatiza (con la invocación completa de §3.1, que necesita `STAGING_APP_CONTAINER`).
4. Solo si tras estos tres pasos sigue sin haber fila: añadir el UID desde Admin → API Tokens (solución transitoria y trazada) o recrear el token como `custom` y reiniciar.

Verificado también en laboratorio (no es teoría): la concesión es **idempotente entre arranques** — el tercer arranque sobre el mismo estado no duplicó la fila ni emitió `Granted` ni `warn` (el `whereNotExists` de `:143-149`), y `GET /admin/api-tokens/:id` refleja la acción (9 acciones visibles para un humano en el panel). El par causal **403 → reinicio → 200** con el mismo token está documentado en `rh-lab-report.md` §4.2-4.3.

Si el token **no** es `type=custom`:

- `full` (acceso total): no necesita la concesión — el action propio ya está cubierto; verificar con la llamada funcional de 3.4 y registrar en el acta que el BFF opera con acceso total (riesgo de mínimo privilegio, fuera del alcance de este runbook).
- `read-only`: el bucle no concede nada y la promoción devolverá 403. Crear un token `custom` con las 5 acciones CRUD de `articulo-editorial` y `revision-articulo` (el propio bootstrap añade el action extra en el siguiente arranque) o, como solución transitoria y trazada, añadir el UID a mano en el panel de Admin → API Token.

## 3. Verificación post-arranque (obligatoria, en este orden)

### 3.1 Los tres índices UNIQUE existen en PG (automatizado)

```bash
# STAGING_APP_CONTAINER es OBLIGATORIO desde `ffe3b6f` (se quedó sin default por I1): pegado sin él,
# el verificador sale rojo por configuración faltante y sin ejecutar un solo `docker exec`.
STAGING_APP_CONTAINER=formacion_staging_app node scripts/verify-kh13-staging.mjs

# Equivalente con el fichero env de la pila (el verificador también lee ahí STAGING_APP_CONTAINER):
# todas las variables viven en /tmp/formacion-staging.env, o se le apunta con STAGING_ENV_FILE.
STAGING_ENV_FILE=/tmp/formacion-staging.env node scripts/verify-kh13-staging.mjs
```

Las dos formas son las que documenta la cabecera del propio script (`scripts/verify-kh13-staging.mjs:71`). Si el env file no se puede leer, la puerta lo dice además en stderr con una línea `WARN [KH13-ENV-FILE] …` antes de cualquier aserción: no es un fallo duro (si todo viene del entorno no hace falta), pero el rojo posterior ya no puede confundirse con una causa distinta.

Cómo se lanzó la corrida real de Cond.5, para repetirla (`/tmp/cond5-gate.env`, sin secretos aquí; el laboratorio se levanta con `bash scripts/kh11-staging/staging.sh up`, que **exige `rg` en el PATH** desde `cbc018a` porque `wait_ready` decide con él):

```bash
set -a; . /tmp/cond5-gate.env; set +a
node scripts/verify-kh13-staging.mjs
```

| Variable | Valor de la corrida | Por qué ese valor |
|---|---|---|
| `STAGING_APP_URL` | `http://127.0.0.1:4338` | el proxy del laboratorio publica el BFF en loopback (`proxy.cjs`) |
| `STAGING_APP_CONTAINER` | `kh11_staging-formacion-1` | el contenedor que declara ese `APP_URL` en el compose del laboratorio (`d4c752b`) |
| `STAGING_PG_CONTAINER` / `STAGING_PG_USER` / `STAGING_PG_DATABASE` | `kh11_staging-formacion_db-1` / `kh11_test` / `kh11_formacion_test` | PG del laboratorio, en 15432 dentro del contenedor: por eso el compose declara `PGPORT: '15432'`, si no el `psql` del `docker exec` busca 5432 y da rojo falso |
| `STAGING_STRAPI_URL` | `http://127.0.0.1:4348` | reenvío loopback `4348 → 15552` añadido en `cc14aa3` para que la puerta pueda sondear el Strapi del laboratorio |
| `STAGING_ADMIN_USER` / `STAGING_ADMIN_COOKIE` | `kh11-operador` / `kh11_staging_op_session` | operador sintético y cookie del compose del laboratorio (`ADMIN_COOKIE_NAME`) |
| `KH13_STAGING_TOKEN_NAME` / `KH13_VERIFY_TIMEOUT_MS` | `kh13-staging-scoped` / `20000` | el token `custom` sembrado por el arranque y el timeout del laboratorio |

En esa pila el flag sí está declarado de forma explícita (`scripts/kh11-staging/docker-compose.yml:155`), así que `KH13-FLAG-APAGADO` sale con `leido:true`; con el `docker-compose.staging.yml` de la pila de staging habría pasado lo contrario (§3.3): en esa corrida aún no llevaba la línea; hoy `docker-compose.staging.yml:117` la declara. La corrida quedó en verde con caso fuerte en `runA`/`runC` y roja al invertir el flag en `runB` (mutación), según `cond5-staging-report.md`.

El verificador afirma, sobre la base de staging, las cuatro puertas del ciclo: las 4 tablas KH-13, los 3 índices **por nombre y con su predicado parcial** leído en `pg_indexes.indexdef`, la concesión del token en `strapi_api_token_permissions` + enlaces (no en el log), y que con el flag apagado la ruta pública no expone una publicada+vigente mientras las rutas de operación sirven `Cache-Control: no-store`. Sale en rojo si algo falta (`VERIFY_KH13_FAILED`, exit 1). Las variables que espera están en la cabecera del propio fichero.

Qué afirma **desde esta ronda** (`48ab8d7`), porque antes lo dejaba en verde:

- **Status, no solo cabeceras**, en cada sonda autenticada de operación: listado `200` y clave inexistente (`AY-NO-EXISTE`, que no es una clave válida del esquema, así que no puede existir) `404`, con sobre coherente. Un BFF con `STRAPI_URL`/`STRAPI_TOKEN` rotos responde 500 con `no-store`: eso ahora es rojo.
- **Dos vigentes dentro del subconjunto sin artículo son rojo.** `uq_revisiones_articulo_unica_vigente` es parcial sobre `articulo_document_id IS NOT NULL`, luego el mero hecho de haber filas NULL es un estado legal del esquema: esas filas salen como `WARN [KH13-HUERFANAS]` (no verde) y lo que corta la puerta es que haya `>1` fila `es_vigente = true` en ese subconjunto, que es justo lo que PG no impide.
- **El valor efectivo del flag antes de afirmar `KH13-FLAG-APAGADO`.** Se lee con `printenv` en el contenedor de la app y se aplica la misma regla fail-closed del código (`=== 'true'`). Desde esta ronda el contenedor **no se adivina**: `STAGING_APP_CONTAINER` no tiene default (hasta `840e2e7` heredaba `formacion_web`, que es un contenedor de **producción**) y la puerta compara el `APP_URL` del volcado con el origin que está sondando (`KH13-DESTINO-CONTENEDOR`, primera comprobación de `run()`, antes de cualquier `docker exec`). Si el nombre falta, si el contenedor no lee, si no declara `APP_URL` o si declara otro destino, la puerta es roja; y `leido:true` significa ahora "la clave aparece en el volcado del contenedor atado", no "el comando salió bien". Con ese cambio, el verde falso del reviewer (flag leído en un contenedor distinto del sondeado) deja de ser alcanzable. Si el flag está encendido, o si no se puede leer el contenedor y además no hay datos publicada+vigente (el "caso débil"), la puerta también es roja: un 404 sin control de datos no prueba nada del flag.
- **Timeout en cada llamada** (`KH13_VERIFY_TIMEOUT_MS`, default 15000 ms) en los `fetch` y en los `docker exec`: un target colgado **falla** la puerta, no la cuelga.

La consulta manual equivalente, para un repaso puntual o para el acta:

```sql
SELECT indexname, indexdef FROM pg_indexes
WHERE indexname IN ('ux_articulos_editoriales_clave',
                    'uq_revisiones_articulo_numero',
                    'uq_revisiones_articulo_unica_vigente');
```

**Esperado: 3 filas, y cada `indexdef` con su `WHERE`** (laboratorio §2 las capturó literalmente: `… USING btree (articulo_document_id, numero) WHERE (articulo_document_id IS NOT NULL)` y `… USING btree (articulo_document_id) WHERE ((es_vigente = true) AND (articulo_document_id IS NOT NULL))`). Cada DDL va envuelto en `try/catch` y un fallo solo emite `strapi.log.warn('[kh-02 bootstrap] DDL omitido o pendiente: …')` (`strapi/src/index.ts:88-94`), así que la ausencia de avisos no prueba nada: hay que consultar `pg_indexes`.

**Y la comprobación post-arranque no es opcional.** La validación empírica de este ciclo (`rh-lab-report.md`) se hizo contra una base **virgen** creada por el propio schema sync: allí el `try/catch` no tuvo nada que tragarse (0 avisos en tres arranques). Contra una base **poblada** con filas duplicadas, `CREATE UNIQUE INDEX` falla y el fallo se convierte en un `warn`: el contenedor queda "sano" sin índice. **Esto ya no es razonado: está medido** (`paso3-lab-report.md` §3.2) y el texto literal del log es el que sigue abajo. Por eso antes de desplegar hay que comprobar que no hay datos que impidan crearlo:

```sql
SELECT clave, count(*) FROM articulos_editoriales GROUP BY clave HAVING count(*) > 1;
SELECT articulo_document_id, numero, count(*) FROM revisiones_articulo
 WHERE articulo_document_id IS NOT NULL GROUP BY 1,2 HAVING count(*) > 1;
SELECT articulo_document_id, count(*) FROM revisiones_articulo
 WHERE es_vigente = true GROUP BY 1 HAVING count(*) > 1;
SELECT count(*) FROM revisiones_articulo WHERE articulo_document_id IS NULL;
SELECT count(*) FROM revisiones_articulo WHERE es_vigente = true AND articulo_document_id IS NULL;
-- sexta, añadida tras medir el laboratorio (paso3-lab-report.md §4.2): filas sin numero
SELECT count(*) FROM revisiones_articulo WHERE numero IS NULL;
```

Los tres primeros deben dar `0` filas, el cuarto `0`, el quinto `0` o `1` (nunca `>1`: es el único número que PG no protege en ese subconjunto y el que la puerta afirma como aserción) y la sexta `0`. Los índices son parciales sobre `… IS NOT NULL` porque replican exactamente lo que `assertNumeroUnico`/`assertUnicaVigente` comparan (`strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts:53-86`), y la columna es el atributo string denormalizado `articulo_document_id`, no una columna de la relación. Si falta un índice, corregir los duplicados y relanzar el contenedor (el DDL es idempotente).

**Limitación real del índice de vigencia** (medida en laboratorio, §3): las filas con `articulo_document_id IS NULL` quedan **fuera** del índice parcial, y PostgreSQL admite allí dos (o n) filas `es_vigente = true` a la vez —el experimento lo mostró explícitamente: dos revisiones sin artículo, ambas vigentes, insertadas con éxito—. En el flujo normal eso no ocurre porque `assertUnicaVigente` falla cerrado cuando el artículo no se puede resolver (`lifecycles.ts:53-64`), pero la unicidad de vigente en esas filas la sostiene **solo el lifecycle, no la base de datos**. La cuarta consulta de la lista es la auditoría de huérfanas (el verificador la reporta como `WARN [KH13-HUERFANAS]`, no como verde: tener filas NULL es un estado que el esquema permite) y la quinta es la que la puerta **afirma**: dos filas `es_vigente = true` sin artículo es rojo, porque ahí no hay índice que las detenga. Si el recuento de huérfanas no es `0`, hay que resolverlas (rellenar `articulo_document_id` o archivar la duplicidad) antes de fiarse de la guarda.

**Por qué la sexta consulta.** Una fila con `numero IS NULL` en `revisiones_articulo` desvía el `max(numero)+1` de la ruta de creación hacia un número ya usado: `ORDER BY … DESC` pone `NULL` primero por defecto en PostgreSQL, la ruta toma esa primera fila (`src/pages/api/operacion/editorial/articulos/[clave]/revisiones.ts:63-68`) y `(Number(null)||0)+1` da `1`. Medido de punta a punta: con un señuelo nulo insertado por SQL, la simulación de la lectura que hace la ruta devolvió la fila nula (`/tmp/paso3-fase4.out:23-24`) y el `POST` por la ruta real cerró con **500** cuyo cuerpo citaba `Ya existe la revisión 1 para el artículo … (unique (articulo, numero)).` —es decir, la escritura no entró, pero el bloqueo lo produjo el `guard` del lifecycle y el operador no vio un 409 (§4.2, `/tmp/paso3-fase4.out:28-31`). **Ninguna de las cinco consultas anteriores la detecta**: la segunda filtra `articulo_document_id IS NOT NULL` y agrupa por `(articulo, numero)`, y una fila nula no sale como duplicado en ese recuento. Por API no es alcanzable, porque el atributo es `required` (`strapi/src/api/revision-articulo/content-types/revision-articulo/schema.json:19`); el vector real son escrituras directas en BD o importaciones. Que una importación de producción deje `numero` nulo **no se observó** en esta corrida: lo medido es el efecto de esa fila sobre la derivación.

Y para cerrar un supuesto que este runbook insinuaba: un mismo `numero` en **artículos distintos** no es un hueco ni algo que haya que auditar. El índice es `(articulo_document_id, numero)` y la derivación del máximo filtra por `articulo_document_id`, así que la serie es por artículo y no hay nada que detectar ahí.

**Regla de verificación post-arranque: `pg_indexes` se afirma en el pipeline, no se infiere del arranque.** Con datos que violan la unicidad, el arranque emite exactamente dos líneas y nada más — `warn: [kh-02 bootstrap] DDL omitido o pendiente: CREATE UNIQUE INDEX IF NOT EXISTS uq_revisiones_articulo_numero ON revisiones_articulo (articulo_document_id, numero) WHERE articulo_document_id IS NOT NULL - could not create unique index "uq_revisiones_articulo_numero"` y la homóloga de `uq_revisiones_articulo_unica_vigente`—, en `pg_indexes` queda **1 de 3** índices y `/api/health` responde `{"ok":true,…,"strapi":true,"redis":true}` con el contenedor `running` (§3.2; texto literal en `/tmp/paso3-fase3b.out:48-54`, el único índice superviviente en `:16-17`). *Precisión obligatoria:* que el orquestador "siga dando verde" es propiedad del **contenedor de pruebas**, que carece de healthcheck (`/tmp/paso3-fase3.out:54`, `map has no entry for key "Health"`, porque el compose del laboratorio solo declara healthcheck para las dos bases). `docker-compose.staging.yml` **sí** declara healthchecks en `:14`, `:26`, `:43` y `:86` —el de Strapi es `wget --spider http://127.0.0.1:1337/_health`—, aunque `formacion_staging_app` (`:101`) no declara ninguno, así que **no es extrapolable** y queda por medir si ese `/_health` se comporta igual con los índices ausentes. Lo que sí se sostiene de lo medido: ninguna de las señales observadas afirma `pg_indexes`, luego hay que afirmarlo aparte del estado del contenedor. La puerta ya lo hace: `scripts/verify-kh13-staging.mjs:347` cuenta filas en `pg_indexes` y es **fail-fast** —un solo `catch` al final del `run()` (`:532-535`) y ninguna por comprobación, así que un rojo reporta **una** causa (`/tmp/paso3-fase5b.err.gate`)—.

**Reparación confirmada sobre base poblada.** Dos `UPDATE` (archivar la vigente sobrante y renumerar la que repite) + relanzar restituyen los 3 índices con su `WHERE`, sin `ALTER` en tablas ajenas (§4.1, `/tmp/paso3-fase4.out:1-3,13-16`). Que el arranque no emitiera ningún warn **descansa en un `grep` del log** (`:12`, la ventana sin líneas) y por eso no es la prueba: lo que prueba es el `pg_indexes` posterior, que muestra las 3 filas con sus predicados.

### 3.2 `dist/src/components` no quedó vacío

```bash
docker exec formacion_strapi sh -c 'ls /app/dist/src/components && find /app/dist/src/components -type f -name "*.json" | wc -l'
```

**Esperado: `leccion` y `7`.** La imagen ya no puede construirse con ese directorio incompleto: `strapi/Dockerfile:18-28` compara las **listas relativas ordenadas** de `src/components` y `dist/src/components` (no los conteos) y falla el build si difieren en algo, incluido un fichero renombrado. Un contenedor construido **antes** de `0c6e120` no tiene esa guarda, así que la comprobación se hace igualmente en el despliegue. Si el contenido difiere, no arrancar el sync con ese código: las tablas `components_leccion_*` desaparecerían del esquema (E-13E-17 documentó que sin el `cp` de la línea 16 el arranque no falla pero no crea ni una de las 7 tablas).

> Por qué la comparación es por identificadores y no por conteo: el laboratorio (§6.2) ejecutó la
> guarda original con `video-externo.json` renombrado a `ZIDEO-renombrado.json` y devolvió
> `GUARD_EXIT=0` con `src=7 dist=7`. El renglón no es decorativo: el UID del componente se construye
> con el **nombre de fichero** (`@strapi/core/dist/loaders/components.js:26`), de modo que un rename
> conserva las 7 tablas (las nombra `collectionName`) pero cambia el UID que referencia el
> dynamiczone de `leccion` en `lecciones_cmps.component_type`. La guarda actual lo detecta.

### 3.3 Estado del flag

`KH13_EDITORIAL_PUBLIC_ENABLED` debe seguir en `false` (default declarado en `.env.example:24`). El código solo lo considera activo si vale exactamente `'true'` (`src/pages/api/public/articulos/[familia]/[slug].ts:19`, `src/pages/api/operacion/editorial/revisiones/[id]/transicion.ts:29`), de modo que ausente = apagado. Verificar el valor efectivo **en el contenedor que sirve `STAGING_APP_URL`** —el que nombre `STAGING_APP_CONTAINER`, sin default: en esta pila de staging es `formacion_staging_app`, y `formacion_web` es producción— y la consecuencia lectora: `GET /api/public/articulos/<familia>/<slug>` → **404** con `Cache-Control: no-store`, y el lector **no** debe consultar Strapi.

Comando de la comprobación manual (el mismo que hace la puerta, sobre el contenedor atado):

```bash
docker exec formacion_staging_app printenv | grep -E '^(APP_URL|HOST|PORT|KH13_EDITORIAL_PUBLIC_ENABLED)='
```

Dos cosas de esa salida importan, en este orden: que `APP_URL` coincida con el origin que se está sondando (`http://127.0.0.1:4338` en staging: `docker-compose.staging.yml:115` declara ese `APP_URL` en el servicio y `:108` publica `127.0.0.1:4338:80`) y que la clave del flag **aparezca**. Lo segundo **sí** está declarado, en las dos pilas: `docker-compose.staging.yml:117` añade `KH13_EDITORIAL_PUBLIC_ENABLED: "false"` al `environment:` de `formacion_staging_app` y `scripts/kh11-staging/docker-compose.yml:155` hace lo propio en el laboratorio, así que el `printenv` del contenedor menciona la clave y la puerta registra `leido:true` — que significa exactamente "el volcado del contenedor atado declaró la clave" (`scripts/kh13-verify-gate-core.mjs:298-303`) y no "el `docker exec` salió bien". El rojo que este párrafo describía era del compose, no del código: con publicada+vigente en PG lo sostenía el control fuerte, pero **sin** publicada+vigente (despliegue limpio, base recién poblada) el 404 no distingue flag apagado de árbol mal configurado y la clave ausente (`leido:false`) impedía a la puerta afirmar el estado desde el entorno. El remedio nunca fue reescribir la sonda sino hacer explícito el estado, y así está hecho. En esta pila el proceso del front hereda directamente el `environment:` del contenedor (`Dockerfile:57` ejecuta `node ./dist/server/entry.mjs`), así que el volcado y el valor con el que corre el BFF son el mismo entorno. La comprobación de esta línea es **estática** — `docker compose -f docker-compose.staging.yml config` la renderiza una sola vez, bajo `formacion_staging_app`; la puerta no se ha vuelto a correr contra esta pila. Dos advertencias siguen vigentes: (a) fuera de este repo, en cualquier despliegue de producción, hay que declarar la variable igualmente — para el código la ausencia sigue siendo apagado (`=== 'true'` estricto, `src/pages/api/public/articulos/[familia]/[slug].ts:19`) pero para la puerta es `leido:false`, que con base sin publicada+vigente es el caso débil en rojo —; (b) encender el flag sigue siendo una decisión de Dirección aparte de este runbook: declarar `"false"` explícito no abre GN-2/GN-3/GN-4 ni autoriza despliegue.

### 3.4 Humo no destructivo de la ruta propia

Con el token del BFF, `POST /api/revisiones-articulo/promover-vigente` con cuerpo JSON `{articuloDocumentId, revisionDocumentId}` sobre datos de laboratorio: **200** con la promoción aplicada (la vigente anterior queda `archivada`/`f`), **409** si la revisión no está publicada, **404** si el documentId no existe, **403** si la concesión de la sección 2 no se aplicó. Sin token: **403**. Un JWT de admin no aplica en `/api/*` (**401**).

### 3.5 Carrera de creación de revisión: qué ve el operador

Con el índice `uq_revisiones_articulo_numero` activo, dos `POST /api/operacion/editorial/articulos/<clave>/revisiones` concurrentes dejan de poder producir dos filas con el mismo `(articulo, numero)`: la derivación es `max(numero)+1` (en `src/pages/api/operacion/editorial/articulos/[clave]/revisiones.ts`: el `strapiFetch` de `revisiones-articulo` ordenado por `numero:desc` y la suma que lo sigue) y la perdedora choca contra PG.

- **Con esta ronda de fix**, la ruta reconoce la firma del duplicado en el `catch` y responde **409 con `code: 'conflicto_concurrencia'`** (el mismo código que produce `checkConcurrency`, `src/lib/kh13-editorial-core.mjs:73-79`), además de escribir la causa con `console.error` en el log del proceso Astro. Medido contra Strapi real, **esa rama no se ejecuta**: por el handler real compilado del BFF se lanzaron **3 carreras** (E4 y E6×2) más una petición con solapamiento forzado (E5) y **0 produjeron 409** — la perdedora salió como 500 por el `catch` de la ruta (`f1-lab-report.md` §3, §4). El **5** que se cita en §5 del laboratorio es el recuento de **perdedoras de nivel PG en todo el run** (2 de ellas obtenidas por el camino corto, sin pasar por este handler), no 5 carreras medidas por el BFF; el 409 queda acreditado solo inyectando la firma a un Strapi simulado en la suite HTTP de rutas, no en el viaje real. Antes llegaba al cliente un **500 sin firma**: el laboratorio lo confirmó y atribuyó la causa por el log de PostgreSQL (`rh-lab-report.md` §5) porque el cuerpo del 500 no traía el texto. Lo que **no** es cierto es que antes no hubiera ningún registro: el middleware `strapi::errors` **sí** loguea el error (`@strapi/core/dist/middlewares/errors.js:35`, `strapi.log.error(error)`) para todo error que no esté en la lista `isDatabaseInputError` (`:29-34`, que solo cubre `Invalid{Time,DateTime,Date,Relation,Boolean}Error`; un `23505` no está ahí), y la medición decide la rama por observación y no por lectura: la corrida dejó **5 líneas `error:`** en `docker logs` del contenedor de Strapi, una por perdedora de nivel PG, con el `insert into "revisiones_articulo" … duplicate key value violates unique constraint "uq_revisiones_articulo_numero"` y el stack de `pg-protocol` (`f1-lab-report.md` §5) — es decir `errors.js:35-36`, no `:29`. Ese es el destino acreditado de la causa, y de ahí que el siguiente punto insista en `grep` del log de Strapi como único sitio donde aparece de forma fiable.
- **Re-medido en la corrida del paso 3, sobre base poblada y con los 3 índices puestos** (`paso3-lab-report.md` §4.3): 5 `POST` simultáneos por la ruta real del BFF dieron **201/201/500/500/500** y **0** ejecuciones de la rama de traducción —**0** apariciones de `[kh13][revisiones]` en las dos lecturas hechas, `docker logs` del contenedor y volcado del log del front (`/tmp/paso3-fase4b.out:7-11,38,40-41`); en esa ventana el máximo leído era `999` y las dos filas que entraron quedaron en `1000`/`1001`, con **0 duplicados** en `(articulo, numero)` (`:3,12-13,26-27`). Contando además la colisión determinista y sus 3 variantes concurrentes de la misma corrida (`/tmp/paso3-fase4.out:28,41-43`), son **9 peticiones por la ruta en esta corrida, 0 con 409**. La colisión real contra el índice fue **una**, registrada en **dos** líneas del log —la línea `error:` con marca de tiempo y su repetición sin marca antes del frame de pila (`/tmp/paso3-fase4b.out:31-33`)—; el conteo `duplicate key = 2` de `:38` es un `rg -c` de **líneas**, no de eventos, y solo hay un `POST … 500` de acceso (`:34`). Formulación correcta, sin exagerar: la rama existe (`revisiones.ts:85-95`, disparada únicamente por `FIRMA_DUPLICADO` en `:43`, que casa solo texto crudo de PostgreSQL) y **no se ejecutó en 9 peticiones de un único perfil temporal sobre un solo artículo**; **no está probado que sea inalcanzable**, y probarlo exigiría una trayectoria que entregue al `catch` del BFF el mensaje crudo del driver. Queda como trabajo futuro con decisión de Dirección, no como arreglo de este tramo (RH-13-14). Lo invariable respecto de la corrida anterior: el 500 sigue llegando **redactado** y la causa sigue viviendo en el **log de Strapi**, no en la respuesta.
- **Límite medido, para no vender más de lo que hay**: el middleware `strapi::errors` **redacta** el 500 — `@strapi/core/dist/services/errors.js:66-75` pasa por `http-errors` con `expose = status < 500` (`http-errors/index.js:94`), y el cuerpo que ve el BFF es `{"data":null,"error":{"status":500,"name":"InternalServerError","message":"Internal Server Error"}}` — literal de la respuesta **de Strapi a su llamador** (§3 E2/E3, §4). Lo que el **cliente del BFF** ve no es ese JSON: es el sobre `opJson` del `catch` de la ruta, `{"ok":false,"error":"Strapi POST /revisiones-articulo HTTP 500: …"}`, que reenvía el `err.message` que arma `strapiCreate` (y en la variante E4, el mensaje español del lifecycle). **No es una condición de `NODE_ENV`**: `expose` depende del status y no del entorno, y una sonda ejecutada dentro de la imagen candidata devuelve el mismo cuerpo redactado con `NODE_ENV=development` que con `production` (`f1-lab-report.md` §8). Reproducido además en host con el middleware instalado (ver `rh-fix-report.md`): el texto de PostgreSQL **viaja en el log de Strapi, no en la respuesta**. Por tanto la carrera perdida sale como **500 en cualquier entorno** — en las 5 perdedoras de nivel PG del run, 0 con 409: 3 alcanzadas a través del handler del BFF (E5, E6×2) y 2 por el camino corto sin pasar por él (`f1-lab-report.md` §3, §5, §6) — y el mapeo a 409 es una traducción best-effort de una firma que hoy no llega, conservada como defensa en profundidad por si algún día el controlador/lifecycle señala el `23505` con un 4xx que la lleve; no se añade traducción de errores dentro de Strapi y no hay reintento tras el 500. Lo que sí queda cerrado es la integridad: el índice `uq_revisiones_articulo_numero` rechazó la escritura perdedora — 1 fila por `(articulo, numero)` y 0 duplicados en toda la base, con el `ERROR: duplicate key value violates unique constraint … DETAIL: Key (articulo_document_id, numero)=(…, 1) already exists` en el log de PostgreSQL (`f1-lab-report.md` §6) — y el fallo sigue siendo visible en el log de Strapi.
- Cómo distinguirlo en un incidente: el sitio fiable es el **log del contenedor de Strapi** — `docker logs <contenedor de Strapi>` en la ventana del `POST`, grepeable por `duplicate key value violates unique constraint "uq_revisiones_articulo_numero"`—, donde queda **una línea `error:` por cada perdedora de nivel PG** con el `insert into "revisiones_articulo" …` y el stack de `pg-protocol` (`f1-lab-report.md` §5; destino acreditado por medición, no por lectura). El `grep` del log de **Astro** por `[kh13][revisiones] carrera perdida` **no es un indicador en el camino medido**: esa línea vive dentro de la rama que exige la firma y la firma nunca viajó, así que no apareció en el stderr de ninguna corrida del handler real (§3 E4-E6, §9). Hay que leerlo como comprobación **condicional**: solo sirve si algún día el `23505` se señala con un 4xx que lleve el texto. Por tanto, el patrón esperado de una carrera perdida es 500 en el cliente + cero líneas en Astro + la línea `error:` en Strapi; que Astro no diga nada no es un fallo del registro ni prueba de que no hubo carrera, y quien impidió la segunda fila es el índice UNIQUE (§6), no ninguno de los dos logs.
- Cerrar del todo este camino requiere señalar el `23505` en el side de Strapi (el controlador/lifecycle de `revision-articulo`), no en el BFF: queda como trabajo aparte, deliberadamente fuera de esta ronda (rieles: no tocar el flujo de transición ni `promover-vigente`).
- **No hay reintentos automáticos** en ninguna ruta: un 409 se reenvía desde el cliente con el estado recargado.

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

- **Cond.5:** cuando este documento se escribió, la procedencia imagen↔commit **no** estaba acreditada y por eso se exigía el rebuild-atribuible como prerrequisito. Eso cambió en `119a9e1`: la condición quedó **acreditada con límite**, y así lo registra la fila E-13E-18 de [GATE-KH-13-EVIDENCIAS.md](GATE-KH-13-EVIDENCIAS.md). El límite sigue en pie y no es decorativo: **(i)** la corrida ejecutó el **snapshot** del árbol usando las imágenes como toolchain —hay trazabilidad *commit→snapshot*, no una imagen inmutable con el código dentro—, de modo que una imagen "sana" sin reconstruir desde el commit sigue sin ser candidata de despliegue. Que Cond.5 esté acreditada **no** autoriza el despliegue ni abre GN-2/GN-3/GN-4: acredita procedencia, nada más.
- **RH-13-12 (nuevo) — la relación `revision_vigente` no la mantiene nadie.** `promoverVigenteArticulo` escribe la columna denormalizada `es_vigente` dentro de una transacción con `SELECT … FOR UPDATE` (`strapi/src/api/revision-articulo/controllers/revision-articulo.ts:26-42`; las dos sentencias de actualización en `:36-42`) y **no toca** `articulos_editoriales_revision_vigente_lnk`. Medido: la tabla de enlace quedó en **0 filas** con una revisión vigente activa (`paso3-lab-report.md` §3.4, `/tmp/paso3-fase3b.out:31,34-35`). Hoy **no hay lector de esa relación en este repositorio**: `grep -rn "revision_vigente" src strapi/src` devuelve **una sola** coincidencia, la declaración `oneToOne` de `strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json:36` (sin `mappedBy`/`inversedBy`) —se declara y no se lee—, así que la divergencia no produce lecturas equivocadas en este código. La exposición es futura o lateral: un lector añadido que pueble la relación, o cualquier escritura hecha desde el editor de relaciones de Studio (**no probado**: no se abrió Studio). No se arregla en este tramo, y la razón es de este propio runbook: **tocar la relación cambia el `hash` del esquema y por tanto el comportamiento del despliegue** (§1), así que queda como decisión de Dirección. El estado de producción no se midió: lo observado es la base del laboratorio.
- **GN-2/GN-3/GN-4:** este documento **no** las cierra ni las acorta. Endurecer el esquema, conceder el action y documentar la ventana de sync son trabajo técnico de despliegue; la publicación efectiva del lector, el contenido y el dictamen de los 64 controles siguen en sus propios gates y requieren autorización expresa de Dirección. Los 4 flujos de navegador siguen diferidos por el defecto ambiental del `ProcessSingleton`.
- El índice UNIQUE existe desde el momento en que se crea: no desduplica el pasado ni sustituye a los lifecycles, que siguen siendo la primera línea (ventana de carrera cerrada solo en PG, no en la validación).

## 6. Pie de laboratorio

Quien repita el experimento sobre la misma base tmpfs necesita saber una cosa: el seed de `scripts/kh11-staging/formacion.cjs` **no es idempotente** (`seedSyntheticExample`, `:50`). Un segundo arranque sin limpiar aborta con `ERROR de staging: This attribute must be unique` al re-crear `activo-conocimiento.asset_key` y `oferta-comercial.codigo`, los dos con `"unique": true` (`/tmp/paso3-fase2.out:46`), a menos que se retiren antes las filas KH-11 que siembra. Es un defecto del **runner de pruebas**, no de la app; pero contamina cualquier prueba de "relanza y comprueba" si no se neutraliza.
