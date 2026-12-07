# 17-acta — Aceptación del alcance inicial de KH-13.1 y firma del diseño mínimo (doc 09)

- **Fecha:** 2026-12-07 · **Base de git:** `c5926c9` (main == origin/main)
- **Quien acepta:** el titular de gate (DIR) designado en [15-acta §2/§8](15-acta-designacion-titulares-kh13.md), con acumulación declarada allí mismo.
- **Qué cierra:** condiciones de entrada `:9` (autorizar alcance) y `:11` (autonomía de dominios y diseño mínimo) de [GATE-ENTRADA-KH13.md](GATE-ENTRADA-KH13.md).
- **Qué NO cierra:** `:10` (responsables **y clasificación del alcance** — la clasificación sigue sin dictamen), y ningún gate GN-0…GN-5. Firmar alcance no es autorizar despliegue ([README §3](README.md)).
- **Contenido firmada por hash de blob**, porque el doc 09 no declara número de versión propio: `09-diseno-tecnico-minimo.md` = `1782ac2d80b2891c48525c89670af27e839b2bb2` (56 líneas), `11-diseno-kh13-1-nucleo-editorial.md` = `b5a8d297563a58ed5efc15ca3212e96063d80554` (256 líneas).

## 1. Alcance aceptado — lo que KH-13.1 entrega

Siete requisitos del spec [11 §1](11-diseno-kh13-1-nucleo-editorial.md), con la tarea del plan que los materializó:

| Requisito | Entrega aceptada | Tarea(s) |
|---|---|---|
| KH-13.1.01 | Taxonomía editorial, claves/URL estables, familias `ayuda/institucional/glosario/política/novedad`, diccionario AY/INS/GLO/CF | Task 2 |
| KH-13.1.02 | Persistencia mínima con **DA-02 = Opción A**: dos colecciones aditivas `articulo-editorial` + `revision-articulo` y extensión aditiva de `registro-editorial`; índices/unicidad; migración de staging; fixtures sintéticos | Tasks 7–9 |
| KH-13.1.03 | Proyección pública lectora, gated por `KH13_EDITORIAL_PUBLIC_ENABLED` con default de denegación | Task 12 |
| KH-13.1.04 | Componentes compartidos | Task 13 |
| KH-13.1.05 | Semillas y migración idempotente con dry-run, sin publicación automática | Task 14 |
| KH-13.7.01 | Permisos/ACL: `autor_productor` / `revisor` único / `superadmin`, denegación por defecto | Tasks 1, 3, 10, 11 |
| KH-13.7.03 | Workflow y auditoría: transiciones, hash de cadena, anti-autoaprobación, bloqueo optimista | Tasks 4, 5, 6, 9 |

Sin ID de requisito propio quedaron Task 15 (configuración y usuarios-rol) y Task 16 (regresión y criterio de aceptación). La correspondencia `.02` → Tasks 7–9 no está en ningún heading del plan: sale de su Self-Review.

## 2. Fuera del alcance aceptado

Lo que [11 §1:20-25](11-diseno-kh13-1-nucleo-editorial.md) excluye, se acepta como exclusión explícita y no como olvido: KH-13.7.02 (Studio completo), .7.04 (revisión periódica), .7.05 (importación avanzada); KH-13.2/13.3 (ayuda y búsqueda), 13.4 (confianza y políticas), **13.5 (contratación bilateral)**, 13.6/13.8/13.9/13.10/13.11/13.12; publicación informativa (**GN-3**), comercialización (**GN-4**), despliegue a producción; modificación o retiro de los enums `programa_ruta`/`kit_tecnico`; integraciones Chatwoot/Qdrant/n8n/Conecta.

## 3. Corrección respecto del GO de desarrollo (E-13E-12)

E-13E-12 enumeró el alcance de desarrollo incluyendo `revisor_juridico` en la máquina de estados. **Ese punto no se acepta**: E-13E-14 retiró `revisor_juridico` y `publicador` como identidades —hay un solo `revisor` y lo jurídico queda como *attest*—, y así está en el spec vigente ([11:84,:92,:120](11-diseno-kh13-1-nucleo-editorial.md)). Lo aceptado aquí es el diseño actual, no la lista histórica.

## 4. Dominios y autoridad de datos que se firman

Del doc 09 §1, en la redacción que el diseño 11 mantiene operativa:

- **Formación** es autoridad de recursos, rutas, versiones pedagógicas, proyectos y concesiones; KH-13 enlaza, no replica saldos ni expedientes.
- **Reservas** conserva la autoridad de transacción: reserva, orden, pago, prestación y liquidación. Guarda copia durable del snapshot recibido y no delega la decisión de cobro al CMS editorial.
- **Artículos, identidad y políticas públicas**: Formación queda como *candidato* para la publicación editorial; la autoridad del dominio raíz sigue sujeta a DA-02/DA-05.
- **Identidad**: se reutiliza `subjectKey` y el SSO verificado por aplicación; no se crea fusión de perfiles ni identidades paralelas (U-07). La ubicación definitiva de los registros (DA-03) sigue pendiente.
- Todo el despliegue de KH-13.1 vive en Formación. Reservas aparece solo en lectura verificada (`app_reservas/src/lib/wompi.ts:71-77,:93-95`).

## 5. Contrato

- **Contrato bilateral Formación↔Reservas (doc 09 §3): no hay nada que aprobar en este acto.** Pertenece a KH-13.5, excluido del alcance (§2), y DA-05 sigue «Contrato bilateral pendiente». Afirmar lo contrario sería una afirmación sin fuente.
- **Sí** se acepta el contrato técnico interno ya implementado y verificado: endpoints y envelope del Studio y del lector ([11 §6:150-162](11-diseno-kh13-1-nucleo-editorial.md)), la concesión de token con action `api::revision-articulo.revision-articulo.promoverVigenteArticulo` por bootstrap, y el flag `KH13_EDITORIAL_PUBLIC_ENABLED` con denegación por ausencia.

## 6. Riesgos abiertos y diferimientos que se aceptan con el alcance

| Elemento | Estado aceptado | Señalamiento |
|---|---|---|
| RH-13-11 `err?.message` en ramas 500 | abierto; convención transversal del repo, diferida sin limpiar a medias | gate destino **no documentado** |
| RH-13-12 relación `revision_vigente` sin mantenedor | abierto; hoy sin lector en el repo | ciclo del lector público |
| RH-13-13 puerta fail-fast (un rojo = una causa) | abierto; criterio de informe en Dirección | próxima edición de la puerta |
| RH-13-14 rama 409 de carrera perdida | abierto; no probada, no declarada inalcanzable | ciclo del lector público |
| R8 solopreneur | riesgo residual aceptado por Dirección | [15-acta](15-acta-designacion-titulares-kh13.md) |
| Cond.4 línea base | defecto aceptado diferido: 5 pruebas de navegador (`ProcessSingleton`) y 2 escenarios Strapi/PG bilaterales | **vuelve a bloquear en KH-13.7.02 y KH-13.8** |
| Cond.5 procedencia imagen↔commit | acreditada solo con el límite (i) | trabajo futuro |
| Cond.6/7/8 | decididas por Dirección 2026-12-07, opción A, con riesgos residuales escritos | Wompi `WOMPI_ONLINE_ENABLED` → GN-4; procedimiento bilateral RPO/RTO → GN-4; 64 controles MCN/DN → GN-3 y GN-4 |
| Runbook §6 seed del runner no idempotente | diferido (defecto del runner de pruebas) | gate destino **no documentado** |
| Sin suplente de Dirección | defecto estructural diferido | KH-13.9 |

Diferir no es conformidad: las filas sin gate destino nombrado quedan como hueco del propio registro.

## 7. Firma del diseño mínimo (doc 09)

Al firmar el §9, se aprueba el doc 09 —en el contenido del hash del encabezado— como **diseño técnico mínimo** de KH-13, con estas precisiones:

1. Su etiqueta de estado «propuesta no aprobada» (doc 09 `:3`) queda **superada para el alcance de KH-13.1** por este acto; el documento no se reescribe.
2. La aprobación es **mínima y por dominio**: autoriza los límites, el modelo lógico, la autonomía de dominios y el contrato técnico interno de §5. No autoriza esquemas de producción, migraciones sobre datos reales, publicación, cobro ni las integraciones de KH-13.5/13.9/13.11.
3. Sus aprobaciones pendientes (doc 09 §7) siguen abiertas donde corresponden: DA-03/04/05/06/07 y las DN de [README](README.md).
4. La firma se hace sobre el **diseño mínimo**, no sobre el diseño detallado (ese es GN-1).

## 8. Qué habilita y qué no esta acta

**Habilita:** decir «alcance aprobado» con fuente; pasar `:9` y `:11` del gate de entrada a aceptadas/firmadas; firmar GN-1 y GN-2 con un alcance estable; usar el [16-registro-firmas](16-registro-firmas-kh13.md) como instrumento para los actos restantes.

**No habilita:** desplegar (necesita pre-vuelo medido + autorización explícita y respaldo previo); abrir el lector público —eso es **GN-3 con autorización separada**—; cualquier cobro, que es **GN-4**; dictaminar los 64 controles ni las DN de competencia externa (JUR/DAT/FIN requieren profesional habilitado, [15-acta §5](15-acta-designacion-titulares-kh13.md)).

## 9. Firmas

| Acto | Rol firmante | Nombre | Firma | Fecha |
|---|---|---|---|---|
| Aceptación del alcance inicial de KH-13.1 (§1–§6) | Titular de gate (DIR) | Camilo Saldarriaga | firmado electrónicamente en este documento | 2026-12-07 |
| Firma del diseño mínimo, doc 09 en el blob `1782ac2…` (§7) | Titular de gate (DIR) | Camilo Saldarriaga | firmado electrónicamente en este documento | 2026-12-07 |
| Contrapartida técnica del diseño mínimo | Técnico | Técnico — sin dictamen independiente: la revisión efectiva es la del [15-acta §4](15-acta-designacion-titulares-kh13.md) | ________ | ________ |
| Clasificación del alcance (cierra GATE `:10`) | Abogado + Datos | competencia externa pendiente ([15-acta §5](15-acta-designacion-titulares-kh13.md)) | ________ | ________ |

Sin la primera y la segunda fila, esta acta es propuesta. Las dos primeras filas están firmadas; las dos últimas siguen vacías y por eso `:10` no se da por cerrada.
