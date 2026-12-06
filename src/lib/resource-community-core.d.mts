export const RESOURCE_DETAIL_TABS: Array<'resumen' | 'casos' | 'clinica'>;

export function resolveActiveResourceDetailTab(rawParam?: string | null): 'resumen' | 'casos' | 'clinica';

export interface ResourceClinicReply extends Record<string, any> {
  codigo: string;
  tipo: string;
  tipoLabel: string;
  rol_participante: string;
  rolLabel: string;
  autor_alias_publico: string;
  contenido_md: string;
  estado_moderacion: string;
  reconocimientos_white_hat: number;
  parentCodigo: string | null;
  createdAt: string | null;
  esRespuestaEquipo: boolean;
}

export interface ResourceClinicThread extends ResourceClinicReply {
  respuestas: ResourceClinicReply[];
}

export interface ResourceClinicSummary {
  threads: ResourceClinicThread[];
  totalContributions: number;
  resolvedCount: number;
}

export function groupResourceClinicThreads(rawContributions?: Array<Record<string, any>>): ResourceClinicSummary;

export function projectResourceRealCases(
  rawEntregas?: Array<Record<string, any>>,
  options?: {
    programaDocId?: string | null;
    programaSlug?: string | null;
    recursoSlug?: string | null;
  },
): Array<Record<string, any>>;
