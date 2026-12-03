# Inventario de Activos Digitales Pendientes — Frente Paralelo de Producción (v0.2.1 — KH-00R.1)

**Hallazgo crítico de KH-00:** En `formacion.files` existen **0 archivos**, en `components_leccion_recurso_descargables` **0 filas** y `/app/private-files` está **vacío**. Este frente paralelo normaliza la producción y recuperación de los activos reales siguiendo `AJ-06` (`release_readiness`) y `AJ-12` (ficha estándar de 22 campos sin doble conteo).

---

## 1. Reconciliación Sin Doble Conteo del Catálogo (`43` Registros Originales)

| Grupo en inventario (`formacion.programas`) | Cantidad exacta | Distribución en Olas | Observación |
|---|---:|---|---|
| **Descargables históricos `espacios_plus` (`guia_kit`)** | **14** | **1** en Ola 0 (`ep-guia-acabados-barnizado`) + **7** pagos en Ola 1 + **6** gratuitos en Ola 2 | Ninguno se contabiliza dos veces |
| **Descargables históricos `marca_personal` (`guia_kit`)** | **9** | **8** pagos en Ola 1 + **1** duplicado en Ola 2 (`mp-5-principios-*`, sujeto a `D-01`) | Si `D-01` consolida a `42` canónicos, se preservan las `43` correspondencias originales |
| **Programas/Protocolos/Talleres Iwagé & IwaGranja** | **20** | **1** en Ola 0 (`tierras-protocolo-vap-propietarios`) + **19** en Ola 3 | Incluye `9` IwaGranja, `2` Café, `2` Meliponas, `2` Hospeda, `2` Naturaleza, `1` Granja, `1` Tierras restante (+1 en Ola 0) |
| **Total reconciliado** | **43** | **2** (Ola 0) + **15** (Ola 1) + **7** (Ola 2) + **19** (Ola 3) = **43** | **Cero duplicación de conteo** |

### 1.1 Separación de Entidades en la Cadena de Producción (`AJ-12`)
- **Fuente original del conocimiento** (bitácoras `iwage`, experimentos, proyectos, repositorios) -> permanece en su sistema especializado.
- **Recurso publicable** (`KnowledgeResource`) -> gestionado en `formacion_strapi` (sujeto a `D-02`).
- **Versión distribuible** (`ResourceVersion`) -> semver inmutable con `changelog`.
- **Activos entregables** (`KnowledgeAsset`) -> binarios privados bajo `/app/private-files/recursos/` con `sha256`.
- **Oferta comercial** (`CommercialOffer`) -> precio, licencia, `version_scope` y `release_readiness`.

---

## 2. Ficha Estándar de Producción (22 Campos Mínimos, `AJ-12`)

Toda entrega en las Olas 0–3 debe diligenciar esta ficha antes de pasar a estado `publicado` y cumplir `release_readiness`:

1. `recurso_id` (ID/documentId) · 2. `slug` · 3. `marca_productora` · 4. `autor_responsable` · 5. `proposito` · 6. `audiencia` · 7. `fuente_original` · 8. `proyecto_experimento_ref` · 9. `madurez_tecnica` (`experimental|preliminar|revisado|validado|consolidado`) · 10. `entregables_obligatorios` · 11. `entregables_complementarios` · 12. `formatos` · 13. `dependencias` · 14. `instrucciones_uso` · 15. `criterios_revision_tecnica` · 16. `licencia_tipo` · 17. `version_semver` · 18. `politica_actualizaciones` (`version_scope`) · 19. `oferta_comercial` · 20. **`estado_produccion`** (`identificado`, `en_recuperacion`, `en_produccion`, `en_revision_tecnica`, `en_revision_editorial`, `preparado`, `publicado`, `en_actualizacion`, `retirado`) · 21. `evidencia_validacion` (`sha256`, prueba de apertura) · 22. `bloqueadores`.

---

## 3. Ola 0 — Activos del Piloto Vertical (Requeridos para `Gate Entrada KH-04`)

*Nota:* Su ausencia no bloquea el desarrollo de contratos genéricos en `KH-03`, pero sí bloquea `KH-04`.

| # | Slug | Marca | Precio COP | Tipo TO-BE | Entregable obligatorio | Licencia | Estado producción | Bloqueador actual |
|---:|---|---|---:|---|---|---|---|---|
| 1 | `tierras-protocolo-vap-propietarios` | `iwage_tierras` | Gratis | `protocolo` | PDF Protocolo VAP (`v1.0.0` + revisión `v1.1.0` para prueba de versiones `CA-9`) | `abierta_cc_by_nc_sa` *(propuesta)* | `identificado` | Falta entrega de PDF real por `iwage_tierras` |
| 2 | `ep-guia-acabados-barnizado` | `espacios_plus` | 25.000 | `guia` | PDF Guía técnica de acabados y barnizado (`v1.0.0` + `v1.1.0` para `CA-9`) | `uso_personal_no_redistribuible` | `identificado` | Falta entrega de PDF real por `espacios_plus` |

---

## 4. Ola 1 — Recursos Descargables Pagos Prioritarios (15 registros)

| # | Slug | Marca | Precio COP | Tipo TO-BE | Formatos esperados | Licencia propuesta | Estado producción |
|---:|---|---|---:|---|---|---|---|
| 1 | `ep-guia-mobiliario-inteligente-domotica` | `espacios_plus` | 35.000 | `guia` | `.pdf` | `uso_personal_no_redistribuible` | `identificado` |
| 2 | `ep-plano-cama-abatible-vertical` | `espacios_plus` | 55.000 | `plano` | `.pdf` + `.dxf` | `uso_comercial_proyecto` | `identificado` |
| 3 | `ep-plano-cocina-integral-compacta` | `espacios_plus` | 65.000 | `plano` | `.pdf` + `.dxf` | `uso_comercial_proyecto` | `identificado` |
| 4 | `ep-plano-domo-geodesico-28` | `espacios_plus` | 150.000 | `plano` | `.zip` (`.pdf`+`.dxf`+despiece) | `uso_comercial_proyecto` | `identificado` |
| 5 | `ep-plano-mini-casa-bosque-32` | `espacios_plus` | 120.000 | `plano` | `.zip` (`.pdf`+`.dxf`+despiece) | `uso_comercial_proyecto` | `identificado` |
| 6 | `ep-plantilla-organizador-entrada` | `espacios_plus` | 30.000 | `formato` | `.pdf` + `.dxf` | `uso_comercial_proyecto` | `identificado` |
| 7 | `ep-plantilla-sofa-modular` | `espacios_plus` | 45.000 | `formato` | `.pdf` + `.dxf` | `uso_comercial_proyecto` | `identificado` |
| 8 | `mp-boilerplate-jardin-digital-grafo` | `marca_personal` | 200.000 | `kit_tecnico` | `.zip` (código + guía) | `uso_comercial_proyecto` | `identificado` |
| 9 | `mp-expediente-regulatorio-blueprint-nsr10` | `marca_personal` | 120.000 | `protocolo` | `.zip` / `.pdf` | `uso_comercial_proyecto` | `identificado` |
| 10 | `mp-kit-edge-computing-rural-esp32` | `marca_personal` | 75.000 | `kit_tecnico` | `.zip` (YAML + esquemas + `.pdf`) | `uso_comercial_proyecto` | `identificado` |
| 11 | `mp-modelo-financiero-granja-rural` | `marca_personal` | 95.000 | `formato` | `.xlsx` + `.pdf` | `uso_personal_no_redistribuible` | `identificado` |
| 12 | `mp-pack-planos-mobiliario-airbnb` | `marca_personal` | 150.000 | `plano` | `.zip` (`.pdf`+`.dxf`) | `uso_comercial_proyecto` | `identificado` |
| 13 | `mp-planos-mueble-multifuncional` | `marca_personal` | 50.000 | `plano` | `.pdf` + `.dxf` | `uso_comercial_proyecto` | `identificado` |
| 14 | `mp-principios-tecnologia-consciente` | `marca_personal` | 10.000 | `guia` | `.pdf` / `.epub` | `uso_personal_no_redistribuible` | `identificado` *(sujeto a D-01)* |
| 15 | `mp-starter-kit-stack-soberano-router-llm` | `marca_personal` | 85.000 | `kit_tecnico` | `.zip` (configs + `.pdf`) | `uso_comercial_proyecto` | `identificado` |

---

## 5. Ola 2 — Recursos Gratuitos Descargables (7 registros: 6 Espacios Plus + 1 duplicado)

| # | Slug | Marca | Tipo TO-BE | Formatos esperados | Licencia propuesta | Estado / Nota |
|---:|---|---|---|---|---|---|
| 1 | `ep-10-errores-al-amoblar-tu-apartamento-pequeno` | `espacios_plus` | `guia` | `.pdf` | `abierta_cc_by_nc_sa` | `identificado` |
| 2 | `ep-checklist-antes-cotizar` | `espacios_plus` | `formato` | `.pdf` / `.xlsx` | `abierta_cc_by` | `identificado` |
| 3 | `ep-guia-diagnostico-espacio` | `espacios_plus` | `guia` | `.pdf` | `abierta_cc_by_nc_sa` | `identificado` |
| 4 | `ep-guia-materiales-cocinas` | `espacios_plus` | `guia` | `.pdf` | `abierta_cc_by_nc_sa` | `identificado` |
| 5 | `ep-plantilla-presupuesto-proyecto` | `espacios_plus` | `formato` | `.xlsx` / `.pdf` | `abierta_cc_by` | `identificado` |
| 6 | `ep-que-priorizar-en-tu-primer-apartamento` | `espacios_plus` | `guia` | `.pdf` | `abierta_cc_by_nc_sa` | `identificado` |
| 7 | `mp-5-principios-tecnologia-consciente` | `marca_personal` | *(D-01)* | `.pdf` o consolidar | — | Bloqueado por decisión `D-01` |

---

## 6. Ola 3 — Activos Complementarios y Conciliación Horaria (19 registros restantes)

*(Excluye `tierras-protocolo-vap-propietarios` que ya figura en Ola 0).*  
Todos los programas certificables deben pasar por la resolución de **`D-06`** (Gate de Certificación) antes de emitir o comercializar certificados con carga horaria:
- **Talleres presenciales (3):** `taller-meliponicultura-basica` (`14h` vs `345 min`), `cafe-cata-calibracion-taza` (`4h` vs `45 min`), `nat-diseno-experiencias-bosque-niebla` (`6h` vs `45 min`) -> documentar práctica presencial + fichas PDF.
- **Cursos pagos asíncronos (3):** `hosp-modelo-renta-corta-finca` (`5h` vs `55 min`), `meli-trazabilidad-cosecha-miel` (`4h` vs `60 min`), `tierras-debida-diligencia-compra-rural` (`6h` vs `60 min`) -> incorporar formatos/ejercicios o ajustar horas (`D-06`).
- **Escuela IwaGranja + 8 rutas (`9`):** `escuela-operacion-iwagranja` (`8h` vs `36 min`) y 8 `iwg-ruta-*` (`1h` vs `3–6 min`) -> unificar lecciones canónicas en `KH-05` y definir horas de práctica aplicada (`D-06`).
- **Guías/Rutas gratuitas restantes (`4`):** `cafe-metodos-extraccion-origen` (`2h` vs `35 min`), `hosp-estandar-operacion-turistica-rural` (`3h` vs `45 min`), `meli-prae-educativo-escolar` (`2h` vs `45 min`), `nat-anfitrion-turismo-regenerativo` (`3h` vs `45 min`).

*Regla de comercialización (`AJ-06`):* mientras cualquier recurso de Olas 1–3 no alcance estado `preparado` / `publicado` y supere `release_readiness`, su ficha pública permanece informativa (*Próximamente* / *En preparación* / *Temporalmente no disponible*), sin permitir compra ni descarga falsa.
