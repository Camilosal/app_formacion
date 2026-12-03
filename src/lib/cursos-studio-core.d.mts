import type { CategoriaMarketplace } from './categorias-marketplace.mjs';

export { CATEGORIAS_MARKETPLACE, resolveProgramaCategoria, resolveProgramaCover } from './categorias-marketplace.mjs';
export const VALID_CATEGORIAS: readonly string[];
export const VALID_MODALIDADES: readonly string[];
export const VALID_NIVELES: readonly string[];
export const VALID_NIVELES_ACCESO: readonly string[];
export const NIVELES_LABELS: Record<string, string>;
export const NIVELES_ACCESO_LABELS: Record<string, string>;

export const VALID_EDICION_ESTADOS: readonly string[];
export const EDICION_ESTADO_LABELS: Record<string, string>;

export interface ReglasCertificado {
  minProgresoPct: number;
  requiereAsistencia: boolean;
  requierePracticaAprobada: boolean;
  categoriaSlug?: string;
  requiereRubrica4N?: boolean;
  minRubricaEjecucion?: number;
  minRubricaDimensiones?: number;
  requiereReflexionMetacognitiva?: boolean;
  conciliacionD06Modo?: string;
  competenciasObjetivo?: unknown[];
}

export type { CategoriaMarketplace };

export function slugifyCurso(text: string): string;
export function normalizeReglasCertificado(input?: unknown): ReglasCertificado;

export function validateAndBuildProgramaPayload(
  raw?: Record<string, unknown>,
):
  | { ok: true; data: Record<string, unknown>; publishStatus: 'draft' | 'published' }
  | { ok: false; error: string };

export function validateAndBuildModuloPayload(
  raw?: Record<string, unknown>,
  isUpdate?: boolean,
): { ok: true; data: Record<string, unknown> } | { ok: false; error: string };

export function validateAndBuildLeccionPayload(
  raw?: Record<string, unknown>,
  isUpdate?: boolean,
): { ok: true; data: Record<string, unknown> } | { ok: false; error: string };

export function computeReorderSwap(
  items: Array<{ documentId: string; orden?: number }>,
  targetDocumentId: string,
  direction: 'up' | 'down',
): Array<{ documentId: string; orden: number }>;

export function normalizeCodigoEdicion(raw: string): string;
export function normalizeDatetimeLocalToIso(raw?: string | null): { ok: boolean; value: string | null };
export function validateAndBuildEdicionPayload(
  raw?: Record<string, unknown>,
  isUpdate?: boolean,
): { ok: true; data: Record<string, unknown> } | { ok: false; error: string };
