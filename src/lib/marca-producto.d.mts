export const MARCA_LEGAL: string;
export const NOMBRE_PRODUCTO: string;
export const LEMA: string;
export const DESCRIPTOR_PRODUCTO: string;
export const TITULO_PORTAL: string;
export const DESCRIPCION_PORTAL: string;

export function nombreDeMarca(
  marca?: { nombre?: string | null; slug?: string | null } | string | null,
  respaldo?: string,
): string;

export function tituloDePagina(seccion?: string | null): string;
