export const ENTREGA_PRIVACY_LEVELS: string[];
export const ENTREGA_PRIVACY_LABELS: Record<string, string>;

export function validatePortfolioConsentUpdate(input: {
  entrega: any;
  subjectKey: string;
  privacidad: string;
  autorAliasPublico?: string | null;
  now?: Date;
}):
  | { ok: true; status: number; action: 'granted' | 'revoked'; patch: Record<string, unknown> }
  | { ok: false; status: number; error: string };

export function isEntregaPublicPortfolioEligible(entrega: any): boolean;
export function isEntregaFilePubliclyAuthorized(entrega: any): boolean;
export function projectPublicPortfolioCard(entrega: any): Record<string, any> | null;

export const PORTFOLIO_SORT_OPTIONS: Array<{ value: 'destacados' | 'recientes' | 'rubrica'; label: string }>;

export function extractPortfolioFacets(cards?: Array<Record<string, any>>): {
  total: number;
  destacadosCount: number;
  conAdjuntoCount: number;
  marcas: Array<{ value: string; label: string; count: number }>;
  programas: Array<{ value: string; label: string; count: number }>;
};

export function filterAndSortPortfolioCards(
  cards?: Array<Record<string, any>>,
  options?: {
    q?: string;
    marca?: string;
    programa?: string;
    soloDestacados?: boolean;
    conAdjunto?: boolean;
    orden?: string;
  },
): Array<Record<string, any>>;

export function validatePeerReviewSubmission(input: {
  entrega: any;
  reviewerSubjectKey: string;
  reviewerNombre?: string;
  reviewerMatriculas?: any[];
  rubricScores: Record<string, unknown>;
  comentario: string;
  now?: Date;
}):
  | {
      ok: true;
      status: number;
      review: Record<string, any>;
      revisionesPares: Record<string, any>[];
    }
  | { ok: false; status: number; code?: string; error: string };
