export const CONTRIBUTION_TYPES: string[];
export const MODERATION_STATES: string[];
export const PARTICIPANT_ROLES: string[];
export const CONTRIBUTION_TYPE_LABELS: Record<string, string>;
export const PARTICIPANT_ROLE_LABELS: Record<string, string>;

export function sanitizePublicAlias(rawAlias: unknown, fallback?: string): string;
export function isContributionPublic(raw: Record<string, any> | null | undefined): boolean;
export function projectPublicContribution(raw: Record<string, any> | null | undefined): Record<string, any> | null;
export function validateContributionInput(raw?: Record<string, any>):
  | { ok: true; data: Record<string, any> }
  | { ok: false; code?: string; error: string };
export function applyWhiteHatAppreciation(input: {
  contribucion: Record<string, any>;
  actorSubjectKey: string;
}):
  | {
      ok: true;
      idempotent: boolean;
      reconocimientos_white_hat: number;
      reconocedores_subject_keys_json: string[];
    }
  | { ok: false; status: number; code?: string; error: string };
export function summarizeParticipationLadder(items?: Array<Record<string, any>>): {
  totalPublicadas: number;
  resueltas: number;
  convocatoriasAbiertas: number;
  participantesActivos: number;
  contribuyentesRegulares: number;
  mentoresOMediadores: number;
};
