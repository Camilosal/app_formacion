/**
 * Núcleo puro de conciliación KH-05:
 * 1) Conciliación horaria D-06 (híbrida aprobada: retirar en descargables, ajustar rutas cortas
 *    y documentar minutos de práctica verificable en cursos/talleres presenciales).
 * 2) Reglas D-PED-04 (LTEM Tier 6: rúbrica 4 niveles + reflexión metacognitiva).
 * 3) Reutilización canónica BioCorral vía relacion-recurso (part_of -> escuela-operacion-iwagranja).
 */

import { computeConciliatedProgramHours } from './certificados-core.mjs';
import { normalizeReglasCertificado } from './cursos-studio-core.mjs';
import { IWAGRANJA_ROUTE_PREFIX } from './kh-grant-core.mjs';
import { BIOCORRAL_MODULE_KEYS, BIOCORRAL_MODULES, getModuleByKey } from './biocorral-taxonomy.mjs';

export { BIOCORRAL_MODULE_KEYS, BIOCORRAL_MODULES, getModuleByKey };

export const IWAGRANJA_CANONICAL_ORDER = [
  'iwg-ruta-manejo-bienestar',
  'iwg-ruta-nutricion-bodega',
  'iwg-ruta-sanidad-bioseguridad',
  'iwg-ruta-produccion-calidad',
  'iwg-ruta-gestion-economica',
  'iwg-ruta-comercializacion-red',
  'iwg-ruta-tecnologia-campo',
  'iwg-ruta-sostenibilidad-mejora',
];

export const DEFAULT_COMPETENCIES_BY_SLUG = {
  'escuela-operacion-iwagranja': [
    { codigo: 'COMP-IWG-01', nombre: 'Gestión integral de lote avícola, sanidad y bioseguridad con trazabilidad', nivelEsperado: 'solido' },
    { codigo: 'COMP-IWG-02', nombre: 'Control económico directo de alimentación, postura/engorde y comercialización', nivelEsperado: 'solido' },
  ],
  'cafe-cata-calibracion-taza': [
    { codigo: 'COMP-CAF-01', nombre: 'Evaluación sensorial y calibración de atributos y defectos en taza', nivelEsperado: 'solido' },
  ],
  'hosp-modelo-renta-corta-finca': [
    { codigo: 'COMP-HOS-01', nombre: 'Modelación financiera, tarifaria y operativa de hospitalidad rural sostenible', nivelEsperado: 'solido' },
  ],
  'hosp-estandar-operacion-turistica-rural': [
    { codigo: 'COMP-HOS-02', nombre: 'Aplicación de estándares de alistamiento, experiencia y seguridad en finca', nivelEsperado: 'solido' },
  ],
  'meli-trazabilidad-cosecha-miel': [
    { codigo: 'COMP-MEL-01', nombre: 'Cosecha higiénica y trazabilidad de lote en meliponicultura sin aguijón', nivelEsperado: 'solido' },
  ],
  'taller-meliponicultura-basica': [
    { codigo: 'COMP-MEL-02', nombre: 'Instalación, revisión básica y manejo bioseguro de primera colmena', nivelEsperado: 'solido' },
  ],
  'nat-anfitrion-turismo-regenerativo': [
    { codigo: 'COMP-NAT-01', nombre: 'Conducción e interpretación territorial de grupos en turismo regenerativo', nivelEsperado: 'solido' },
  ],
  'nat-diseno-experiencias-bosque-niebla': [
    { codigo: 'COMP-NAT-02', nombre: 'Diseño operativo y seguridad de experiencias de naturaleza en bosque de niebla', nivelEsperado: 'solido' },
  ],
  'tierras-debida-diligencia-compra-rural': [
    { codigo: 'COMP-TIE-01', nombre: 'Verificación de títulos, restricciones ambientales y riesgo en compra de tierra rural', nivelEsperado: 'solido' },
  ],
};

function sumLessonMinutes(modulos = []) {
  return (Array.isArray(modulos) ? modulos : []).reduce((acc, mod) => {
    const lecs = Array.isArray(mod?.lecciones) ? mod.lecciones : [];
    return (
      acc +
      lecs.reduce((lAcc, l) => {
        const mins = Number(l?.duracion_minutos ?? l?.duracionMinutos ?? 0);
        return lAcc + (Number.isFinite(mins) && mins > 0 ? Math.round(mins) : 0);
      }, 0)
    );
  }, 0);
}

/**
 * Calcula los cambios idempotentes requeridos para un programa bajo D-06 y D-PED-04.
 */
export function computeProgramD06Target(programa = {}, modulos = []) {
  const slug = String(programa.slug || '').trim();
  const modalidad = String(programa.modalidad || '').trim();
  const digitalMinutes = sumLessonMinutes(modulos);
  const currentCertificable = Boolean(programa.certificable);
  const currentHours = Number(programa.horas_certificadas ?? 0);
  const currentPracticeMin = Number(programa.minutos_practica_campo ?? 0);

  if (modalidad === 'guia_kit') {
    const prevRules = normalizeReglasCertificado(programa.reglas_certificado_json);
    const nextRules = normalizeReglasCertificado({
      ...prevRules,
      conciliacionD06Modo: 'descargable_no_certificable',
    });
    return {
      slug,
      modo: 'descargable_no_certificable',
      certificable: false,
      horas_certificadas: 0,
      minutos_practica_campo: 0,
      digitalMinutes,
      totalConciliadoMin: 0,
      reglas_certificado_json: nextRules,
      competencias: [],
      changed:
        currentCertificable !== false ||
        currentHours !== 0 ||
        currentPracticeMin !== 0 ||
        programa.reglas_certificado_json?.conciliacionD06Modo !== 'descargable_no_certificable',
    };
  }

  if (slug.startsWith(IWAGRANJA_ROUTE_PREFIX)) {
    const prevRules = normalizeReglasCertificado(programa.reglas_certificado_json);
    const nextRules = normalizeReglasCertificado({
      ...prevRules,
      minProgresoPct: 100,
      requiereAsistencia: false,
      requierePracticaAprobada: false,
      conciliacionD06Modo: 'microleccion_consolidada_en_escuela',
    });
    return {
      slug,
      modo: 'microleccion_consolidada_en_escuela',
      certificable: false,
      horas_certificadas: 0,
      minutos_practica_campo: 0,
      digitalMinutes,
      totalConciliadoMin: digitalMinutes,
      reglas_certificado_json: nextRules,
      competencias: [],
      changed:
        currentCertificable !== false ||
        currentHours !== 0 ||
        currentPracticeMin !== 0 ||
        programa.reglas_certificado_json?.conciliacionD06Modo !== 'microleccion_consolidada_en_escuela',
    };
  }

  // Programas certificables académicos/presenciales
  if (!currentCertificable) {
    return {
      slug,
      modo: 'no_certificable',
      certificable: false,
      horas_certificadas: currentHours,
      minutos_practica_campo: currentPracticeMin,
      digitalMinutes,
      totalConciliadoMin: digitalMinutes + currentPracticeMin,
      reglas_certificado_json: normalizeReglasCertificado(programa.reglas_certificado_json),
      competencias: [],
      changed: false,
    };
  }

  let targetHours = Math.max(1, currentHours || 1);
  let modo = 'curso_taller_practica_campo';

  if (slug === 'escuela-operacion-iwagranja') {
    // 8 módulos x (cápsula digital + ~25 min práctica en granja con BioCorral = 240 min = 4h reales)
    targetHours = 4;
    modo = 'mision_escuela_consolidada_d06';
  } else if (modalidad === 'microleccion_ruta') {
    // Rutas cortas (ej. 45 min): ajustar horas declaradas a duración real verificable (1h)
    targetHours = Math.max(1, Math.round(Math.max(digitalMinutes, 60) / 60));
    modo = 'ruta_corta_ajustada_d06';
  }

  const targetTotalMinutes = targetHours * 60;
  const practiceMinutes = Math.max(0, targetTotalMinutes - digitalMinutes);
  const isPresencial = modalidad === 'taller_presencial' || modalidad === 'cohorte_hibrida';
  const competencias = DEFAULT_COMPETENCIES_BY_SLUG[slug] || [];
  const prevRules = normalizeReglasCertificado(programa.reglas_certificado_json);

  const nextRules = normalizeReglasCertificado({
    ...prevRules,
    minProgresoPct: prevRules.minProgresoPct ?? 100,
    requiereAsistencia: isPresencial ? true : Boolean(prevRules.requiereAsistencia),
    requierePracticaAprobada: true,
    requiereRubrica4N: true,
    minRubricaEjecucion: 3,
    minRubricaDimensiones: 2,
    requiereReflexionMetacognitiva: true,
    conciliacionD06Modo: modo,
    ...(competencias.length > 0 ? { competenciasObjetivo: competencias } : {}),
  });

  const hoursCheck = computeConciliatedProgramHours({
    modulos,
    minutosPracticaCampo: practiceMinutes,
    horasCertificadasDeclaradas: targetHours,
    modalidad,
    certificable: true,
  });

  const changed =
    currentCertificable !== true ||
    currentHours !== targetHours ||
    currentPracticeMin !== practiceMinutes ||
    JSON.stringify(prevRules) !== JSON.stringify(nextRules);

  return {
    slug,
    modo,
    certificable: true,
    horas_certificadas: targetHours,
    minutos_practica_campo: practiceMinutes,
    digitalMinutes,
    totalConciliadoMin: digitalMinutes + practiceMinutes,
    conciliadoD06: hoursCheck.conciliadoD06,
    reglas_certificado_json: nextRules,
    competencias,
    changed,
  };
}

/**
 * Construye el plan completo de relaciones canónicas BioCorral + conciliación D-06
 * preservando compatibilidad 100% con /p/iwg-ruta-* y SSO app_gallinero.
 */
export function buildKh05ReconciliationPlan({
  programas = [],
  recursos = [],
  relacionesExistentes = [],
} = {}) {
  const programUpdates = [];
  const recursoMetadataUpdates = [];
  const relationsToCreate = [];

  const resourceBySlug = new Map(
    (recursos || []).filter((r) => r?.slug).map((r) => [String(r.slug).trim(), r]),
  );
  const existingRelKeys = new Set(
    (relacionesExistentes || []).map((rel) => {
      const o = rel.origen?.documentId || rel.origen_document_id || '';
      const d = rel.destino?.documentId || rel.destino_document_id || '';
      return `${o}|${d}|${rel.tipo_relacion || ''}`;
    }),
  );

  for (const prog of programas || []) {
    if (!prog?.slug) continue;
    const target = computeProgramD06Target(prog, prog.modulos || []);
    const shouldInspect =
      Boolean(prog.certificable) ||
      prog.slug.startsWith(IWAGRANJA_ROUTE_PREFIX) ||
      prog.slug === 'escuela-operacion-iwagranja';
    if (!shouldInspect) continue;

    programUpdates.push({
      documentId: prog.documentId,
      ...target,
    });

    const rec = resourceBySlug.get(prog.slug) || prog.recurso_conocimiento || null;
    if (rec?.documentId) {
      const prevCompetencias = Array.isArray(rec.competencias_tags_json) ? rec.competencias_tags_json : [];
      const nextCompetencias = target.competencias.length > 0 ? target.competencias : prevCompetencias;
      const prevLegacy = rec.metadatos_legacy_json && typeof rec.metadatos_legacy_json === 'object'
        ? rec.metadatos_legacy_json
        : {};
      const isRoute = prog.slug.startsWith(IWAGRANJA_ROUTE_PREFIX);
      const nextLegacy = isRoute
        ? {
            ...prevLegacy,
            canonicalParentSlug: 'escuela-operacion-iwagranja',
            reusedLessonFrom: 'escuela-operacion-iwagranja',
            preservedForAppGallineroSso: true,
          }
        : {
            ...prevLegacy,
            conciliacionD06: {
              modo: target.modo,
              horasCertificadas: target.horas_certificadas,
              digitalMinutes: target.digitalMinutes,
              practiceMinutes: target.minutos_practica_campo,
            },
          };

      recursoMetadataUpdates.push({
        documentId: rec.documentId,
        slug: rec.slug,
        competencias_tags_json: nextCompetencias.length > 0 ? nextCompetencias : rec.competencias_tags_json,
        metadatos_legacy_json: nextLegacy,
      });
    }
  }

  const flagshipRec = resourceBySlug.get('escuela-operacion-iwagranja') || null;
  if (flagshipRec?.documentId) {
    IWAGRANJA_CANONICAL_ORDER.forEach((routeSlug, idx) => {
      const routeRec = resourceBySlug.get(routeSlug);
      if (!routeRec?.documentId) return;
      const key = `${routeRec.documentId}|${flagshipRec.documentId}|part_of`;
      if (!existingRelKeys.has(key)) {
        relationsToCreate.push({
          origenDocumentId: routeRec.documentId,
          origenSlug: routeSlug,
          destinoDocumentId: flagshipRec.documentId,
          destinoSlug: flagshipRec.slug,
          tipo_relacion: 'part_of',
          orden: idx + 1,
          notas: 'Cápsula reutilizable consolidada dentro de Escuela de Operación BioCorral (KH-05.2 / preserva SSO app_gallinero).',
        });
      }
    });
  }

  return {
    programUpdates,
    recursoMetadataUpdates,
    relationsToCreate,
    summary: {
      totalEvaluados: programUpdates.length,
      descargablesNoCertificables: programUpdates.filter((p) => p.modo === 'descargable_no_certificable').length,
      microRutasConsolidadas: programUpdates.filter((p) => p.modo === 'microleccion_consolidada_en_escuela').length,
      cursosYTalleresConciliados: programUpdates.filter((p) => p.certificable === true && p.conciliadoD06).length,
      relacionesNuevas: relationsToCreate.length,
    },
  };
}
