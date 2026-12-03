import type { ReglasCertificado } from './cursos-studio-core.mjs';

export const IWAGRANJA_CANONICAL_ORDER: readonly string[];

export interface D06ProgramTarget {
  documentId?: string;
  slug: string;
  modo: string;
  certificable: boolean;
  horas_certificadas: number;
  minutos_practica_campo: number;
  digitalMinutes: number;
  totalConciliadoMin: number;
  conciliadoD06?: boolean;
  reglas_certificado_json: ReglasCertificado;
  competencias: Array<{ codigo: string; nombre: string; nivelEsperado: string }>;
  changed: boolean;
}

export function computeProgramD06Target(
  programa?: Record<string, any>,
  modulos?: Array<Record<string, any>>,
): D06ProgramTarget;

export function buildKh05ReconciliationPlan(input?: {
  programas?: Array<Record<string, any>>;
  recursos?: Array<Record<string, any>>;
  relacionesExistentes?: Array<Record<string, any>>;
}): {
  programUpdates: D06ProgramTarget[];
  recursoMetadataUpdates: Array<Record<string, any>>;
  relationsToCreate: Array<{
    origenDocumentId: string;
    origenSlug: string;
    destinoDocumentId: string;
    destinoSlug: string;
    tipo_relacion: string;
    orden: number;
    notas: string;
  }>;
  summary: {
    totalEvaluados: number;
    descargablesNoCertificables: number;
    microRutasConsolidadas: number;
    cursosYTalleresConciliados: number;
    relacionesNuevas: number;
  };
};
