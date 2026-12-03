export const MAX_ENTREGA_BYTES: number;
export const ALLOWED_ENTREGA_MIMES: Set<string>;

export function validateEntregaPayload(input: {
  evidenciaTexto?: string;
  externalPracticeRef?: string;
  file?: { size?: number; type?: string; name?: string } | null;
}): { ok: true } | { ok: false; error: string };
