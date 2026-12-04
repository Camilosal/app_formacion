# 03 — Taxonomía del Conocimiento y Modelo de Misiones Vivas (`KH-PED-01`)

> [!IMPORTANT]
> **Estado:** `Propuesto — pendiente de aprobación` (cubre **Actividades 2 y 3**).  
> **Invariante arquitectónica:** Preserva estrictamente las **6 colecciones aditivas** y las **11 colecciones existentes** de [`../kh-00/PLAN-MAESTRO.md`](../kh-00/PLAN-MAESTRO.md) (`AJ-01`). **No se crea ninguna colección nueva en Strapi durante `KH-PED-01` ni en `KH-01`.**

---

## 1. Taxonomía del Conocimiento Evaluada para `KH-02` (`Actividad 2`)

Para convertir el catálogo en un sistema orientado a problemas reales sin romper el backfill de 43 registros ni crear entidades paralelas, se evalúa incorporar **cinco atributos ligeros, opcionales y retrocompatibles** en `recurso-conocimiento` dentro de `KH-02` (sujetos a aprobación explícita **`D-PED-02`** antes de `Gate Entrada KH-02`):

| Atributo propuesto en `recurso-conocimiento` | Tipo Strapi recomendado | Valores / estructura canónica | Propósito pedagógico y de descubrimiento |
|---|---|---|---|
| `momentos_necesidad` | `json` *(array controlado de strings)* | Subconjunto de `["nuevo", "mas", "aplicar", "cambiar", "resolver"]` | Separa en UI las rutas formativas (`nuevo`, `mas`) de las ayudas inmediatas de desempeño (`aplicar`, `cambiar`, `resolver`). |
| `contextos_uso` | `json` *(array controlado de strings)* | Subconjunto de `["campo", "taller", "hogar_espacio", "oficina_gestion", "aula_digital", "visita_fisica"]` | Filtra recursos según el entorno físico real donde se aplican (finca, taller de madera, apartamento, oficina). |
| `objetivos_aplicacion_json` | `json` *(lista corta `1–3` ítems)* | `[{ "accionObservable": "...", "barreraPrincipal": "conocimiento|habilidad|entorno|motivacion" }]` | Materializa el *Action Mapping*: declara qué conducta real habilita el recurso en la práctica. |
| `competencias_tags_json` | `json` *(etiquetas estructuradas en `KH-02`)* | `[{ "codigo": "COMP-...", "nombre": "...", "nivelEsperado": "basico|solido|avanzado" }]` | Permite enlazar recursos con capacidades desde `KH-02`; en `KH-05` puede evolucionar a relación normalizada si se aprueba `D-06`. |
| `modalidad_ayuda_inmediata` | `enumeration` *(nullable / default `no_aplica`)* | `ficha_visual`, `checklist_interactivo`, `microvideo_90s`, `guia_diagnostico`, `consulta_whatsapp`, `qr_estacion`, `no_aplica` | Identifica el formato de desempeño rápido (*Apply/Change/Solve*) para acceso en 2 toques o QR físico. |

### Reglas de Compatibilidad con el Backfill y el Marketplace
1. **Valores por defecto seguros en migración `KH-02`:** los 23 `guia_kit` existentes (`14` `espacios_plus` + `9` `marca_personal`) se mapean por defecto con `momentos_necesidad = ["aplicar", "resolver"]`, mientras talleres/cursos/rutas asumen `["nuevo", "mas"]` sin bloquear el script idempotente de 43 registros.
2. **Prohibido campo de estilo VAK:** la taxonomía jamás incluye atributos de "estilo visual/auditivo/kinestésico".
3. **Preservación de la compra unitaria:** cualquier recurso etiquetado para Misiones Vivas sigue publicándose y vendiéndose por separado en `/explorar` y `/p/[slug]` mediante su `oferta-comercial`.

---

## 2. Reconciliación del Modelo de Misiones Vivas sin Entidades Redundantes (`Actividad 3`)

Una **Misión Viva** no es una colección separada que duplique `programa` o `edicion-cohorte`. Arquitectónicamente, se define como una **composición pedagógica** articulada sobre `recurso-conocimiento` (`tipo_recurso = "programa_ruta"` o `"taller"` / programa modular), `relacion-recurso` y las colecciones operativas existentes de aula y cohortes:

```mermaid
flowchart TD
    RK["recurso-conocimiento (Misión Viva / programa_ruta)"] -->|"relacion-recurso (part_of / requires / complements)"| REC["Recursos Reutilizables (guia, protocolo, plano, formato, microleccion)"]
    RK -->|"1:1 opcional (enlace existente)"| PRG["programa (estructura modular)"]
    PRG --> MOD["modulo (Semanas / Bloques ABR)"]
    MOD --> LEC["leccion + campo-10-pasos (Pre-Lab, Reto, EMT)"]
    PRG --> ED["edicion-cohorte (Cohorte 12-25 personas + facilitador)"]
    AC["concesion-acceso (AccessGrant)"] -->|"N:1 opcional (AJ-02)"| MAT["matricula (qr_token + equipo en metadata)"]
    ED --> MAT
    MAT --> PROG["progreso-leccion (avance + checklist + quiz espaciado)"]
    MAT --> ENT["entrega-practica (hitos, EMT, rúbrica 4 niveles, privacidad privada_titular)"]
    MAT --> CERT["certificado (PDF+QR hoy / Open Badges 3.0 futuro)"]
```

### 2.1 Tabla de Reconciliación Exacta de los 13 Elementos de una Misión Viva

| # | Elemento de la Misión Viva | Entidad Strapi / Campo asignado | Estado actual y evolución requerida |
|---|---|---|---|
| 1 | **Retos reales** | `recurso-conocimiento` (`objetivos_aplicacion_json`) + `programa.descripcion` + `leccion.campo-10-pasos.block1_field_question` | Existente parcialmente (`campo-10-pasos`); formalización editorial inmediata y plantilla en `KH-05`. |
| 2 | **Competencias** | `recurso-conocimiento.competencias_tags_json` (`KH-02`) + conciliación en `KH-05` (`reglas_certificado_json` / catálogo `KH-05`) | Nueva capacidad ligera; sin colección separada antes de `KH-05`. |
| 3 | **Recursos reutilizables** | `recurso-conocimiento` + `activo-conocimiento` enlazados vía `relacion-recurso` (`requires`, `complements`, `part_of`, `used_in`) | Ya previsto en el núcleo de **6 colecciones (`KH-02`)**; elimina duplicación actual de 8 rutas BioCorral en `KH-05`. |
| 4 | **Diagnósticos iniciales (*Pre-Lab*)** | `leccion` de Semana 0 con `leccion.quiz` + `progreso-leccion.puntaje_quiz` y `checklist_marcado_json` | Reutiliza `leccion.quiz` (ya existente en 5 lecciones) + regla editorial sin VAK; compuerta a cohorte en `KH-06`. |
| 5 | **Actividades y prácticas** | `leccion` + `leccion.checklist` + `leccion.campo-10-pasos` + `entrega-practica.origen` (`aula|iwagranja_app|presencial`) | Existente y reutilizable; generalizar `campo-10-pasos` más allá de avicultura en `KH-05`. |
| 6 | **Ediciones y cohortes** | `edicion-cohorte` (`codigo`, `fecha_inicio`, `fecha_fin`, `cupo_maximo`, `ubicacion_o_url`, `estado`) + `app_reservas` | Existente y reutilizable (`KH-06` amplía `tipo_evento` para talleres/eventos sin curso). |
| 7 | **Hitos de misión** | `modulo` (`orden`, semanas/sprints 0..4) + reglas JSON en `programa.reglas_certificado_json` | Reutiliza `modulo` sin crear entidad `hito` separada en Strapi; `KH-08` añade hitos personales en `proyecto-usuario`. |
| 8 | **Entregables** | `leccion.campo-10-pasos.block6_practice_task` + `entrega-practica` (`evidencia_texto`, `archivo`, `external_practice_ref`) | Existente (`entrega-practica`); archivos protegidos en `/app/private-files/evidencias/` desde `KH-01.3`. |
| 9 | **Facilitadores / Mediadores** | `edicion-cohorte.instructor_nombre` (hoy texto) -> extensión a relación de operador con alcance de marca en `KH-05`/`KH-07` | Existente en texto; extensión controlada en `KH-05`/`KH-07` (`AJ-10`: solo ve entregas de su marca/edición). |
| 10 | **Equipos (3–4 personas)** | `matricula.metadata` (`{ "equipo_codigo": "...", "rol_rotativo": "..." }`) en V2; normalizable en `KH-08` | Cero tablas nuevas en V1/V2; previene *social loafing* con grupos pequeños. |
| 11 | **Rúbricas (4 niveles)** | Extensión propuesta en `entrega-practica` (`rubrica_evaluacion_json` + `metadata`) y `programa.reglas_certificado_json` en `KH-05` | Nueva capacidad en `KH-05`; en Piloto 1 se registra en ficha estructurada / JSON sin romper esquemas. |
| 12 | **Evidencias (privadas por defecto)** | `entrega-practica` (`privacidad = privada_titular` por defecto, `compartible_anonimizada`, `publicable_autorizada`) | Invariante `AJ-10` en `KH-01.3`/`KH-03`; portafolio abierto en `KH-08` requiere consentimiento explícito revocable. |
| 13 | **Seguimiento de transferencia (30/60/90 días)** | `entrega-practica` posterior al cierre (`origen = campo/seguimiento`) + automatización no crítica en `n8n`/WhatsApp | Hipótesis experimental validada en Piloto 1 antes de modelar eventos longitudinales en `KH-08`. |

---

## 3. Estructura Operativa de una Misión Viva (Ciclo de 4–5 Semanas + 90 Días)

Para cohortes de **12 a 25 participantes** (óptimo pedagógico y de facilitación; grupos de trabajo de **3–4 personas**):

| Etapa | Duración / Ventana | Flujo pedagógico | Mecánica contra abandono y *free-riding* |
|---|---|---|---|
| **Semana 0 — Diagnóstico y Pre-Lab** | 60–90 min (móvil, asíncrono) | Diagnóstico de saberes previos y habilidades digitales (cero VAK) + micro-módulo conceptual + chequeo de seguridad física. | Opera como compuerta (modelo Ruta N + Labster) para habilitar asistencia al taller/granja con lenguaje común y menos desperdicio. |
| **Semanas 1 a 3 — Sprints Phygital + EMT** | 3 sprints semanales (presencial + digital) | Reto situado (*problem-first*) -> práctica encarnada en campo/taller -> registro obligatorio de al menos 1 error real diagnosticado (EMT) -> micro-cápsula teórica *just-in-time*. | *Check-in* corto y *Sprint Demo* semanal entre pares (modelo Laboratoria); alertas tempranas al mediador tras **10 días sin actividad** (muy antes del umbral crítico de 28 días). |
| **Semana 4 — Prototipo abierto y doble bucle** | Cierre de cohorte | Entrega de artefacto verificable en el mundo real documentado con fotos/checklist/BOM ligero y revisión de pares por rúbrica de 4 niveles. | **Expositor aleatorio** del equipo + autoevaluación y coevaluación por categorías + reflexión individual obligatoria (*¿por qué elegimos esta ruta y qué supuesto cambió?*). |
| **Días 30, 60 y 90 — Transferencia (*Tier 7*)** | Post-cohorte (configurable) | Micro-retos de recuperación espaciada por WhatsApp (3 min, días 7/21/30) + clínica de obstáculos día 30 + evidencia de uso real días 60/90. | Verifica *Required Drivers* (ayudas QR usadas, soporte de pares, barreras físicas) triangulando autorreporte con foto o verificación externa. |

---

## 4. Grafo de Misiones Acotado y Conservación de Derechos Comerciales

1. **Regla École 42 contra parálisis de elección:** el futuro mapa de aprendizaje sobre `relacion-recurso` (`requires`, `complements`, `part_of`) **nunca** despliega 20–40 rutas simultáneas al estudiante; muestra únicamente **1 a 3 siguientes pasos recomendados** según el diagnóstico inicial o recursos ya adquiridos en `/mi-aprendizaje`.
2. **Coexistencia comercial total:** si un usuario compra únicamente un plano o guía descargable (`oferta-comercial`) sin inscribirse a una cohorte, su `concesion-acceso` (`AccessGrant`) permanece autónoma (`matricula = null`). Si posteriormente adquiere la Misión Viva que reutiliza esa guía, su `matricula` se respalda por las concesiones `N:1` sin cobrarle dos veces por el mismo activo si así lo define el paquete comercial en `app_reservas`.
