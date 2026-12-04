# 03. Inventario y Matriz de Migración de Contenidos

> Documento histórico de auditoría. Sus propuestas técnicas pueden haber sido sustituidas por KH-00R, KH-00R.1 y los ADR vigentes. Consultar el índice documental antes de implementar.

**Fuente de datos:** Consulta directa de solo lectura sobre PostgreSQL (`sostenibilidad_db`) al 2026-11-27.

---

## 1. Resumen Cuantitativo del Estado Actual

### 1.1 Base de Datos `formacion` (`formacion_strapi`)
| Tabla / Entidad | Publicados | Borradores (`published_at IS NULL`) | Total filas | Observación |
|---|---:|---:|---:|---|
| `marcas_origen` | 9 | 9 | 18 | 9 marcas activas del ecosistema |
| `programas` | 43 | 43 | 86 | Catálogo completo publicado actual |
| `modulos` | 54 | 54 | 108 | 1 a 8 módulos por programa |
| `lecciones` | 63 | 63 | 126 | 25 marcados como `es_preview_gratis=true` |
| `ediciones_cohortes` | 3 | 3 | 6 | `CAFE-2026-12`, `MELI-2026-11`, `NAT-2026-12` |
| `estudiantes` | — | — | **0** | Sin usuarios registrados aún en producción |
| `matriculas` | — | — | **0** | Ventana limpia de migración sin matrículas activas |
| `progresos_lecciones` | — | — | **0** | — |
| `entregas_practicas` | — | — | **0** | — |
| `certificados` | — | — | **0** | — |
| `eventos_inbox` | — | — | 1 | 1 evento histórico de prueba (`free_vv461opt...`) |
| `files` (Strapi Media) | — | — | **0** | **Cero archivos subidos en Strapi Media** |
| `components_leccion_recurso_descargables` | — | — | **0** | **Cero bloques descargables creados aún** |

### 1.2 Bloques de Contenido en Lecciones Publicadas (`lecciones_cmps`)
| Tipo de componente Dynamic Zone | Cantidad en lecciones publicadas |
|---|---:|
| `leccion.referencia-externa` | 49 |
| `leccion.checklist` | 25 |
| `leccion.texto-enriquecido` | 17 |
| `leccion.campo-10-pasos` | 16 |
| `leccion.quiz` | 5 |
| `leccion.recurso-descargable` | **0** |
| `leccion.video-externo` | **0** |

### 1.3 Bases de Datos Upstream y Comercio
- **`reservas.recursos_reservables`:** `219` publicados totales, de los cuales **`22`** corresponden a programas de `formacion.iwage.co` (`19` productos inmediatos `frm-*` + `3` talleres `slot_horario`).
- **`espacios_plus.recursos`:** `14` publicados; los 14 tienen `1` archivo en `files_related_mph`, pero **todos son portadas `.jpg`** (`/uploads/recurso_*.jpg`), **sin PDFs/DXF/plantillas binarias adjuntas**.
- **`marca_personal.producto_digitales`:** `9` publicados; `8` tienen `1` archivo `.webp` de portada (`/uploads/PR-*.webp`) y `1` (`5-principios-tecnologia-consciente`) tiene `0` archivos. **Ninguno tiene el archivo descargable binario adjunto en Strapi**.
- **`iwage.bitacoras`:** `58` artículos publicados (referenciados vía `leccion.referencia-externa`).

---

## 2. Inventario de Marcas de Origen y Ediciones Publicadas

### 2.1 Marcas (`marcas_origen`)
| `document_id` | `slug` | Nombre | Dominio Público | Activa |
|---|---|---|---|---|
| `opmwammyt9mf3stnkqk5uhdl` | `app_iwagranja` | Escuela BioCorral | `https://biocorral.iwage.co` | `true` |
| `yspkpoe1oc3vzrjorx89fuis` | `espacios_plus` | Espacios Plus | `https://espaciosplus.com` | `true` |
| `ikzh712hfm5sx1bv77r2swip` | `iwage_cafe` | Iwagé Café | `https://cafe.iwage.co` | `true` |
| `e0js0qydpgjtaa6o3g0lp3s7` | `iwage_granja` | Iwagé Granja | `https://granja.iwage.co` | `true` |
| `bcveidyyc11tmsiye3yv3h9v` | `iwage_hospeda` | Iwagé Hospeda | `https://hospeda.iwage.co` | `true` |
| `vkycsdreg44z9i1l0t13e4m6` | `iwage_meliponas` | Iwagé Meliponas | `https://meliponas.iwage.co` | `true` |
| `gkpjpywj85rwj8sg4mhksca3` | `iwage_naturaleza` | Iwagé Naturaleza | `https://naturaleza.iwage.co` | `true` |
| `v0l87etwho0a8aoyhq7a5ye4` | `iwage_tierras` | Iwagé Tierras | `https://tierras.iwage.co` | `true` |
| `fx5dmcsdvdwzzjnsh4ojion0` | `marca_personal` | Portal Camilo Saldarriaga | `https://camilosaldarriaga.com` | `true` |

### 2.2 Ediciones / Cohortes (`ediciones_cohortes`)
| `document_id` | `codigo` | Programa | Inicio / Fin | Cupo | Estado AS-IS | `reservas_recurso_slug` | Acción en Migración |
|---|---|---|---|---:|---|---|---|
| `m5ok48cwkodobnvu0o317utw` | `CAFE-2026-12` | `cafe-cata-calibracion-taza` | `2026-12-06 09:00` – `13:00` | 10 | `abierta` | *(vacío en BD; deriva `cafe-cata-calibracion-taza-cafe-2026-12`)* | Mapear a `EventEdition`; poblar `reservas_recurso_slug` explícito |
| `x59jlfik2h3vunvo02bcnjjw` | `MELI-2026-11` | `taller-meliponicultura-basica` | `2026-11-21 13:00` – `2026-11-22 20:00` | 15 | `abierta` (**vencida**) | `taller-meliponicultura-basica-meli-2026-11` | Pasar a `finalizada` antes de activar piloto y crear edición futura si aplica |
| `t4pbmv7wb1wlwx45qjobdzdx` | `NAT-2026-12` | `nat-diseno-experiencias-bosque-niebla` | `2026-12-05 08:00` – `15:00` | 12 | `abierta` | *(vacío en BD; deriva `nat-diseno-experiencias-bosque-niebla-nat-2026-12`)* | Mapear a `EventEdition`; poblar `reservas_recurso_slug` explícito |

---

## 3. Matriz Completa de Migración de los 43 Programas Publicados

Todos los registros conservan su URL canónica `https://formacion.iwage.co/p/<slug>` (y opcionalmente exponen alias `/r/<slug>` hacia la misma ficha).

| # | `document_id` | `slug` (URL `/p/<slug>`) | Marca | Modalidad AS-IS | Acceso / Precio COP | `reservas_recurso_slug` | Mód / Lec | Fuente Externa (`tipo:id`) | Tipo TO-BE (`KnowledgeResource`) | Oferta (`CommercialOffer`) | ¿Conserva `LearningProgram`? | ¿Crea `EventEdition`? | Acción sobre `KnowledgeAsset` |
|---|---|---|---|---|---|---|---:|---|---|---|---|---|---|
| 1 | `rx74vu0a5hdesftq9lv2mdcy` | `escuela-operacion-iwagranja` | `app_iwagranja` | `microleccion_ruta` | Gratis (`L2_intro_gratis`) | — | 8 / 8 | `app_iwagranja_escuela:escuela-operacion-iwagranja` | `programa_ruta` | `free` (y `entitlement:iwagranja:member`) | Sí (8 módulos, 8 lecciones) | No | Opcional (ficha resumen PDF) |
| 2 | `itqmlntsx5lhyumv8e4vk32i` | `iwg-ruta-comercializacion-red` | `app_iwagranja` | `microleccion_ruta` | Gratis (`L3_microleccion`) | — | 1 / 1 | `app_iwagranja_escuela:comercializacion_red` | `microleccion` | `free` | Sí (referenciar lección canónica) | No | Opcional |
| 3 | `gj4c2bebz3p3o2tk778s3c6e` | `iwg-ruta-gestion-economica` | `app_iwagranja` | `microleccion_ruta` | Gratis (`L3_microleccion`) | — | 1 / 1 | `app_iwagranja_escuela:gestion_economica` | `microleccion` | `free` | Sí (referenciar lección canónica) | No | Opcional |
| 4 | `hf304dcsad27yf277ivhuugd` | `iwg-ruta-manejo-bienestar` | `app_iwagranja` | `microleccion_ruta` | Gratis (`L2_intro_gratis`) | — | 1 / 1 | `app_iwagranja_escuela:manejo_bienestar` | `microleccion` | `free` | Sí (referenciar lección canónica) | No | Opcional |
| 5 | `a8uevghsj0k6eis51bk7gote` | `iwg-ruta-nutricion-bodega` | `app_iwagranja` | `microleccion_ruta` | Gratis (`L2_intro_gratis`) | — | 1 / 1 | `app_iwagranja_escuela:nutricion_bodega` | `microleccion` | `free` | Sí (referenciar lección canónica) | No | Opcional |
| 6 | `wq1qlij9c9ypf1qwbrqx12cc` | `iwg-ruta-produccion-calidad` | `app_iwagranja` | `microleccion_ruta` | Gratis (`L3_microleccion`) | — | 1 / 1 | `app_iwagranja_escuela:produccion_calidad` | `microleccion` | `free` | Sí (referenciar lección canónica) | No | Opcional |
| 7 | `xk432il1qk6tsebu3r5k7a3d` | `iwg-ruta-sanidad-bioseguridad` | `app_iwagranja` | `microleccion_ruta` | Gratis (`L0_esencial`) | — | 1 / 1 | `app_iwagranja_escuela:sanidad_bioseguridad` | `microleccion` | `free` | Sí (referenciar lección canónica) | No | Opcional |
| 8 | `nlqvu0hroml9w3fq3igi97nc` | `iwg-ruta-sostenibilidad-mejora` | `app_iwagranja` | `microleccion_ruta` | Gratis (`L2_intro_gratis`) | — | 1 / 1 | `app_iwagranja_escuela:sostenibilidad_mejora` | `microleccion` | `free` | Sí (referenciar lección canónica) | No | Opcional |
| 9 | `iv3wyrqsbkze37eyugnvzwgk` | `iwg-ruta-tecnologia-campo` | `app_iwagranja` | `microleccion_ruta` | Gratis (`L2_intro_gratis`) | — | 1 / 1 | `app_iwagranja_escuela:tecnologia_campo` | `microleccion` | `free` | Sí (referenciar lección canónica) | No | Opcional |
| 10 | `ljd4b15t4b76e2nbrwg31v4h` | `ep-10-errores-al-amoblar-tu-apartamento-pequeno` | `espacios_plus` | `guia_kit` | Gratis (`L2_intro_gratis`) | — | 1 / 1 | `strapi_espacios_recurso:f83xo677ezqmyazcxvce7f2n` | `guia` | `free` | Deprecar envoltura tras migrar | No | **Requiere cargar PDF/guía privada** |
| 11 | `q5yb8x9ffoxq5j16o463qgk9` | `ep-checklist-antes-cotizar` | `espacios_plus` | `guia_kit` | Gratis (`L2_intro_gratis`) | — | 1 / 1 | `strapi_espacios_recurso:wxtep3x31ayderb5o3uji2je` | `formato` | `free` | Deprecar envoltura tras migrar | No | **Requiere cargar PDF/checklist privado** |
| 12 | `z3gyoekwt5y91m8dfptwj91j` | `ep-guia-acabados-barnizado` | `espacios_plus` | `guia_kit` | Pago **$25.000** | `frm-ep-guia-acabados-barnizado` *(sync)* | 1 / 1 | `strapi_espacios_recurso:d1109abfd28c4e638a1b2ef5d` | `guia` | `paid_single` ($25.000 COP) | Deprecar envoltura tras migrar | No | **Piloto: cargar PDF privado** |
| 13 | `sdqy0kkad22dcfx25e5jhqa9` | `ep-guia-diagnostico-espacio` | `espacios_plus` | `guia_kit` | Gratis (`L2_intro_gratis`) | — | 1 / 1 | `strapi_espacios_recurso:d6c8204c4c70460ba48271026` | `guia` | `free` | Deprecar envoltura tras migrar | No | **Requiere cargar PDF privado** |
| 14 | `hi4pzw57jo103091i1sez72d` | `ep-guia-materiales-cocinas` | `espacios_plus` | `guia_kit` | Gratis (`L2_intro_gratis`) | — | 1 / 1 | `strapi_espacios_recurso:a8srm57pns0bkrb8mrqlb6lq` | `guia` | `free` | Deprecar envoltura tras migrar | No | **Requiere cargar PDF privado** |
| 15 | `o0rblaismojkco4sp1cacqh0` | `ep-guia-mobiliario-inteligente-domotica` | `espacios_plus` | `guia_kit` | Pago **$35.000** | `frm-ep-guia-mobiliario-inteligente-domotica` *(sync)* | 1 / 1 | `strapi_espacios_recurso:93f43a5084e84361b4875445d` | `guia` | `paid_single` ($35.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar PDF privado** |
| 16 | `dwxyndla1qf70glqb4v3p4f1` | `ep-plano-cama-abatible-vertical` | `espacios_plus` | `guia_kit` | Pago **$55.000** | `frm-ep-plano-cama-abatible-vertical` *(sync)* | 1 / 1 | `strapi_espacios_recurso:3c36f34f0ea943a098a0cc642` | `plano` | `paid_single` ($55.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar DXF/PDF privado** |
| 17 | `e0wv7tuoilr5cboh297shof6` | `ep-plano-cocina-integral-compacta` | `espacios_plus` | `guia_kit` | Pago **$65.000** | `frm-ep-plano-cocina-integral-compacta` *(sync)* | 1 / 1 | `strapi_espacios_recurso:7281fcea526b478bb3009c58b` | `plano` | `paid_single` ($65.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar DXF/PDF privado** |
| 18 | `ft196nri7w8351478xgr4cvw` | `ep-plano-domo-geodesico-28` | `espacios_plus` | `guia_kit` | Pago **$150.000** | `frm-ep-plano-domo-geodesico-28` *(sync)* | 1 / 1 | `strapi_espacios_recurso:17556a6ae00b4905a90899e1d` | `plano` | `paid_single` ($150.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar DXF/PDF/ZIP privado** |
| 19 | `whdlgfwl637vmaeke3iylc6e` | `ep-plano-mini-casa-bosque-32` | `espacios_plus` | `guia_kit` | Pago **$120.000** | `frm-ep-plano-mini-casa-bosque-32` *(sync)* | 1 / 1 | `strapi_espacios_recurso:38a2c0e37ea845ef9ae772fb1` | `plano` | `paid_single` ($120.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar DXF/PDF/ZIP privado** |
| 20 | `xprwcigpdme5o34djjgul4ew` | `ep-plantilla-organizador-entrada` | `espacios_plus` | `guia_kit` | Pago **$30.000** | `frm-ep-plantilla-organizador-entrada` *(sync)* | 1 / 1 | `strapi_espacios_recurso:1b6de435029d42a49b838b3be` | `formato` | `paid_single` ($30.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar DXF/PDF privado** |
| 21 | `zfqiri0i7r4ys3fnmdlrolgi` | `ep-plantilla-presupuesto-proyecto` | `espacios_plus` | `guia_kit` | Gratis (`L2_intro_gratis`) | — | 1 / 1 | `strapi_espacios_recurso:g2hnluvf2v0nxlkavvmyvlp1` | `formato` | `free` | Deprecar envoltura tras migrar | No | **Requiere cargar XLSX/PDF privado** |
| 22 | `ptth4dehj0i43mrtnye5a562` | `ep-plantilla-sofa-modular` | `espacios_plus` | `guia_kit` | Pago **$45.000** | `frm-ep-plantilla-sofa-modular` *(sync)* | 1 / 1 | `strapi_espacios_recurso:95e44d63bdde4f868b33c1aa2` | `formato` | `paid_single` ($45.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar DXF/PDF privado** |
| 23 | `fpiz8qx98rypergpcmlp3ecv` | `ep-que-priorizar-en-tu-primer-apartamento` | `espacios_plus` | `guia_kit` | Gratis (`L2_intro_gratis`) | — | 1 / 1 | `strapi_espacios_recurso:r5tlwobyaracbz5l2p40fm61` | `guia` | `free` | Deprecar envoltura tras migrar | No | **Requiere cargar PDF privado** |
| 24 | `qd2t9gowbdckkpj35dyv4si1` | `cafe-cata-calibracion-taza` | `iwage_cafe` | `taller_presencial` | Pago **$70.000** | `cafe-cata-calibracion-taza-cafe-2026-12` *(sync)* | 1 / 2 | `app_iwage_fase3:cafe-cata-calibracion-taza` | `taller` | `paid_event` ($70.000 COP) | Sí (material pre/post taller) | Sí (`CAFE-2026-12`) | Opcional (ficha de cata PDF) |
| 25 | `ipfky0w2gdgcb150mlv4w2fa` | `cafe-metodos-extraccion-origen` | `iwage_cafe` | `guia_kit` | Gratis (`L2_intro_gratis`) | — | 1 / 2 | `app_iwage_fase3:cafe-metodos-extraccion-origen` | `guia` | `free` | Sí (mantiene lecciones/checklist) | No | Opcional (recetario PDF) |
| 26 | `z54kavudxqo1zdx4r9v5wwnl` | `taller-meliponicultura-basica` | `iwage_granja` | `taller_presencial` | Pago **$60.000** | `taller-meliponicultura-basica-meli-2026-11` | 2 / 4 | `app_iwage_taller:taller-meliponicultura-basica` | `taller` | `paid_event` ($60.000 COP) | Sí (2 módulos, 4 lecciones) | Sí (`MELI-2026-11`, revisar vigencia) | Opcional (guía práctica PDF) |
| 27 | `gy62wdql92mya41m1rsml3cq` | `hosp-estandar-operacion-turistica-rural` | `iwage_hospeda` | `microleccion_ruta` | Gratis (`L2_intro_gratis`) | — | 1 / 2 | `app_iwage_fase3:hosp-estandar-operacion-turistica-rural` | `protocolo` | `free` | Sí (checklist + quiz) | No | Opcional (protocolo PDF) |
| 28 | `q3b5yyf58gxwc6ec08k6zd1v` | `hosp-modelo-renta-corta-finca` | `iwage_hospeda` | `curso_asincrono` | Pago **$95.000** | `frm-hosp-modelo-renta-corta-finca` *(sync)* | 2 / 2 | `app_iwage_fase3:hosp-modelo-renta-corta-finca` | `curso` | `paid_single` ($95.000 COP) | Sí (2 módulos, 2 lecciones) | No | Opcional (plantilla financiera) |
| 29 | `fbboeszdys9jai6y98tylqam` | `meli-prae-educativo-escolar` | `iwage_meliponas` | `guia_kit` | Gratis (`L2_intro_gratis`) | — | 1 / 2 | `app_iwage_fase3:meli-prae-educativo-escolar` | `guia` | `free` | Sí (2 lecciones) | No | Opcional (guía PRAE PDF) |
| 30 | `pgysvdbokqxtptlrnkq7ng5x` | `meli-trazabilidad-cosecha-miel` | `iwage_meliponas` | `curso_asincrono` | Pago **$45.000** | `frm-meli-trazabilidad-cosecha-miel` *(sync)* | 2 / 2 | `app_iwage_fase3:meli-trazabilidad-cosecha-miel` | `curso` | `paid_single` ($45.000 COP) | Sí (2 módulos, 2 lecciones) | No | Opcional (formato lote miel) |
| 31 | `kcux77cya5cyndspssi436uv` | `nat-anfitrion-turismo-regenerativo` | `iwage_naturaleza` | `microleccion_ruta` | Gratis (`L2_intro_gratis`) | — | 1 / 2 | `app_iwage_fase3:nat-anfitrion-turismo-regenerativo` | `programa_ruta` | `free` | Sí (2 lecciones) | No | Opcional |
| 32 | `x8jj2ati5klsa50n44wwdiaa` | `nat-diseno-experiencias-bosque-niebla` | `iwage_naturaleza` | `taller_presencial` | Pago **$85.000** | `nat-diseno-experiencias-bosque-niebla-nat-2026-12` *(sync)* | 1 / 2 | `app_iwage_fase3:nat-diseno-experiencias-bosque-niebla` | `taller` | `paid_event` ($85.000 COP) | Sí (2 lecciones) | Sí (`NAT-2026-12`) | Opcional |
| 33 | `ir6d4yrdvl8d6cy3u9p1nu2w` | `tierras-debida-diligencia-compra-rural` | `iwage_tierras` | `curso_asincrono` | Pago **$120.000** | `frm-tierras-debida-diligencia-compra-rural` *(sync)* | 2 / 2 | `app_iwage_fase3:tierras-debida-diligencia-compra-rural` | `curso` | `paid_single` ($120.000 COP) | Sí (2 módulos, 2 lecciones) | No | Opcional (checklist predial) |
| 34 | `bpiqg6mrc43siefyk3ljp5af` | `tierras-protocolo-vap-propietarios` | `iwage_tierras` | `guia_kit` | Gratis (`L2_intro_gratis`) | — | 1 / 2 | `app_iwage_fase3:tierras-protocolo-vap-propietarios` | `protocolo` | `free` | Sí (2 lecciones) | No | **Piloto: cargar Protocolo VAP PDF** |
| 35 | `uavfoq0ff6ofynr5882tpe8x` | `mp-5-principios-tecnologia-consciente` | `marca_personal` | `guia_kit` | Gratis (`L2_intro_gratis`) | — | 1 / 1 | `strapi_mp_producto:rx0t5wfkujcmspjg61rk8ykd` | **Consolidar / Archivar duplicado** | `free` | No | No | Consolidar con #42 o definir free tier |
| 36 | `yqsupaqu87ocskb5vgtw21ix` | `mp-boilerplate-jardin-digital-grafo` | `marca_personal` | `guia_kit` | Pago **$200.000** | `frm-mp-boilerplate-jardin-digital-grafo` *(sync)* | 1 / 1 | `strapi_mp_producto:vc8uwfrb79a6ot5oid50afb6` | `kit_tecnico` | `paid_single` ($200.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar ZIP privado** |
| 37 | `dwovfyxdeopwke6sbi3d9ra4` | `mp-expediente-regulatorio-blueprint-nsr10` | `marca_personal` | `guia_kit` | Pago **$120.000** | `frm-mp-expediente-regulatorio-blueprint-nsr10` *(sync)* | 1 / 1 | `strapi_mp_producto:oa4f4en2q2wlnqrpbrgfemm6` | `ficha_protocolo` (`kit_tecnico`) | `paid_single` ($120.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar PDF/DXF privado** |
| 38 | `v5mvxxz7b250ayzxdg0dumes` | `mp-kit-edge-computing-rural-esp32` | `marca_personal` | `guia_kit` | Pago **$75.000** | `frm-mp-kit-edge-computing-rural-esp32` *(sync)* | 1 / 1 | `strapi_mp_producto:igvpw951n4nnv5ifvl1uxzzo` | `kit_tecnico` | `paid_single` ($75.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar ZIP/YAML privado** |
| 39 | `elffoqtubdnxy9ekfpwbml2j` | `mp-modelo-financiero-granja-rural` | `marca_personal` | `guia_kit` | Pago **$95.000** | `frm-mp-modelo-financiero-granja-rural` *(sync)* | 1 / 1 | `strapi_mp_producto:e6jw0kfmu5r1evjtk1z65r3g` | `formato` | `paid_single` ($95.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar XLSX/guía privado** |
| 40 | `wvxrfljq7fv8sgreuw37vhn8` | `mp-pack-planos-mobiliario-airbnb` | `marca_personal` | `guia_kit` | Pago **$150.000** | `frm-mp-pack-planos-mobiliario-airbnb` *(sync)* | 1 / 1 | `strapi_mp_producto:c3xecw63b2dknfzwx2tm67si` | `plano` | `paid_single` ($150.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar ZIP/DXF privado** |
| 41 | `t6uqhettu7znxms65y1uv8e0` | `mp-planos-mueble-multifuncional` | `marca_personal` | `guia_kit` | Pago **$50.000** | `frm-mp-planos-mueble-multifuncional` *(sync)* | 1 / 1 | `strapi_mp_producto:ugfw7a4ybwelbpwyj24npw0v` | `plano` | `paid_single` ($50.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar DXF/PDF privado** |
| 42 | `bs6xamfrk2rjpbkgddhth583` | `mp-principios-tecnologia-consciente` | `marca_personal` | `guia_kit` | Pago **$10.000** | `frm-mp-principios-tecnologia-consciente` *(sync)* | 1 / 1 | `strapi_mp_producto:pp4esyq7nf4xppals0oy3uu7` | `guia` | `paid_single` ($10.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar PDF privado** |
| 43 | `xawzsmhulrdrh1n7ybo0vo5o` | `mp-starter-kit-stack-soberano-router-llm` | `marca_personal` | `guia_kit` | Pago **$85.000** | `frm-mp-starter-kit-stack-soberano-router-llm` *(sync)* | 1 / 1 | `strapi_mp_producto:uk5vswzkj0q28g34jk9ig6bt` | `kit_tecnico` | `paid_single` ($85.000 COP) | Deprecar envoltura tras migrar | No | **Requiere cargar ZIP privado** |

---

## 4. Anomalías y Tareas de Saneamiento Pre-Migración

1. **Duplicado comercial en Marca Personal (#35 y #42):** `mp-5-principios-tecnologia-consciente` (gratis, sin contenido detalle en origen) y `mp-principios-tecnologia-consciente` ($10.000 COP) comparten el mismo título `"5 Principios de Tecnología Consciente"`. **Acción:** decidir con el dueño de producto si se archiva #35 con redirect `301` hacia #42, o si #35 queda como versión resumen gratuita y #42 como oferta comercial ampliada.
2. **Duplicación de lecciones BioCorral (#1 vs #2–#9):** `escuela-operacion-iwagranja` contiene 8 lecciones con `campo-10-pasos`, y los 8 programas `iwg-ruta-*` duplican exactamente las mismas 8 lecciones con sufijo `-ruta`. **Acción:** mantener compatibilidad de URLs `/p/iwg-ruta-*`, pero vincular la lección canónica (o desacoplar `KnowledgeResource` para evitar editar dos veces el mismo texto pedagógico).
3. **Ausencia de activos binarios descargables en los 23 `guia_kit` de Espacios Plus y Marca Personal:** Ninguno tiene archivo binario (PDF, DXF, XLSX, ZIP) en `formacion`, `espacios_plus` ni `marca_personal`. Sus `referencia-externa` apuntan genéricamente a `https://espaciosplus.com/catalogo-descargable` o a `https://camilosaldarriaga.com/es/recursos/...`. **Acción:** recopilar e ingestar los archivos reales en almacenamiento privado antes de abrir el catálogo completo de descargas.
4. **Edición vencida en estado `abierta`:** `MELI-2026-11` (`2026-11-21` a `2026-11-22`) sigue `abierta` en BD a fecha 2026-11-27. **Acción:** actualizar estado a `finalizada` y publicar próxima edición si corresponde.
5. **Slugs de sincronización implícitos en ediciones:** `CAFE-2026-12` y `NAT-2026-12` tienen `reservas_recurso_slug = NULL` en `formacion.ediciones_cohortes` aunque sí existen en `reservas.recursos_reservables`. **Acción:** persistir el valor explícito para evitar inconsistencias si cambia el `codigo`.
