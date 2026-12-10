export const RELATION_TYPE_LABELS: Record<string, string>;

export interface RecommendedResourceCard {
  slug: string;
  titulo: string;
  resumen: string | null;
  portadaUrl: string | null;
  tipoRecurso: string;
  tipoRecursoLabel: string;
  marcaNombre: string;
  categoriaNombre: string | null;
  condicionAcceso: string;
  precioCop: number | null;
  precioTexto: string;
  moneda: string;
  adquirible: boolean;
  disponibilidadLabel: string;
  estadoDisponibilidadVisible: string;
  relationType: string | null;
  etiquetaRelacion: string | null;
  esGratis: boolean;
  esMasEconomico: boolean;
  ahorroCop: number | null;
  affinity: number;
}

export interface ResourceRecommendationsResult {
  bajaBarrera: RecommendedResourceCard[];
  complementarios: RecommendedResourceCard[];
  alternativas: RecommendedResourceCard[];
  total: number;
}

export function buildResourceRecommendations(input: {
  recursoActual: Record<string, any> | null | undefined;
  catalogoPublico?: Array<Record<string, any>>;
  relacionesManuales?: Array<Record<string, any>>;
  maxPerLane?: number;
}): ResourceRecommendationsResult;

/** Ficha del azulejo y del modal de una recomendación: mismo contrato que usa /explorar y la ruta. */
export function derivarFichaRecomendacion(
  item: RecommendedResourceCard | Record<string, any>,
  contexto?: { lane?: string; laneTitle?: string },
): import('./recurso-ficha.d.mts').FichaRecurso;
