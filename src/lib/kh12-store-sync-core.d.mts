export function validateStoreNodeSyncPayload(body: unknown): {
  ok: boolean;
  error?: string;
  payload?: Record<string, any>;
};

export function applyStoreNodeSyncToProject(input?: {
  proyecto: Record<string, any>;
  rutaEtapas?: any[] | null;
  payload: Record<string, any>;
  nowIso?: string;
}): {
  matched: boolean;
  updated: boolean;
  duplicate: boolean;
  matchedNodes: string[];
  metadataJson: Record<string, any>;
};
