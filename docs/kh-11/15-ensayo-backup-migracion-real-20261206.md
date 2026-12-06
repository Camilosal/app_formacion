# Acta de Backup Protegido y Ensayo de Migración Aditiva sobre Copia Real (KH-11)

**Fecha (UTC):** `2026-12-06`  
**Commits evaluados:**
- `app_formacion`: `b2222108a32c70e0785a6632b38118122e6db501` (`b222210`, paridad verificada 0 diff entre `strapi/src` y artefacto compilado bajo prueba)
- `app_reservas`: `e376a07d55853572879eca042421606b5a2d6d37` (`e376a07`, paridad verificada 0 diff entre `strapi/src` y artefacto compilado bajo prueba)

**Aislamiento:** ensayo ejecutado íntegramente en contenedor PostgreSQL efímero `kh11_mig_pg` (`pgvector/pgvector:pg16`, `--network none`, `--tmpfs /var/lib/postgresql/data:rw,size=2g`) y contenedores Strapi desechables con `--network container:kh11_mig_pg` (solo interfaz loopback, sin acceso externo ni mutación de producción).

---

## 1. Respaldo protegido de solo lectura

**Directorio protegido:** `/home/ubuntu/negocio/backups/kh11-mig-20261206T020037Z` (permisos `0700`; archivos `0600`, fuera de Git).  
**Origen:** contenedor `sostenibilidad_db` (`pg_dump -U admin -Fc --no-owner --no-privileges`, solo lectura; sin reinicios ni escrituras sobre producción).

| Base | Archivo | Inicio UTC | Fin UTC | Tamaño (bytes) | SHA-256 | Líneas TOC (`pg_restore --list`) |
|---|---|---|---|---:|---|---:|
| `formacion` | `formacion.dump` | `2026-12-06T02:00:37Z` | `2026-12-06T02:00:38Z` | `846602` | `f0e7bc5618bb37932f95ddfe4257305046eb8381a68ce79806ec59125531618d` | `1540` |
| `reservas` | `reservas.dump` | `2026-12-06T02:00:38Z` | `2026-12-06T02:00:39Z` | `914700` | `f08ec3ab7a30bc0e96db57134385e1f80fcda38bf163c555431859a9b58f0afe` | `807` |

Manifiesto asociado: `/home/ubuntu/negocio/backups/kh11-mig-20261206T020037Z/MANIFIESTO.json` (`0600`).

---

## 2. Ejecución de migración aditiva e idempotencia (Strapi v5)

| Servicio | Base aislada | Versión Strapi | Corrida 1 (migración aditiva) | Corrida 2 (idempotencia) | Delta entre Corrida 1 y Corrida 2 |
|---|---|---|---:|---:|---:|
| `app_formacion` (`strapi`) | `formacion_mig` | `5.63.0` (`negocio-formacion_strapi:latest`) | `11890 ms` (exit `0`) | `10376 ms` (exit `0`) | `0` líneas de conteo |
| `app_reservas` (`strapi`) | `reservas_mig` | `5.51.0` (`node:22-alpine`) | `9623 ms` (exit `0`) | `9234 ms` (exit `0`) | `0` líneas de conteo |

### Esquema KH-11 / Jitsi verificado tras la migración
- **`formacion_mig`:**
  - Tablas creadas (`14` tablas nuevas en total: `4` colecciones principales + `10` tablas `*_lnk`):
    - `derechos_acompanamiento` (+ enlaces `concesion_acceso_lnk`, `recurso_lnk`)
    - `expedientes_acompanamiento` (+ enlaces `derecho_lnk`, `hito_proyecto_lnk`, `proyecto_usuario_lnk`, `recurso_lnk`)
    - `habilitaciones_especialistas` (+ enlaces `marca_lnk`, `perfil_productor_lnk`, `recurso_lnk`)
    - `movimientos_derechos` (+ enlace `derecho_lnk`)
  - Columnas aditivas verificadas:
    - `recursos_conocimiento.acompanamiento_json` (`jsonb`)
    - `perfiles_productores.prestador_operativo_id` (`character varying`)
  - Chequeo de colisión previo a publicación: `0` slugs duplicados publicados en `recursos_conocimiento`.
- **`reservas_mig`:**
  - Tabla `reservas_acompanamiento` ya presente en la copia origen (`0` filas); verificadas sus columnas KH-11/Jitsi: `codigo`, `derecho_id`, `estado`, `meeting_provider`, `meeting_url`, `modalidad`, `operacion_id`, `prestador_operativo_id`, `valor_economico_atribuido_minor`, `version_monotonica`.

---

## 3. Comparación de tablas y conteos (Pre-migración vs. Post-migración vs. Rollback)

Restauración de rollback ejecutada sobre bases limpias `formacion_rollback` y `reservas_rollback` con `pg_restore --exit-on-error --no-owner --no-privileges` (ambas exit `0`, diferencia de conteos frente al estado pre-migración: `0` líneas en ambas bases; las `4` tablas KH-11 de Formación no existen tras el rollback).

### Base `formacion` (`127` pre -> `141` post -> `127` rollback)

| Tabla | Pre-migración | Post-migración | Rollback | Observación |
|---|---:|---:|---:|---|
| `recursos_conocimiento` | `86` | `86` | `86` | Intacta |
| `ofertas_comerciales` | `43` | `43` | `43` | Intacta |
| `versiones_recurso` | `43` | `43` | `43` | Intacta |
| `programas` | `78` | `78` | `78` | Intacta |
| `marcas_origen` | `18` | `18` | `18` | Intacta |
| `activos_conocimiento` | `2` | `2` | `2` | Intacta |
| `concesiones_acceso` | `2` | `2` | `2` | Intacta |
| `estudiantes` | `2` | `2` | `2` | Intacta |
| `matriculas` | `2` | `2` | `2` | Intacta |
| `perfiles_productores` | `0` | `0` | `0` | Intacta |
| `habilitaciones_especialistas` | `N/A` | `0` | `N/A` | Nueva KH-11 |
| `derechos_acompanamiento` | `N/A` | `0` | `N/A` | Nueva KH-11 |
| `movimientos_derechos` | `N/A` | `0` | `N/A` | Nueva KH-11 |
| `expedientes_acompanamiento` | `N/A` | `0` | `N/A` | Nueva KH-11 |

> **Nota de metadatos internos Strapi en `formacion_mig`:** las únicas `3` tablas preexistentes con delta positivo fueron tablas internas de RBAC/UI de Strapi por el registro de los `4` Content Types nuevos (`admin_permissions: 324 -> 344`, `admin_permissions_role_lnk: 324 -> 344`, `strapi_core_store_settings: 65 -> 69`). Ninguna tabla de dominio comercial ni de aprendizaje perdió o alteró filas (`removed = 0`).

### Base `reservas` (`66` pre -> `66` post -> `66` rollback)

| Tabla | Pre-migración | Post-migración | Rollback | Observación |
|---|---:|---:|---:|---|
| `disponibilidades` | `11862` | `11862` | `11862` | Intacta |
| `recursos_reservables` | `223` | `223` | `223` | Intacta |
| `reservas` | `5` | `5` | `5` | Intacta |
| `pagos` | `4` | `4` | `4` | Intacta |
| `clientes` | `4` | `4` | `4` | Intacta |
| `ordenes` | `3` | `3` | `3` | Intacta |
| `aliados` | `2` | `2` | `2` | Intacta |
| `pago_eventos` | `1` | `1` | `1` | Intacta |
| `liquidaciones_aliados` | `0` | `0` | `0` | Intacta |
| `reservas_acompanamiento` | `0` | `0` | `0` | Presente e intacta |

> En `reservas_mig` el delta completo pre -> post fue `added = 0`, `removed = 0`, `changed = 0`.

---

## 4. Limpieza, estado de producción y límites explícitos

- **Limpieza verificada:** contenedor temporal `kh11_mig_pg` y carpeta temporal `/tmp/kh11-mig-run` eliminados por completo. Contenedores de producción (`sostenibilidad_db`, `formacion_strapi`, `formacion_web`, `reservas_strapi`, `reservas_web`) intactos y sin reinicios.
- **Límites explícitos de este ensayo:**
  1. Los dos `pg_dump` sobre `formacion` y `reservas` fueron secuenciales y sin congelación global de escrituras en producción; por tanto, **no representan un corte transaccional global cross-DB ni reemplazan el backup obligatorio inmediatamente previo a la ventana de despliegue en producción**.
  2. El ensayo validó esquema, índices, bootstrap, preservación de datos reales e idempotencia sin red externa (`--network none`); **no incluyó tráfico HTTP externo (Wompi Sandbox ni SMTP)**, lo cual corresponde al último pendiente de Go controlado (**corrida E2E controlada con llaves Wompi Sandbox reales**).
