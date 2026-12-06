export const BADGE_CODE_PREFIX: string;

export interface BadgeCatalogItem {
  codigo: string;
  nombre: string;
  criterio: string;
  requisitoTexto: string;
  beneficioTexto: string;
}

export const BADGES_CATALOG: BadgeCatalogItem[];

export function generateBadgeVerificationCode(): string;
export function isBadgeVerificationCode(rawCode: unknown): boolean;
export function toIsoWeekKey(dateInput: unknown): string | null;

export function computeSustainableWeeklyPulse(input?: {
  progresos?: Array<Record<string, any>>;
  entregas?: Array<Record<string, any>>;
  proyectos?: Array<Record<string, any>>;
  now?: Date;
}): {
  activeWeeksCount: number;
  totalActions: number;
  actionsLast4Weeks: number;
  currentWeekIso: string;
  currentWeekActions: number;
  weeklyHistory: Array<{ weekIso: string; actionsCount: number; types: string[] }>;
  prioritySeatEligible: boolean;
  pulseLevel: 'sin_actividad' | 'construyendo_ritmo' | 'constancia_activa';
  pulseLabel: string;
  message: string;
};

export function evaluateBadgeEligibilities(input?: {
  progresos?: Array<Record<string, any>>;
  entregas?: Array<Record<string, any>>;
  proyectos?: Array<Record<string, any>>;
}): Array<{
  insignia_codigo: string;
  nombre_insignia: string;
  criterio_cumplido: string;
  evidencia_ref: string;
  entregaDocumentId: string | null;
  proyectoDocumentId: string | null;
}>;

export function evaluateLearningUnlocks(input?: {
  pulse?: Record<string, any> | null;
  insignias?: Array<Record<string, any>>;
  entregas?: Array<Record<string, any>>;
  catalogResources?: Array<Record<string, any>>;
  relations?: Array<Record<string, any>>;
  ownedResourceSlugs?: string[];
}): {
  prioritySeatUnlocked: boolean;
  advancedMaterialUnlocked: boolean;
  unlockedResources: Array<{
    slug: string;
    titulo: string;
    tipo: string;
    marcaNombre: string;
    href: string;
    unlocked: boolean;
  }>;
};

export function projectBadgeVerificationView(
  insignia: Record<string, any> | null | undefined,
  appUrl?: string,
): {
  found: boolean;
  public?: boolean;
  codigoVerificacion?: string;
  verifyUrl?: string;
  statusTitle?: string;
  statusDescription?: string;
  nombreInsignia?: string | null;
  titularNombre?: string | null;
  criterioCumplido?: string | null;
  emitidaAt?: string | null;
  evidenciaRef?: string | null;
};
