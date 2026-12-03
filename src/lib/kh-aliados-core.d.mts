export const BRAND_TYPES: string[];
export const CURATION_STATES: string[];
export const TRUST_LEVELS: string[];
export const PRODUCER_TYPES: string[];
export const PRODUCER_STATES: string[];
export const TRUST_LEVEL_LABELS: Record<string, string>;
export const PRODUCER_TYPE_LABELS: Record<string, string>;

export function slugifySafe(value: unknown): string;
export function isPartnerBrandPublic(marca: Record<string, any> | null | undefined): boolean;
export function serializeProducerProfile(raw: Record<string, any> | null | undefined): Record<string, any> | null;
export function normalizePartnerBrand(raw: Record<string, any> | null | undefined): Record<string, any> | null;
export function validatePartnerBrandInput(raw?: Record<string, any>):
  | { ok: true; data: Record<string, any> }
  | { ok: false; error: string };
export function validateProducerProfileInput(raw?: Record<string, any>):
  | { ok: true; data: Record<string, any> }
  | { ok: false; error: string };
export function resolveAllyGovernanceAccess(input?: {
  marcas?: Array<Record<string, any>>;
  aliadoId?: string | null;
}):
  | {
      allowed: true;
      username: string;
      role: 'revisor' | 'operador';
      editorialRoles: string[];
      marcas: string[];
      programas: string[];
      canReviewEvidencias: boolean;
      trustLevel: 'curado' | 'verificado_autonomo';
      matchedBrands: Array<Record<string, any>>;
    }
  | { allowed: false; code: string; error: string };
