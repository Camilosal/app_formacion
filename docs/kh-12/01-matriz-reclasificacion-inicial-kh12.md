# KH-12.01 — Matriz exacta de reclasificación inicial (`app_formacion` y `app_reservas`)

## 0. Control documental y resumen ejecutivo

| Metadato | Valor |
|---|---|
| Documento | KH-12.01 — Matriz de Reclasificación Inicial |
| Fecha de extracción | 2026-12-06 (lectura directa en vivo sobre PostgreSQL `formacion` y `reservas`) |
| ADR de referencia | [ADR-010 v0.3.0](../kh-00/adr/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md) |
| Estado | Propuesto para validación editorial — **cero mutaciones ejecutadas en BD ni código** |

### Resumen cuantitativo (`app_formacion`)

| Concepto | Cantidad verificada |
|---|---|
| Total recursos publicados en `recursos_conocimiento` | `43` |
| Recursos con `tipo_recurso = 'programa_ruta'` | `3` publicados (`6` filas total contando draft/published) |
| Recursos con `tipo_recurso = 'kit_tecnico'` | `3` publicados (`6` filas total contando draft/published) |
| **Total recursos de `app_formacion` a reclasificar antes de retirar enums** | **`6` `document_id` (`12` filas)** |

### Resumen cuantitativo (`app_reservas` — `223` registros en `recursos_reservables`)

| `clasificacion_ecosistema` | Grupo ADR-010 | Total registros | De prueba/demo/duplicado | Activos limpios estimados |
|---|---|---:|---:|---:|
| `asociado_formacion` | Grupo 1 — Ya asociados a Formación | `49` | `18` | `31` |
| `bien_fisico_tienda` | Grupo 2a — Bienes físicos (Tiendas) | `118` | `23` | `95` |
| `servicio_fisico_tienda` | Grupo 2b — Servicios físicos (Tiendas / Reservas) | `32` | `9` | `23` |
| `servicio_tecnico_pendiente_formacion` | Grupo 2c — Servicios técnicos pendientes de conectar a Formación | `24` | `3` | `21` |
| **TOTAL `recursos_reservables`** | **100 % cobertura** | **`223`** | **`53`** | **`170`** |

**Hallazgos de higiene detectados durante el inventario:**
- Registros de prueba / smoke test (`zz-*`, `test-*`, `*smoke-test*`): **`22`**
- Registros `[DEMO]`: **`1`**
- Registros descargables legados que duplican un `frm-*` ya sincronizado desde Formación: **`16`**
- Posibles duplicados en mobiliario `espacios_plus` (`espacios-<slug>` junto a `<slug>`): **`14`**

---

## Parte A — Matriz de reclasificación en `app_formacion` (`6` recursos `programa_ruta` / `kit_tecnico`)

Reclasificación preservando `document_id`, `slug`, URLs `/recurso/[slug]`, `/p/[slug]`, concesiones, matrículas y `programa_aprendizaje`. Una vez aplicada y verificado conteo `0`, se eliminan `programa_ruta` y `kit_tecnico` de `tipo_recurso`.

| # | `document_id` | `slug` | `tipo_actual` | `modalidad` | Filas BD (draft+pub) | Tiene `programa` | `tipo_propuesto` | Justificación |
|---:|---|---|---|---|---:|:---:|---|---|
| 1 | `r4l222sblww2vx4tcevzg9p2` | `mp-boilerplate-jardin-digital-grafo` | `kit_tecnico` | `descargable` | `2` | Sí | **`formato`** | Plantilla/boilerplate técnico descargable reutilizable; su tipo atómico cercano es `formato`. |
| 2 | `uuhkplvtrie7lw0b27jxkzh1` | `mp-kit-edge-computing-rural-esp32` | `kit_tecnico` | `descargable` | `2` | Sí | **`guia`** | Documento técnico descargable de arquitectura e implementación; su tipo atómico cercano es `guia`. |
| 3 | `yoz4c9i62lkfi62npp5n7fda` | `mp-starter-kit-stack-soberano-router-llm` | `kit_tecnico` | `descargable` | `2` | Sí | **`guia`** | Documento técnico descargable de referencia e integración LLM; su tipo atómico cercano es `guia`. |
| 4 | `dixhiperhjn35j9am9sju7pi` | `escuela-operacion-iwagranja` | `programa_ruta` | `asincrono` | `2` | Sí | **`curso`** | Tiene `programa_aprendizaje` activo con módulos y lecciones de BioCorral; además puede actuar como pieza central dentro de una futura `ruta-conocimiento` de granja. |
| 5 | `iyhcpmjvw1phl9ea879dijmm` | `hosp-estandar-operacion-turistica-rural` | `programa_ruta` | `asincrono` | `2` | Sí | **`curso`** | Aunque su título dice Protocolo, tiene `programa_aprendizaje` activo (`modalidad_entrega = asincrono`); se reclasifica como `curso` para conservar aulas/matrículas sin romper estructura. |
| 6 | `lrbwkln8qvnwsa81ce90osj9` | `nat-anfitrion-turismo-regenerativo` | `programa_ruta` | `asincrono` | `2` | Sí | **`curso`** | Opera con `programa_aprendizaje` modular (`asincrono`); corresponde canónicamente a `curso`. |

---

## Parte B — Reglas determinísticas de clasificación inicial en `app_reservas`

1. **Grupo 1 (`asociado_formacion`):** Todo registro cuyo `slug`/`origen_slug`/`metadata` coincide con un recurso publicado en `app_formacion` (incluyendo prefijos `frm-`, prefijo `ep-` en descargables de `espacios_plus` y `mp-` en `marca_personal`), o cuya `url_publica` apunta a `formacion.iwage.co`, `espaciosplus.com/catalogo-descargable` o `camilosalazar.co/es/recursos/*`.
2. **Grupo 2a (`bien_fisico_tienda`):** Todo registro no asociado a Formación de tipo `producto` (mobiliario físico de `espacios_plus`, tienda `iwage_meliponas`, tienda `iwage_granja`), `pedido_cafe` (`iwage_cafe`), `modelo_vivienda` (`espacios_plus`) y los complementos de bien tangible para llevar (`complemento-cafe-origen-llevar`, `complemento-mercado-artesanias`).
3. **Grupo 2b (`servicio_fisico_tienda`):** Todo registro no asociado a Formación de tipo `propiedad_estancia` (`iwage_gestion`), `propiedad_visita` (`iwage_tierras`), `experiencia` (`iwage_naturaleza`, `iwage_cafe`, `iwage_granja`), `paquete` (`iwage_naturaleza`), `polinizacion` (`iwage_meliponas`) y los complementos presenciales/gastronómicos/transporte en sitio de `iwage_complementos`.
4. **Grupo 2c (`servicio_tecnico_pendiente_formacion`):** Servicios personales, consultorías, asesorías y talleres propios en Reservas sin conexión actual con `app_formacion`: `espacios_plus/servicio`, `espacios_plus/consulta_gratuita`, `marca_personal/servicio` y `taller-de-apicultura-sostenible` (`iwage_meliponas/taller`).

---

## Parte C — Matriz completa 1 a 1 de los `223` recursos de `app_reservas`

### Grupo 1 — Ya asociados a Formación (`49` registros — `clasificacion_ecosistema = asociado_formacion`)

| # | `id` | `origen` | `tipo` | `slug` | `nombre` | `activo` | `observación / higiene` |
|---:|---:|---|---|---|---|---:|---|
| 1 | 142 | `espacios_plus` | `producto` | `10-errores-al-amoblar-tu-apartamento-pequeno` | 10 Errores al Amoblar tu Apartamento Pequeño | Sí | [LEGADO FORMACIÓN] Coincide con `ep-10-errores-al-amoblar-tu-apartamento-pequeno` en Formación; migrar URL/enlace a `formacion.iwage.co/p/ep-10-errores-al-amoblar-tu-apartamento-pequeno` |
| 2 | 131 | `espacios_plus` | `producto` | `checklist-antes-cotizar` | Checklist antes de cotizar | Sí | [LEGADO FORMACIÓN] Coincide con `ep-checklist-antes-cotizar` en Formación; migrar URL/enlace a `formacion.iwage.co/p/ep-checklist-antes-cotizar` |
| 3 | 208 | `espacios_plus` | `producto` | `frm-ep-guia-acabados-barnizado` | Guía de acabados en barnizado | Sí | [CANÓNICO FORMACIÓN] Enlazado a `ep-guia-acabados-barnizado` |
| 4 | 209 | `espacios_plus` | `producto` | `frm-ep-guia-mobiliario-inteligente-domotica` | Guía de mobiliario inteligente y domótica | No | [CANÓNICO FORMACIÓN] Enlazado a `ep-guia-mobiliario-inteligente-domotica` |
| 5 | 213 | `espacios_plus` | `producto` | `frm-ep-plano-cama-abatible-vertical` | Plano: Cama abatible vertical | No | [CANÓNICO FORMACIÓN] Enlazado a `ep-plano-cama-abatible-vertical` |
| 6 | 212 | `espacios_plus` | `producto` | `frm-ep-plano-cocina-integral-compacta` | Plano: Cocina integral compacta | No | [CANÓNICO FORMACIÓN] Enlazado a `ep-plano-cocina-integral-compacta` |
| 7 | 214 | `espacios_plus` | `producto` | `frm-ep-plano-domo-geodesico-28` | Plano: Domo geodésico 28m² | No | [CANÓNICO FORMACIÓN] Enlazado a `ep-plano-domo-geodesico-28` |
| 8 | 211 | `espacios_plus` | `producto` | `frm-ep-plano-mini-casa-bosque-32` | Plano: Mini Casa Bosque 32m² | No | [CANÓNICO FORMACIÓN] Enlazado a `ep-plano-mini-casa-bosque-32` |
| 9 | 210 | `espacios_plus` | `producto` | `frm-ep-plantilla-organizador-entrada` | Plantilla: Organizador de entrada | No | [CANÓNICO FORMACIÓN] Enlazado a `ep-plantilla-organizador-entrada` |
| 10 | 215 | `espacios_plus` | `producto` | `frm-ep-plantilla-sofa-modular` | Plantilla: Sofá modular configurable | No | [CANÓNICO FORMACIÓN] Enlazado a `ep-plantilla-sofa-modular` |
| 11 | 134 | `espacios_plus` | `producto` | `guia-acabados-barnizado` | Guía de acabados en barnizado | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `ep-guia-acabados-barnizado` (ya existe `frm-ep-guia-acabados-barnizado`) |
| 12 | 133 | `espacios_plus` | `producto` | `guia-diagnostico-espacio` | Guía de diagnóstico de espacios | Sí | [LEGADO FORMACIÓN] Coincide con `ep-guia-diagnostico-espacio` en Formación; migrar URL/enlace a `formacion.iwage.co/p/ep-guia-diagnostico-espacio` |
| 13 | 132 | `espacios_plus` | `producto` | `guia-materiales-cocinas` | Guía de materiales para cocinas | Sí | [LEGADO FORMACIÓN] Coincide con `ep-guia-materiales-cocinas` en Formación; migrar URL/enlace a `formacion.iwage.co/p/ep-guia-materiales-cocinas` |
| 14 | 135 | `espacios_plus` | `producto` | `guia-mobiliario-inteligente-domotica` | Guía de mobiliario inteligente y domótica | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `ep-guia-mobiliario-inteligente-domotica` (ya existe `frm-ep-guia-mobiliario-inteligente-domotica`) |
| 15 | 139 | `espacios_plus` | `producto` | `plano-cama-abatible-vertical` | Plano: Cama abatible vertical | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `ep-plano-cama-abatible-vertical` (ya existe `frm-ep-plano-cama-abatible-vertical`) |
| 16 | 138 | `espacios_plus` | `producto` | `plano-cocina-integral-compacta` | Plano: Cocina integral compacta | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `ep-plano-cocina-integral-compacta` (ya existe `frm-ep-plano-cocina-integral-compacta`) |
| 17 | 140 | `espacios_plus` | `producto` | `plano-domo-geodesico-28` | Plano: Domo geodésico 28m² | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `ep-plano-domo-geodesico-28` (ya existe `frm-ep-plano-domo-geodesico-28`) |
| 18 | 137 | `espacios_plus` | `producto` | `plano-mini-casa-bosque-32` | Plano: Mini Casa Bosque 32m² | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `ep-plano-mini-casa-bosque-32` (ya existe `frm-ep-plano-mini-casa-bosque-32`) |
| 19 | 136 | `espacios_plus` | `producto` | `plantilla-organizador-entrada` | Plantilla: Organizador de entrada | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `ep-plantilla-organizador-entrada` (ya existe `frm-ep-plantilla-organizador-entrada`) |
| 20 | 130 | `espacios_plus` | `producto` | `plantilla-presupuesto-proyecto` | Plantilla: Presupuesto de proyecto | Sí | [LEGADO FORMACIÓN] Coincide con `ep-plantilla-presupuesto-proyecto` en Formación; migrar URL/enlace a `formacion.iwage.co/p/ep-plantilla-presupuesto-proyecto` |
| 21 | 141 | `espacios_plus` | `producto` | `plantilla-sofa-modular` | Plantilla: Sofá modular configurable | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `ep-plantilla-sofa-modular` (ya existe `frm-ep-plantilla-sofa-modular`) |
| 22 | 143 | `espacios_plus` | `producto` | `que-priorizar-en-tu-primer-apartamento` | Qué priorizar en tu primer apartamento | Sí | [LEGADO FORMACIÓN] Coincide con `ep-que-priorizar-en-tu-primer-apartamento` en Formación; migrar URL/enlace a `formacion.iwage.co/p/ep-que-priorizar-en-tu-primer-apartamento` |
| 23 | 163 | `espacios_plus` | `producto` | `test-guia-estanteria-modular-diy` | Test Guía — Estantería Modular DIY | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación; [PRUEBA DESCARGABLE FORMACIÓN] Descargable legado de prueba |
| 24 | 164 | `espacios_plus` | `producto` | `test-guia-estanteria-modular-diy` | Test Guía — Estantería Modular DIY | Sí | [PRUEBA/SMOKE] Candidato a limpieza/desactivación; [PRUEBA DESCARGABLE FORMACIÓN] Descargable legado de prueba |
| 25 | 226 | `iwage_cafe` | `taller` | `cafe-cata-calibracion-taza-cafe-2026-12` | Taller de Catación Sensorial y Calibración de Taza Iwagé (Mesa de Catación Enero 2027 · Café Iwagé) | Sí | [CANÓNICO FORMACIÓN] Enlazado a `cafe-cata-calibracion-taza` |
| 26 | 227 | `iwage_gestion` | `producto` | `frm-hosp-modelo-renta-corta-finca` | Curso de Gestión y Rentabilidad en Renta Corta Rural | No | [CANÓNICO FORMACIÓN] Enlazado a `hosp-modelo-renta-corta-finca` |
| 27 | 233 | `iwage_granja` | `producto` | `frm-escuela-operacion-iwagranja` | Escuela de Operación BioCorral: Ruta Maestra de Campo | Sí | [CANÓNICO FORMACIÓN] Enlazado a `escuela-operacion-iwagranja` |
| 28 | 207 | `iwage_granja` | `taller` | `taller-meliponicultura-basica-meli-2026-11` | Meliponicultura básica: tu primera colmena sin aguijón (Edición Noviembre 2026 · Granja Iwagé) | No | [CANÓNICO FORMACIÓN] Enlazado a `taller-meliponicultura-basica` |
| 29 | 224 | `iwage_meliponas` | `producto` | `frm-meli-trazabilidad-cosecha-miel` | Curso de Cosecha Higiénica y Trazabilidad de Miel de Angelita | No | [CANÓNICO FORMACIÓN] Enlazado a `meli-trazabilidad-cosecha-miel` |
| 30 | 225 | `iwage_naturaleza` | `taller` | `nat-diseno-experiencias-bosque-niebla-nat-2026-12` | Taller de Diseño de Experiencias Sensoriales en Bosque de Niebla (Cohorte Enero 2027 · Corredor Ambalá) | Sí | [CANÓNICO FORMACIÓN] Enlazado a `nat-diseno-experiencias-bosque-niebla` |
| 31 | 228 | `iwage_tierras` | `producto` | `frm-tierras-debida-diligencia-compra-rural` | Curso de Debida Diligencia Predial, Uso del Suelo y Compra Rural Segura | No | [CANÓNICO FORMACIÓN] Enlazado a `tierras-debida-diligencia-compra-rural` |
| 32 | 234 | `iwage_tierras` | `producto` | `frm-tierras-protocolo-vap-propietarios` | Guía de Autoevaluación VAP: Documentación y Valoración de Predios Rurales | Sí | [CANÓNICO FORMACIÓN] Enlazado a `tierras-protocolo-vap-propietarios` |
| 33 | 216 | `marca_personal` | `producto` | `frm-mp-boilerplate-jardin-digital-grafo` | Plantilla / Boilerplate de Jardín Digital y Grafo (Astro + Strapi) | No | [CANÓNICO FORMACIÓN] Enlazado a `mp-boilerplate-jardin-digital-grafo` |
| 34 | 217 | `marca_personal` | `producto` | `frm-mp-expediente-regulatorio-blueprint-nsr10` | Expediente Regulatorio & Blueprint NSR-10 para Domos Kruschke y Tiny Houses | No | [CANÓNICO FORMACIÓN] Enlazado a `mp-expediente-regulatorio-blueprint-nsr10` |
| 35 | 218 | `marca_personal` | `producto` | `frm-mp-kit-edge-computing-rural-esp32` | Kit Edge Computing Rural (ESP32 + Home Assistant Gemelo Digital) | No | [CANÓNICO FORMACIÓN] Enlazado a `mp-kit-edge-computing-rural-esp32` |
| 36 | 219 | `marca_personal` | `producto` | `frm-mp-modelo-financiero-granja-rural` | Modelo Financiero "Biológicamente Honesto" para Granjas Rurales | No | [CANÓNICO FORMACIÓN] Enlazado a `mp-modelo-financiero-granja-rural` |
| 37 | 220 | `marca_personal` | `producto` | `frm-mp-pack-planos-mobiliario-airbnb` | Pack de Planos & Despiece de Mobiliario Multifuncional para Airbnb | No | [CANÓNICO FORMACIÓN] Enlazado a `mp-pack-planos-mobiliario-airbnb` |
| 38 | 221 | `marca_personal` | `producto` | `frm-mp-planos-mueble-multifuncional` | Planos Mueble Multifuncional | No | [CANÓNICO FORMACIÓN] Enlazado a `mp-planos-mueble-multifuncional` |
| 39 | 222 | `marca_personal` | `producto` | `frm-mp-principios-tecnologia-consciente` | 5 Principios de Tecnología Consciente | No | [CANÓNICO FORMACIÓN] Enlazado a `mp-principios-tecnologia-consciente` |
| 40 | 223 | `marca_personal` | `producto` | `frm-mp-starter-kit-stack-soberano-router-llm` | Starter Kit de Stack Soberano & Router Multi-LLM | No | [CANÓNICO FORMACIÓN] Enlazado a `mp-starter-kit-stack-soberano-router-llm` |
| 41 | 121 | `marca_personal` | `producto` | `mp-5-principios-tecnologia-consciente` | 5 Principios de Tecnología Consciente | Sí | [LEGADO FORMACIÓN] Apunta a `mp-5-principios-tecnologia-consciente` en Formación |
| 42 | 122 | `marca_personal` | `producto` | `mp-boilerplate-jardin-digital-grafo` | Plantilla / Boilerplate de Jardín Digital y Grafo (Astro + Strapi) | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `mp-boilerplate-jardin-digital-grafo` (ya existe `frm-mp-boilerplate-jardin-digital-grafo`) |
| 43 | 123 | `marca_personal` | `producto` | `mp-expediente-regulatorio-blueprint-nsr10` | Expediente Regulatorio & Blueprint NSR-10 para Domos Kruschke y Tiny Houses | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `mp-expediente-regulatorio-blueprint-nsr10` (ya existe `frm-mp-expediente-regulatorio-blueprint-nsr10`) |
| 44 | 124 | `marca_personal` | `producto` | `mp-kit-edge-computing-rural-esp32` | Kit Edge Computing Rural (ESP32 + Home Assistant Gemelo Digital) | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `mp-kit-edge-computing-rural-esp32` (ya existe `frm-mp-kit-edge-computing-rural-esp32`) |
| 45 | 125 | `marca_personal` | `producto` | `mp-modelo-financiero-granja-rural` | Modelo Financiero "Biológicamente Honesto" para Granjas Rurales | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `mp-modelo-financiero-granja-rural` (ya existe `frm-mp-modelo-financiero-granja-rural`) |
| 46 | 126 | `marca_personal` | `producto` | `mp-pack-planos-mobiliario-airbnb` | Pack de Planos & Despiece de Mobiliario Multifuncional para Airbnb | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `mp-pack-planos-mobiliario-airbnb` (ya existe `frm-mp-pack-planos-mobiliario-airbnb`) |
| 47 | 127 | `marca_personal` | `producto` | `mp-planos-mueble-multifuncional` | Planos Mueble Multifuncional | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `mp-planos-mueble-multifuncional` (ya existe `frm-mp-planos-mueble-multifuncional`) |
| 48 | 128 | `marca_personal` | `producto` | `mp-principios-tecnologia-consciente` | 5 Principios de Tecnología Consciente | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `mp-principios-tecnologia-consciente` (ya existe `frm-mp-principios-tecnologia-consciente`) |
| 49 | 129 | `marca_personal` | `producto` | `mp-starter-kit-stack-soberano-router-llm` | Starter Kit de Stack Soberano & Router Multi-LLM | Sí | [DUPLICADO LEGADO FORMACIÓN] Apunta a `mp-starter-kit-stack-soberano-router-llm` (ya existe `frm-mp-starter-kit-stack-soberano-router-llm`) |

### Grupo 2a — Bienes físicos (Tiendas) (`118` registros — `clasificacion_ecosistema = bien_fisico_tienda`)

| # | `id` | `origen` | `tipo` | `slug` | `nombre` | `activo` | `observación / higiene` |
|---:|---:|---|---|---|---|---:|---|
| 1 | 12 | `espacios_plus` | `modelo_vivienda` | `cabana-chalet-andino-55` | Cabaña Chalet Andino — 55m² | Sí | Modelo físico/constructivo de vivienda Espacios Plus (tienda/catálogo) |
| 2 | 82 | `espacios_plus` | `modelo_vivienda` | `cabana-nordica-lys-28` | Cabaña Nórdica Lys — 28m² | Sí | Modelo físico/constructivo de vivienda Espacios Plus (tienda/catálogo) |
| 3 | 88 | `espacios_plus` | `modelo_vivienda` | `cabana-refugio-alpino-40` | Cabaña Refugio Alpino — 40m² | Sí | Modelo físico/constructivo de vivienda Espacios Plus (tienda/catálogo) |
| 4 | 83 | `espacios_plus` | `modelo_vivienda` | `cabana-tropical-palma-36` | Cabaña Tropical Palma — 36m² | Sí | Modelo físico/constructivo de vivienda Espacios Plus (tienda/catálogo) |
| 5 | 86 | `espacios_plus` | `modelo_vivienda` | `casa-arbol-elevada-roble-25` | Casa de Árbol Elevada Roble — 25m² | Sí | Modelo físico/constructivo de vivienda Espacios Plus (tienda/catálogo) |
| 6 | 79 | `espacios_plus` | `modelo_vivienda` | `casa-arbol-mirador-cielo-15` | Casa de Árbol Mirador Cielo — 15m² | Sí | Modelo físico/constructivo de vivienda Espacios Plus (tienda/catálogo) |
| 7 | 85 | `espacios_plus` | `modelo_vivienda` | `casa-arbol-suspendida-canopy-18` | Casa de Árbol Suspendida Canopy — 18m² | Sí | Modelo físico/constructivo de vivienda Espacios Plus (tienda/catálogo) |
| 8 | 80 | `espacios_plus` | `modelo_vivienda` | `domo-geodesico-36` | Domo Geodésico 36 M2 | Sí | Modelo físico/constructivo de vivienda Espacios Plus (tienda/catálogo) |
| 9 | 89 | `espacios_plus` | `modelo_vivienda` | `domo-glamping-bosque-42` | Domo Glamping Bosque — 42m² | Sí | Modelo físico/constructivo de vivienda Espacios Plus (tienda/catálogo) |
| 10 | 84 | `espacios_plus` | `modelo_vivienda` | `domo-panoramico-estrella-50` | Domo Panorámico Estrella — 50m² | Sí | Modelo físico/constructivo de vivienda Espacios Plus (tienda/catálogo) |
| 11 | 81 | `espacios_plus` | `modelo_vivienda` | `mini-casa-bosque-42` | Mini Casa Bosque — 42m² | Sí | Modelo físico/constructivo de vivienda Espacios Plus (tienda/catálogo) |
| 12 | 87 | `espacios_plus` | `modelo_vivienda` | `mini-casa-movil-ruta-24` | Mini Casa Móvil Ruta — 24m² | Sí | Modelo físico/constructivo de vivienda Espacios Plus (tienda/catálogo) |
| 13 | 102 | `espacios_plus` | `producto` | `banco-almacenamiento-pie-cama` | Banco de almacenamiento pie de cama | Sí | Mobiliario físico / tienda Espacios Plus |
| 14 | 196 | `espacios_plus` | `producto` | `cabecera-con-nichos` | Cabecera con nichos | Sí | Mobiliario físico / tienda Espacios Plus |
| 15 | 110 | `espacios_plus` | `producto` | `cama-abatible-vertical` | Cama abatible vertical | Sí | Mobiliario físico / tienda Espacios Plus |
| 16 | 178 | `espacios_plus` | `producto` | `cama-alta-con-escritorio` | Cama alta con escritorio o closet debajo | Sí | Mobiliario físico / tienda Espacios Plus |
| 17 | 92 | `espacios_plus` | `producto` | `cama-montessori` | Cama Montessori | Sí | Mobiliario físico / tienda Espacios Plus |
| 18 | 167 | `espacios_plus` | `producto` | `cama-nido-o-con-baul` | Cama nido o con baúl | Sí | Mobiliario físico / tienda Espacios Plus |
| 19 | 103 | `espacios_plus` | `producto` | `carro-multifuncional-rodante` | Carro multifuncional rodante | Sí | Mobiliario físico / tienda Espacios Plus |
| 20 | 10 | `espacios_plus` | `producto` | `cerramiento-de-cocina` | Cerramiento de Cocina | Sí | Mobiliario físico / tienda Espacios Plus |
| 21 | 94 | `espacios_plus` | `producto` | `closet-modular` | Closet modular | Sí | Mobiliario físico / tienda Espacios Plus |
| 22 | 100 | `espacios_plus` | `producto` | `cocina-integral` | Cocina Integral | Sí | Mobiliario físico / tienda Espacios Plus |
| 23 | 173 | `espacios_plus` | `producto` | `escritorio-infantil-convertible` | Escritorio infantil convertible | Sí | Mobiliario físico / tienda Espacios Plus |
| 24 | 197 | `espacios_plus` | `producto` | `espacios-cabecera-con-nichos` | Cabecera con nichos | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `cabecera-con-nichos` |
| 25 | 179 | `espacios_plus` | `producto` | `espacios-cama-alta-con-escritorio` | Cama alta con escritorio o closet debajo | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `cama-alta-con-escritorio` |
| 26 | 168 | `espacios_plus` | `producto` | `espacios-cama-nido-o-con-baul` | Cama nido o con baúl | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `cama-nido-o-con-baul` |
| 27 | 184 | `espacios_plus` | `producto` | `espacios-mesa-auxiliar-apilable` | Mesa auxiliar apilable (nido) | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `mesa-auxiliar-apilable` |
| 28 | 175 | `espacios_plus` | `producto` | `espacios-mesa-auxiliar-de-cama` | Mesa auxiliar de cama regulable | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `mesa-auxiliar-de-cama` |
| 29 | 186 | `espacios_plus` | `producto` | `espacios-mesa-de-alas` | Mesa de alas | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `mesa-de-alas` |
| 30 | 188 | `espacios_plus` | `producto` | `espacios-mesa-deslizante-extraible` | Mesa deslizante o extraíble | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `mesa-deslizante-extraible` |
| 31 | 177 | `espacios_plus` | `producto` | `espacios-mueble-para-mascotas` | Mueble para mascotas integradas | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `mueble-para-mascotas` |
| 32 | 172 | `espacios_plus` | `producto` | `espacios-mueble-rincon-dificil` | Mueble para el rincón difícil | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `mueble-rincon-dificil` |
| 33 | 170 | `espacios_plus` | `producto` | `espacios-mueble-zona-de-ropas` | Mueble de zona de ropas | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `mueble-zona-de-ropas` |
| 34 | 166 | `espacios_plus` | `producto` | `espacios-recibidor-compacto` | Recibidor compacto | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `recibidor-compacto` |
| 35 | 195 | `espacios_plus` | `producto` | `espacios-repisa-de-escalera-apoyada` | Repisa de escalera apoyada | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `repisa-de-escalera-apoyada` |
| 36 | 193 | `espacios_plus` | `producto` | `espacios-repisa-de-riel-regulable` | Repisa de riel regulable | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `repisa-de-riel-regulable` |
| 37 | 182 | `espacios_plus` | `producto` | `espacios-soporte-vertical-bicicleta` | Soporte vertical de bicicleta | Sí | [POSIBLE DUPLICADO MOBILIARIO] Duplica slug `soporte-vertical-bicicleta` |
| 38 | 104 | `espacios_plus` | `producto` | `estacion-cafe-compacta` | Estación de café compacta | Sí | Mobiliario físico / tienda Espacios Plus |
| 39 | 105 | `espacios_plus` | `producto` | `estacion-trabajo-doble` | Estación de trabajo doble | Sí | Mobiliario físico / tienda Espacios Plus |
| 40 | 96 | `espacios_plus` | `producto` | `estanteria-acustica` | Estantería acústica | Sí | Mobiliario físico / tienda Espacios Plus |
| 41 | 95 | `espacios_plus` | `producto` | `estanteria-baja-modular-montessori` | Estantería Baja Modular | Sí | Mobiliario físico / tienda Espacios Plus |
| 42 | 90 | `espacios_plus` | `producto` | `estanteria-modular` | Estantería modular | Sí | Mobiliario físico / tienda Espacios Plus |
| 43 | 180 | `espacios_plus` | `producto` | `gabinete-sobre-el-sanitario` | Gabinete sobre el sanitario | Sí | Mobiliario físico / tienda Espacios Plus |
| 44 | 97 | `espacios_plus` | `producto` | `mesa-actividad-montessori` | Mesa de Actividad | Sí | Mobiliario físico / tienda Espacios Plus |
| 45 | 183 | `espacios_plus` | `producto` | `mesa-auxiliar-apilable` | Mesa auxiliar apilable (nido) | Sí | Mobiliario físico / tienda Espacios Plus |
| 46 | 174 | `espacios_plus` | `producto` | `mesa-auxiliar-de-cama` | Mesa auxiliar de cama regulable | Sí | Mobiliario físico / tienda Espacios Plus |
| 47 | 189 | `espacios_plus` | `producto` | `mesa-auxiliar-tipo-c` | Mesa auxiliar tipo C | Sí | Mobiliario físico / tienda Espacios Plus |
| 48 | 106 | `espacios_plus` | `producto` | `mesa-centro-elevable` | Mesa de centro elevable | Sí | Mobiliario físico / tienda Espacios Plus |
| 49 | 185 | `espacios_plus` | `producto` | `mesa-de-alas` | Mesa de alas | Sí | Mobiliario físico / tienda Espacios Plus |
| 50 | 187 | `espacios_plus` | `producto` | `mesa-deslizante-extraible` | Mesa deslizante o extraíble | Sí | Mobiliario físico / tienda Espacios Plus |
| 51 | 107 | `espacios_plus` | `producto` | `mesa-picnic-plegable-guadua` | Mesa picnic plegable en guadua | Sí | Mobiliario físico / tienda Espacios Plus |
| 52 | 91 | `espacios_plus` | `producto` | `mesa-plegable-o-abatible` | Mesa plegable o abatible | Sí | Mobiliario físico / tienda Espacios Plus |
| 53 | 101 | `espacios_plus` | `producto` | `mostrador-atencion-compacto` | Mostrador de atención compacto | Sí | Mobiliario físico / tienda Espacios Plus |
| 54 | 176 | `espacios_plus` | `producto` | `mueble-para-mascotas` | Mueble para mascotas integradas | Sí | Mobiliario físico / tienda Espacios Plus |
| 55 | 171 | `espacios_plus` | `producto` | `mueble-rincon-dificil` | Mueble para el rincón difícil | Sí | Mobiliario físico / tienda Espacios Plus |
| 56 | 99 | `espacios_plus` | `producto` | `mueble-tv-con-audio` | Mueble de TV con audio | Sí | Mobiliario físico / tienda Espacios Plus |
| 57 | 169 | `espacios_plus` | `producto` | `mueble-zona-de-ropas` | Mueble de zona de ropas | Sí | Mobiliario físico / tienda Espacios Plus |
| 58 | 108 | `espacios_plus` | `producto` | `organizador-bajo-lavamanos` | Organizador bajo lavamanos | Sí | Mobiliario físico / tienda Espacios Plus |
| 59 | 109 | `espacios_plus` | `producto` | `perchero-organizador-cocina` | Perchero organizador de cocina | Sí | Mobiliario físico / tienda Espacios Plus |
| 60 | 93 | `espacios_plus` | `producto` | `puerta-interior` | Puertas a medida | Sí | Mobiliario físico / tienda Espacios Plus |
| 61 | 165 | `espacios_plus` | `producto` | `recibidor-compacto` | Recibidor compacto | Sí | Mobiliario físico / tienda Espacios Plus |
| 62 | 194 | `espacios_plus` | `producto` | `repisa-de-escalera-apoyada` | Repisa de escalera apoyada | Sí | Mobiliario físico / tienda Espacios Plus |
| 63 | 192 | `espacios_plus` | `producto` | `repisa-de-riel-regulable` | Repisa de riel regulable | Sí | Mobiliario físico / tienda Espacios Plus |
| 64 | 198 | `espacios_plus` | `producto` | `repisa-escritorio-abatible` | Repisa-escritorio abatible | Sí | Mobiliario físico / tienda Espacios Plus |
| 65 | 191 | `espacios_plus` | `producto` | `repisa-esquinera` | Repisa esquinera | Sí | Mobiliario físico / tienda Espacios Plus |
| 66 | 190 | `espacios_plus` | `producto` | `repisa-flotante` | Repisa flotante | Sí | Mobiliario físico / tienda Espacios Plus |
| 67 | 181 | `espacios_plus` | `producto` | `soporte-vertical-bicicleta` | Soporte vertical de bicicleta | Sí | Mobiliario físico / tienda Espacios Plus |
| 68 | 98 | `espacios_plus` | `producto` | `torre-aprendizaje-montessori` | Torre de Aprendizaje | Sí | Mobiliario físico / tienda Espacios Plus |
| 69 | 9 | `espacios_plus` | `producto` | `valla-separadora` | Valla separadora de ambiente | Sí | Mobiliario físico / tienda Espacios Plus |
| 70 | 39 | `iwage_cafe` | `pedido_cafe` | `cafe-aromatica-guamo` | Aromática de flora nativa | Sí | Bebida/producto físico de tienda Café Iwagé |
| 71 | 37 | `iwage_cafe` | `pedido_cafe` | `cafe-aromatica-hierbabuena` | Aromática de flora nativa | Sí | Bebida/producto físico de tienda Café Iwagé |
| 72 | 38 | `iwage_cafe` | `pedido_cafe` | `cafe-aromatica-limoncillo` | Aromática de flora nativa | Sí | Bebida/producto físico de tienda Café Iwagé |
| 73 | 31 | `iwage_cafe` | `pedido_cafe` | `cafe-cafe-ambala-grande` | Café de origen Ambalá | Sí | Bebida/producto físico de tienda Café Iwagé |
| 74 | 30 | `iwage_cafe` | `pedido_cafe` | `cafe-cafe-ambala-mediano` | Café de origen Ambalá | Sí | Bebida/producto físico de tienda Café Iwagé |
| 75 | 29 | `iwage_cafe` | `pedido_cafe` | `cafe-cafe-ambala-pequeno` | Café de origen Ambalá | Sí | Bebida/producto físico de tienda Café Iwagé |
| 76 | 44 | `iwage_cafe` | `pedido_cafe` | `cafe-chocolate-12oz` | Chocolate de cacao local | Sí | Bebida/producto físico de tienda Café Iwagé |
| 77 | 43 | `iwage_cafe` | `pedido_cafe` | `cafe-chocolate-8oz` | Chocolate de cacao local | Sí | Bebida/producto físico de tienda Café Iwagé |
| 78 | 42 | `iwage_cafe` | `pedido_cafe` | `cafe-cold-brew-16oz` | Cold brew Ambalá | Sí | Bebida/producto físico de tienda Café Iwagé |
| 79 | 41 | `iwage_cafe` | `pedido_cafe` | `cafe-cold-brew-8oz` | Cold brew Ambalá | Sí | Bebida/producto físico de tienda Café Iwagé |
| 80 | 32 | `iwage_cafe` | `pedido_cafe` | `cafe-espresso-doble` | Espresso doble | Sí | Bebida/producto físico de tienda Café Iwagé |
| 81 | 36 | `iwage_cafe` | `pedido_cafe` | `cafe-latte-miel-12oz` | Latte de miel y canela | Sí | Bebida/producto físico de tienda Café Iwagé |
| 82 | 35 | `iwage_cafe` | `pedido_cafe` | `cafe-latte-miel-8oz` | Latte de miel y canela | Sí | Bebida/producto físico de tienda Café Iwagé |
| 83 | 34 | `iwage_cafe` | `pedido_cafe` | `cafe-miel-cafe-12oz` | Miel de Angelita con café | Sí | Bebida/producto físico de tienda Café Iwagé |
| 84 | 33 | `iwage_cafe` | `pedido_cafe` | `cafe-miel-cafe-8oz` | Miel de Angelita con café | Sí | Bebida/producto físico de tienda Café Iwagé |
| 85 | 45 | `iwage_cafe` | `pedido_cafe` | `cafe-queso-de-la-cumbre-con-arepa` | Queso de la Cumbre con arepa | Sí | Bebida/producto físico de tienda Café Iwagé |
| 86 | 40 | `iwage_cafe` | `pedido_cafe` | `cafe-te-de-guayaba-agria` | Té de guayaba agria | Sí | Bebida/producto físico de tienda Café Iwagé |
| 87 | 117 | `iwage_complementos` | `complemento` | `complemento-cafe-origen-llevar` | Café de origen para llevar | Sí | Bien físico complementario (producto tangible para llevar) |
| 88 | 116 | `iwage_complementos` | `complemento` | `complemento-mercado-artesanias` | Mercado de artesanías | Sí | Bien físico complementario (producto tangible para llevar) |
| 89 | 66 | `iwage_granja` | `producto` | `granja-canasta-hortalizas-temporada` | Canasta de hortalizas de temporada | Sí | Producto físico agropecuario de Tienda BioCorral/Granja |
| 90 | 68 | `iwage_granja` | `producto` | `granja-compost-madurado-bulto` | Compost madurado (bulto 40 kg) | Sí | Producto físico agropecuario de Tienda BioCorral/Granja |
| 91 | 65 | `iwage_granja` | `producto` | `granja-huevos-gallina-feliz-docena` | Huevos de gallina feliz (docena) | Sí | Producto físico agropecuario de Tienda BioCorral/Granja |
| 92 | 67 | `iwage_granja` | `producto` | `granja-plantulas-nativas` | Plántulas nativas | Sí | Producto físico agropecuario de Tienda BioCorral/Granja |
| 93 | 154 | `iwage_granja` | `producto` | `granja-zz-tmp3-050438-granja` | zz tmp3-050438 granja | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 94 | 159 | `iwage_granja` | `producto` | `granja-zz-tmp4-050608-granja` | zz tmp4-050608 granja | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 95 | 52 | `iwage_meliponas` | `producto` | `meliponas-alimentador-con-laberinto` | Alimentador con laberinto | Sí | Producto/insumo físico de Tienda Meliponas |
| 96 | 48 | `iwage_meliponas` | `producto` | `meliponas-caja-af-estandar` | Caja AF Mediana | Sí | Producto/insumo físico de Tienda Meliponas |
| 97 | 58 | `iwage_meliponas` | `producto` | `meliponas-caja-af-grande` | Caja AF Grande | Sí | Producto/insumo físico de Tienda Meliponas |
| 98 | 59 | `iwage_meliponas` | `producto` | `meliponas-caja-af-pequena` | Caja AF Pequeña | Sí | Producto/insumo físico de Tienda Meliponas |
| 99 | 60 | `iwage_meliponas` | `producto` | `meliponas-caja-inpa-grande` | Caja INPA Grande | Sí | Producto/insumo físico de Tienda Meliponas |
| 100 | 49 | `iwage_meliponas` | `producto` | `meliponas-caja-inpa-nogal-cafetero` | Caja INPA Mediana | Sí | Producto/insumo físico de Tienda Meliponas |
| 101 | 61 | `iwage_meliponas` | `producto` | `meliponas-caja-inpa-pequena` | Caja INPA Pequeña | Sí | Producto/insumo físico de Tienda Meliponas |
| 102 | 47 | `iwage_meliponas` | `producto` | `meliponas-casa-techada-pared` | Casa techada para pared | Sí | Producto/insumo físico de Tienda Meliponas |
| 103 | 46 | `iwage_meliponas` | `producto` | `meliponas-casa-techada-pedestal` | Casa techada en pedestal | Sí | Producto/insumo físico de Tienda Meliponas |
| 104 | 57 | `iwage_meliponas` | `producto` | `meliponas-kit-educativo-prae` | Kit Meliponas Educativo PRAE | Sí | Producto/insumo físico de Tienda Meliponas |
| 105 | 51 | `iwage_meliponas` | `producto` | `meliponas-kit-inicio-meliponicultor` | Kit Meliponas Inicio | Sí | Producto/insumo físico de Tienda Meliponas |
| 106 | 56 | `iwage_meliponas` | `producto` | `meliponas-kit-observacion` | Kit Meliponas Observación | Sí | Producto/insumo físico de Tienda Meliponas |
| 107 | 55 | `iwage_meliponas` | `producto` | `meliponas-miel-angelita-120ml-frasco` | Miel Angelita 120ml | Sí | Producto/insumo físico de Tienda Meliponas |
| 108 | 53 | `iwage_meliponas` | `producto` | `meliponas-miel-angelita-25ml-gotero` | Miel Angelita 25ml | Sí | Producto/insumo físico de Tienda Meliponas |
| 109 | 54 | `iwage_meliponas` | `producto` | `meliponas-miel-angelita-60ml-botella` | Miel Angelita 60ml | Sí | Producto/insumo físico de Tienda Meliponas |
| 110 | 50 | `iwage_meliponas` | `producto` | `meliponas-miel-con-propoleo-250ml` | Miel con propóleo 250ml | Sí | Producto/insumo físico de Tienda Meliponas |
| 111 | 62 | `iwage_meliponas` | `producto` | `meliponas-trampa-de-captura-reutilizable` | Trampa de captura reutilizable | Sí | Producto/insumo físico de Tienda Meliponas |
| 112 | 155 | `iwage_meliponas` | `producto` | `meliponas-zz-tmp3-050438-meli` | zz tmp3-050438 meli | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 113 | 160 | `iwage_meliponas` | `producto` | `meliponas-zz-tmp4-050608-meli` | zz tmp4-050608 meli | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 114 | 162 | `marca_personal` | `producto` | `mp-zz-pubdx-1` | zz pubdx | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 115 | 150 | `marca_personal` | `producto` | `mp-zz-pubtest-1` | zz pubtest | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 116 | 148 | `marca_personal` | `producto` | `mp-zz-tmp2-050052-mp` | zz tmp2-050052 mp | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 117 | 152 | `marca_personal` | `producto` | `mp-zz-tmp3-050438-mp` | zz tmp3-050438 mp | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 118 | 157 | `marca_personal` | `producto` | `mp-zz-tmp4-050608-mp` | zz tmp4-050608 mp | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |

### Grupo 2b — Servicios físicos (Tiendas / Reservas) (`32` registros — `clasificacion_ecosistema = servicio_fisico_tienda`)

| # | `id` | `origen` | `tipo` | `slug` | `nombre` | `activo` | `observación / higiene` |
|---:|---:|---|---|---|---|---:|---|
| 1 | 5 | `iwage_cafe` | `experiencia` | `visita-guiada-a-finca-cafetera` | Visita Guiada a Finca Cafetera | No | Experiencia turística presencial |
| 2 | 112 | `iwage_complementos` | `complemento` | `complemento-almuerzo-tipico-tolima` | Almuerzo típico del Tolima | Sí | Servicio presencial complementario de estancia/experiencia |
| 3 | 119 | `iwage_complementos` | `complemento` | `complemento-cabalgata-al-rio` | Cabalgata al río | Sí | Servicio presencial complementario de estancia/experiencia |
| 4 | 111 | `iwage_complementos` | `complemento` | `complemento-cena-campesina-tolimense` | Cena campesina tolimense | Sí | Servicio presencial complementario de estancia/experiencia |
| 5 | 113 | `iwage_complementos` | `complemento` | `complemento-desayuno-rural` | Desayuno rural | Sí | Servicio presencial complementario de estancia/experiencia |
| 6 | 114 | `iwage_complementos` | `complemento` | `complemento-fogata-con-cuenteria` | Fogata con cuentería | Sí | Servicio presencial complementario de estancia/experiencia |
| 7 | 120 | `iwage_complementos` | `complemento` | `complemento-senderismo-guiado` | Senderismo guiado | Sí | Servicio presencial complementario de estancia/experiencia |
| 8 | 115 | `iwage_complementos` | `complemento` | `complemento-show-musica-andina` | Show de música andina | Sí | Servicio presencial complementario de estancia/experiencia |
| 9 | 118 | `iwage_complementos` | `complemento` | `complemento-transporte-desde-ibague` | Transporte desde Ibagué | Sí | Servicio presencial complementario de estancia/experiencia |
| 10 | 200 | `iwage_gestion` | `propiedad_estancia` | `casa-bioclimatica-en-guamo` | Casa Bioclimática el Ensueño | Sí | Alojamiento / estancia física (Hospeda / Gestión) |
| 11 | 16 | `iwage_gestion` | `propiedad_estancia` | `casa-guamo-renta-corta` | Casa Bioclimática en Guamo | No | Alojamiento / estancia física (Hospeda / Gestión) |
| 12 | 202 | `iwage_gestion` | `propiedad_estancia` | `demo-finca-viva-ambala-coincidencias` | [DEMO] Finca viva Ambalá · alojamiento coincidente | No | [DEMO] Registro demostrativo |
| 13 | 19 | `iwage_gestion` | `propiedad_estancia` | `ecoretiro-ambala-operacion-turistica` | EcoRetiro Ambalá — Glamping & Experiencias | No | Alojamiento / estancia física (Hospeda / Gestión) |
| 14 | 17 | `iwage_gestion` | `propiedad_estancia` | `finca-el-carmen-productiva` | Finca El Carmen — Café y Aguacate | Sí | Alojamiento / estancia física (Hospeda / Gestión) |
| 15 | 201 | `iwage_gestion` | `propiedad_estancia` | `glamping-eco-retiro-ambala` | Glamping EcoRetiro Ambalá | Sí | Alojamiento / estancia física (Hospeda / Gestión) |
| 16 | 18 | `iwage_gestion` | `propiedad_estancia` | `villa-serena-segunda-residencia` | Villa Serena — Segunda Residencia Campestre | Sí | Alojamiento / estancia física (Hospeda / Gestión) |
| 17 | 64 | `iwage_granja` | `experiencia` | `granja-visita-guiada` | Visita guiada a la granja autosustentable | Sí | Experiencia turística presencial |
| 18 | 63 | `iwage_meliponas` | `polinizacion` | `servicio-polinizacion-meliponas` | Servicio de Polinización con Meliponas | Sí | Servicio físico en campo de polinización con colmenas |
| 19 | 14 | `iwage_naturaleza` | `experiencia` | `amanecer-en-el-bosque-de-niebla` | Amanecer en el Bosque de Niebla | Sí | Experiencia turística presencial |
| 20 | 15 | `iwage_naturaleza` | `experiencia` | `jardin-medicinal-y-saberes-de-montana` | Jardín Medicinal y Saberes de Montaña | Sí | Experiencia turística presencial |
| 21 | 231 | `iwage_naturaleza` | `paquete` | `fin-de-semana-la-palma` | Dos días en La Palma: jardín medicinal y bosque de niebla | Sí | Paquete presencial de naturaleza/ecoturismo |
| 22 | 8 | `iwage_naturaleza` | `paquete` | `paquete-ecoturismo-completo` | Paquete Ecoturismo Completo | No | Paquete presencial de naturaleza/ecoturismo |
| 23 | 147 | `iwage_naturaleza` | `paquete` | `zz-tmp2-050052-hook` | zz tmp2-050052 hook | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 24 | 151 | `iwage_naturaleza` | `paquete` | `zz-tmp3-050438-hook` | zz tmp3-050438 hook | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 25 | 156 | `iwage_naturaleza` | `paquete` | `zz-tmp4-050608-hook` | zz tmp4-050608 hook | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 26 | 161 | `iwage_naturaleza` | `paquete` | `zz-tmp5-upd` | zz tmp5 upd | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 27 | 232 | `iwage_tierras` | `propiedad_visita` | `visita-finca-el-porvenir-ibague-fa11d680` | Visita: Finca El Porvenir | Sí | Visita física a finca/predio en venta (Tierras) |
| 28 | 199 | `iwage_tierras` | `propiedad_visita` | `visita-finca-productiva-ambala-5-ha` | Visita: Finca productiva de 5 ha en Ambalá | Sí | Visita física a finca/predio en venta (Tierras) |
| 29 | 206 | `iwage_tierras` | `propiedad_visita` | `visita-predio-smoke-test-vap-ibague-1c8e3a8c` | Visita: Predio Smoke Test VAP | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 30 | 204 | `iwage_tierras` | `propiedad_visita` | `visita-predio-smoke-test-vap-ibague-8bb9df03` | Visita: Predio Smoke Test VAP | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 31 | 205 | `iwage_tierras` | `propiedad_visita` | `visita-predio-smoke-test-vap-ibague-b314f266` | Visita: Predio Smoke Test VAP | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 32 | 203 | `iwage_tierras` | `propiedad_visita` | `visita-predio-smoke-test-vap-ibague-cc6df3cb` | Visita: Predio Smoke Test VAP | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |

### Grupo 2c — Servicios técnicos pendientes de conectar a Formación (`24` registros — `clasificacion_ecosistema = servicio_tecnico_pendiente_formacion`)

| # | `id` | `origen` | `tipo` | `slug` | `nombre` | `activo` | `observación / higiene` |
|---:|---:|---|---|---|---|---:|---|
| 1 | 7 | `espacios_plus` | `consulta_gratuita` | `consulta-gratuita-de-sostenibilidad` | Consulta Gratuita de Sostenibilidad | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 2 | 69 | `espacios_plus` | `servicio` | `auditoria-bienestar-espacial` | Auditoría de Bienestar Espacial | No | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 3 | 75 | `espacios_plus` | `servicio` | `certificado-origen-trazabilidad` | Certificado de Origen y Trazabilidad | No | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 4 | 70 | `espacios_plus` | `servicio` | `diseno-biofilico-aplicado` | Diseño Biofílico Aplicado | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 5 | 71 | `espacios_plus` | `servicio` | `plan-evolucion-espacial` | Plan de Evolución Espacial | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 6 | 77 | `espacios_plus` | `servicio` | `plan-mantenimiento-preventivo` | Plan de Mantenimiento Preventivo | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 7 | 76 | `espacios_plus` | `servicio` | `programa-segunda-vida` | Programa de Segunda Vida | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 8 | 72 | `espacios_plus` | `servicio` | `reconfiguracion-modular` | Reconfiguración Modular | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 9 | 73 | `espacios_plus` | `servicio` | `sesion-codiseno-3d` | Sesión de Co-Diseño 3D | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 10 | 78 | `espacios_plus` | `servicio` | `vision-3d-fotorrealista` | Visión 3D Fotorrealista | No | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 11 | 74 | `espacios_plus` | `servicio` | `workshop-personalizacion` | Workshop de Personalización | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 12 | 149 | `espacios_plus` | `servicio` | `zz-tmp2-050052-es` | zz tmp2-050052 es | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 13 | 153 | `espacios_plus` | `servicio` | `zz-tmp3-050438-es` | zz tmp3-050438 es | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 14 | 158 | `espacios_plus` | `servicio` | `zz-tmp4-050608-es` | zz tmp4-050608 es | No | [PRUEBA/SMOKE] Candidato a limpieza/desactivación |
| 15 | 6 | `iwage_meliponas` | `taller` | `taller-de-apicultura-sostenible` | Taller de Apicultura Sostenible | No | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 16 | 20 | `marca_personal` | `servicio` | `consultoria-sostenibilidad` | Accede a Financiamiento y Créditos Verdes | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 17 | 21 | `marca_personal` | `servicio` | `diagnostico-express-automatizacion` | Diagnóstico Exprés de Automatización (Exploración) | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 18 | 22 | `marca_personal` | `servicio` | `diseno-carpinteria-espacios` | Maximiza la Rentabilidad de tus Espacios (Optimización y Mobiliario) | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 19 | 23 | `marca_personal` | `servicio` | `estrategia-geo-seo` | Posiciona tu Marca en Motores de IA (Estrategia GEO/SEO) | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 20 | 24 | `marca_personal` | `servicio` | `sistemas-monitoreo-esg` | Mide y Certifica tu Impacto Ambiental (Sistemas y Monitoreo ESG) | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 21 | 25 | `marca_personal` | `servicio` | `soberania-operativa` | Soberanía Operativa (Sistema Completo + Acompañamiento) | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 22 | 26 | `marca_personal` | `servicio` | `soluciones-operativas` | Recupera el Control y tus Ventas (Soluciones Operativas) | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 23 | 28 | `marca_personal` | `servicio` | `transformacion-operativa-ia` | Transformación Operativa con IA (Implementación) | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |
| 24 | 27 | `marca_personal` | `servicio` | `viabilidad-proyectos-neorurales` | Estructura y Blinda tu Proyecto Neo-Rural (Viabilidad y Formulación) | Sí | Servicio técnico / asesoría / taller sin ficha ni derecho en Formación (formalizar bajo ADR-009 antes de usar en rutas) |

---

## Parte D — Hallazgos de higiene y mapa para piloto "Implementar mi meliponario"

### 1. Posibles duplicados en mobiliario `espacios_plus` (`espacios-*` vs sin prefijo)

| ID prefijado | Slug prefijado | ID sin prefijo | Slug base | Nombre |
|---:|---|---:|---|---|
| 197 | `espacios-cabecera-con-nichos` | 196 | `cabecera-con-nichos` | Cabecera con nichos |
| 179 | `espacios-cama-alta-con-escritorio` | 178 | `cama-alta-con-escritorio` | Cama alta con escritorio o closet debajo |
| 168 | `espacios-cama-nido-o-con-baul` | 167 | `cama-nido-o-con-baul` | Cama nido o con baúl |
| 184 | `espacios-mesa-auxiliar-apilable` | 183 | `mesa-auxiliar-apilable` | Mesa auxiliar apilable (nido) |
| 175 | `espacios-mesa-auxiliar-de-cama` | 174 | `mesa-auxiliar-de-cama` | Mesa auxiliar de cama regulable |
| 186 | `espacios-mesa-de-alas` | 185 | `mesa-de-alas` | Mesa de alas |
| 188 | `espacios-mesa-deslizante-extraible` | 187 | `mesa-deslizante-extraible` | Mesa deslizante o extraíble |
| 177 | `espacios-mueble-para-mascotas` | 176 | `mueble-para-mascotas` | Mueble para mascotas integradas |
| 172 | `espacios-mueble-rincon-dificil` | 171 | `mueble-rincon-dificil` | Mueble para el rincón difícil |
| 170 | `espacios-mueble-zona-de-ropas` | 169 | `mueble-zona-de-ropas` | Mueble de zona de ropas |
| 166 | `espacios-recibidor-compacto` | 165 | `recibidor-compacto` | Recibidor compacto |
| 195 | `espacios-repisa-de-escalera-apoyada` | 194 | `repisa-de-escalera-apoyada` | Repisa de escalera apoyada |
| 193 | `espacios-repisa-de-riel-regulable` | 192 | `repisa-de-riel-regulable` | Repisa de riel regulable |
| 182 | `espacios-soporte-vertical-bicicleta` | 181 | `soporte-vertical-bicicleta` | Soporte vertical de bicicleta |

### 2. Piezas reales ya disponibles hoy para la ruta piloto "Implementar mi meliponario"

Sin crear todavía nuevos recursos, el inventario actual ya aporta las siguientes piezas verificadas:

| Sistema / Origen | Grupo / Tipo | Slug actual | Título / Nombre |
|---|---|---|---|
| `app_formacion` | `guia` (`recurso_interno`) | `meli-prae-educativo-escolar` | Guía PRAE: Diseño de Meliponarios Escolares y Polinización Nativa |
| `app_formacion` | `curso` (`recurso_interno`) | `meli-trazabilidad-cosecha-miel` | Curso de Cosecha Higiénica y Trazabilidad de Miel de Angelita |
| `app_formacion` | `taller` (`recurso_interno`) | `taller-meliponicultura-basica` | Meliponicultura básica: tu primera colmena sin aguijón |
| `app_reservas` (`iwage_meliponas`) | `servicio_fisico_tienda` (`polinizacion`) | `servicio-polinizacion-meliponas` | Servicio de Polinización con Meliponas |
| `app_reservas` (`iwage_meliponas`) | `asociado_formacion` (`producto`) | `frm-meli-trazabilidad-cosecha-miel` | Curso de Cosecha Higiénica y Trazabilidad de Miel de Angelita |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-alimentador-con-laberinto` | Alimentador con laberinto |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-caja-af-estandar` | Caja AF Mediana |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-caja-af-grande` | Caja AF Grande |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-caja-af-pequena` | Caja AF Pequeña |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-caja-inpa-grande` | Caja INPA Grande |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-caja-inpa-nogal-cafetero` | Caja INPA Mediana |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-caja-inpa-pequena` | Caja INPA Pequeña |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-casa-techada-pared` | Casa techada para pared |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-casa-techada-pedestal` | Casa techada en pedestal |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-kit-educativo-prae` | Kit Meliponas Educativo PRAE |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-kit-inicio-meliponicultor` | Kit Meliponas Inicio |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-kit-observacion` | Kit Meliponas Observación |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-miel-angelita-120ml-frasco` | Miel Angelita 120ml |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-miel-angelita-25ml-gotero` | Miel Angelita 25ml |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-miel-angelita-60ml-botella` | Miel Angelita 60ml |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-miel-con-propoleo-250ml` | Miel con propóleo 250ml |
| `app_reservas` (`iwage_meliponas`) | `bien_fisico_tienda` (`producto`) | `meliponas-trampa-de-captura-reutilizable` | Trampa de captura reutilizable |
| `app_reservas` (`iwage_meliponas`) | `servicio_tecnico_pendiente_formacion` (`taller`) | `taller-de-apicultura-sostenible` | Taller de Apicultura Sostenible |

### 3. Decisiones puntuales sugeridas antes de ejecutar el backfill

1. **Limpieza de registros de prueba/smoke/demo:** confirmar si los `22` registros `zz-*` / `test-*` / `smoke-test` (y opcionalmente el registro `demo-finca-viva-ambala-coincidencias`) se marcan `activo = false` / `estado_publicacion = pausado` antes o durante el backfill.
2. **Consolidación de descargables legados (`Grupo 1`):** confirmar qué hacer con los `14` descargables de `espaciosplus.com/catalogo-descargable` y los `9` descargables de `camilosalazar.co/es/recursos/*` (ahora que ya existen sus contrapartes `ep-*` y `frm-mp-*` en `app_formacion`), para evitar doble oferta en catálogo.
3. **`hosp-estandar-operacion-turistica-rural` en `app_formacion`:** confirmar si se reclasifica como `curso` (por tener `programa_aprendizaje` activo) o si se migra su contenido a `protocolo`.
4. **Priorización de formalización del Grupo 2c:** decidir cuáles de los servicios de `marca_personal/servicio`, `espacios_plus/servicio` o `taller-de-apicultura-sostenible` (id `6`) se convertirán primero en `acompanamiento` o `taller` dentro de `app_formacion`.
