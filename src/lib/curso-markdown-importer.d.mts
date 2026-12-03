export interface ParsedLessonFromMd {
  titulo: string;
  slug: string;
  duracion_minutos: number | null;
  es_preview_gratis: boolean;
  bloques: Array<Record<string, unknown>>;
}

export interface ParsedModuleFromMd {
  titulo: string;
  descripcion: string | null;
  lecciones: ParsedLessonFromMd[];
}

export function parseCourseMarkdown(
  markdown: string,
  programaSlug?: string,
):
  | {
      ok: true;
      modulos: ParsedModuleFromMd[];
      stats: { modulosCount: number; leccionesCount: number; bloquesCount: number };
    }
  | { ok: false; error: string };

export function buildGradebookRows(input?: {
  matriculas?: Array<Record<string, any>>;
  progresos?: Array<Record<string, any>>;
  totalLecciones?: number;
  reglasCertificado?: Record<string, unknown> | null;
  horasConciliacion?: Record<string, unknown> | null;
  enforceD06?: boolean;
}): {
  rows: Array<{
    matriculaDocumentId: string;
    codigo: string;
    qrToken: string;
    estado: string;
    origenActivacion: string;
    estudianteNombre: string;
    estudianteEmail: string;
    edicionDocumentId: string;
    edicionCodigo: string;
    progresoPct: number;
    completadasCount: number;
    totalLecciones: number;
    mejorQuizScore: number | null;
    asistenciaConfirmada: boolean;
    asistenciaAt: string | null;
    entregas: Array<Record<string, any>>;
    entregasPendientesCount: number;
    entregasAprobadasCount: number;
    entregasAjustesCount: number;
    ltemLayers?: Record<string, any>;
    certificadoCodigo: string | null;
    eligible: boolean;
    missingReasons: string[];
  }>;
  stats: {
    totalMatriculas: number;
    progresoPromedio: number;
    entregasPendientesCount: number;
    elegiblesSinCertificado: number;
    certificadosEmitidos: number;
    evaluadasRubrica4N: number;
    aprobadasTier6: number;
  };
};
