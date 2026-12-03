export interface CategoriaMarketplace {
  slug: string;
  nombre: string;
  nombreCorto: string;
  descripcion: string;
  icono: string;
  accentHex: string;
  badgeBg: string;
  badgeText: string;
}

export const CATEGORIAS_MARKETPLACE: CategoriaMarketplace[];
export const CATEGORIA_BY_SLUG: Record<string, CategoriaMarketplace>;

export function resolveProgramaCategoria(
  programa?: Record<string, any> | null,
): CategoriaMarketplace;

export function resolveProgramaCover(
  programa?: Record<string, any> | null,
): string;
