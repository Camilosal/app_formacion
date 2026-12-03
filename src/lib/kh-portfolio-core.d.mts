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
