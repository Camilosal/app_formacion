export const COMUNIDAD_TABS: Array<'encuentros' | 'vitrina' | 'clinica' | 'directorio'>;
export const COMUNIDAD_TAB_META: Array<{
  key: 'encuentros' | 'vitrina' | 'clinica' | 'directorio';
  label: string;
  description: string;
}>;
export const DIRECTORIO_VERTICALES: Array<{ key: string; label: string }>;

export function resolveActiveComunidadTab(input?: {
  tabParam?: string;
  tipoParam?: string;
  recursoParam?: string;
}): 'encuentros' | 'vitrina' | 'clinica' | 'directorio';

export function projectEncuentroCard(
  edicion: Record<string, any>,
  options?: {
    reservasPublicUrl?: string;
    enrolledEditionIds?: string[];
    prioritySeatUnlocked?: boolean;
    now?: Date;
  },
): Record<string, any> | null;

export function normalizeDirectoryOptInInput(
  input?: Record<string, any>,
  fallbackAlias?: string,
): { ok: true; profile: Record<string, any> } | { ok: false; error: string };

export function projectDirectoryCard(estudiante: Record<string, any>): {
  aliasPublico: string;
  region: string;
  verticales: Array<{ key: string; label: string }>;
  intereses: string;
  actualizadoAt: string;
} | null;
