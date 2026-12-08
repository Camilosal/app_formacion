export const FAMILIAS_EDITORIALES: string[];
export const PREFIJO_POR_FAMILIA: Record<string, string>;
export function familiaDeClave(clave: string): string | null;
export function canonizarClaveEditorial(clave: string): string | null;
export function validarClaveEditorial(clave: string, familia?: string):
  | { ok: true; clave: string; clave_canonica: string; familia: string }
  | { ok: false; error: string };
export function validarSlugEditorial(slug: string):
  | { ok: true; slug: string }
  | { ok: false; error: string };
export function canonicalUrl(input: { familia: string; slug: string }): string;
export function normalizarAudiencia(raw: unknown): string[];
