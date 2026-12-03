export const RAG_EMBEDDING_DIM: number;
export const RAG_MODES: string[];
export const STUDENT_RAG_MODES: string[];

export function stripHtmlAndPii(raw: unknown): string;
export function normalizeTextForTokens(raw: unknown): string;
export function tokenizeForEmbedding(raw: unknown): string[];
export function embedTextDeterministic(raw: unknown, dim?: number): number[];
export function chunkUuidFromKey(key: string): string;
export function splitTextIntoChunks(rawText: unknown, opts?: { maxChars?: number; overlapChars?: number }): string[];
export function buildKnowledgeChunksForResource(
  recurso: Record<string, any>,
  opts?: { maxChars?: number },
): Array<{ id: string; vector: number[]; payload: Record<string, any> }>;
export function resolveAuthorizedResourceSlugs(
  grantsOrLibraryItems?: Array<Record<string, any>>,
  now?: Date | string,
): string[];
export function buildQdrantAccessFilter(opts?: {
  authorizedResourceSlugs?: string[];
  requestedResourceSlug?: string | null;
  brandSlug?: string | null;
}): {
  allowed: boolean;
  reason: string;
  targetSlugs?: string[];
  filter: { must: Array<Record<string, any>> } | null;
};
export function validatePedagogicalAssistantOutput(
  text: unknown,
  mode?: string,
): { valid: boolean; reason: string; pattern?: string };
export function buildPedagogicalAssistantResponse(opts?: {
  query?: string;
  mode?: string;
  retrievedChunks?: Array<Record<string, any>>;
  telemetrySummary?: Record<string, any> | null;
  leccionTitulo?: string;
}): {
  mode: string;
  nonResolutive: boolean;
  autoGradingDisabled: boolean;
  message: string;
  guidingQuestions: string[];
  citations: Array<{
    recursoSlug: string;
    recursoTitulo: string;
    leccionSlug: string;
    leccionTitulo: string;
    excerpt: string;
    score: number;
  }>;
};
export function clusterCohortEmtDiagnostics(entregas?: Array<Record<string, any>>): {
  totalEntregasAnalizadas: number;
  pendientesRevisionHumana: number;
  entregasBajoUmbralNivel3: number;
  clustersPorLeccion: Array<{
    leccionTitulo: string;
    totalEntregas: number;
    bajoUmbral: number;
    pendientes: number;
  }>;
  disclaimer: string;
};
