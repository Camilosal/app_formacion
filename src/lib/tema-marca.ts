import { accessibleBrandTokens } from './tema-contraste.mjs';
import {
  CATEGORIA_BY_SLUG,
  CATEGORIAS_MARKETPLACE,
  resolveProgramaCategoria,
  resolveProgramaCover,
  type CategoriaMarketplace,
} from './categorias-marketplace.mjs';

export {
  CATEGORIA_BY_SLUG,
  CATEGORIAS_MARKETPLACE,
  resolveProgramaCategoria,
  resolveProgramaCover,
  type CategoriaMarketplace,
};

export interface MarcaTheme {
  primary: string;
  accent: string;
  surface: string;
  badgeText: string;
}

export const DEFAULT_HUB_THEME: MarcaTheme = {
  primary: '#14532d',
  accent: '#d97706',
  surface: '#f8fafc',
  badgeText: '#14532d',
};

export const BRAND_THEMES: Record<string, MarcaTheme> = {
  iwage_granja: { primary: '#2d5a27', accent: '#d97706', surface: '#f6f8f4', badgeText: '#1e3f1a' },
  iwage_meliponas: { primary: '#92400e', accent: '#f59e0b', surface: '#fffbeb', badgeText: '#78350f' },
  iwage_naturaleza: { primary: '#115e59', accent: '#10b981', surface: '#f0fdfa', badgeText: '#134e4a' },
  iwage_cafe: { primary: '#4a2c2a', accent: '#b45309', surface: '#fdf8f6', badgeText: '#3b211f' },
  iwage_hospeda: { primary: '#1e3a5f', accent: '#0284c7', surface: '#f0f9ff', badgeText: '#172e4d' },
  iwage_tierras: { primary: '#3f6212', accent: '#65a30d', surface: '#f7fee7', badgeText: '#365314' },
  app_iwagranja: { primary: '#166534', accent: '#eab308', surface: '#f0fdf4', badgeText: '#14532d' },
  espacios_plus: { primary: '#1f2937', accent: '#c2410c', surface: '#f9fafb', badgeText: '#111827' },
  marca_personal: { primary: '#0f172a', accent: '#4f46e5', surface: '#f8fafc', badgeText: '#0f172a' },
};

export function resolveBrandTheme(slug?: string | null, customTema?: Partial<MarcaTheme> | null): MarcaTheme {
  const base = (slug && BRAND_THEMES[slug]) || DEFAULT_HUB_THEME;
  if (!customTema || typeof customTema !== 'object') return base;
  return {
    primary: customTema.primary || base.primary,
    accent: customTema.accent || base.accent,
    surface: customTema.surface || base.surface,
    badgeText: customTema.badgeText || base.badgeText,
  };
}

export function themeStyleVars(theme: MarcaTheme): string {
  const derived = accessibleBrandTokens(theme);
  return `--brand-primary: ${theme.primary}; --brand-accent: ${theme.accent}; --brand-surface: ${theme.surface}; --brand-badge-text: ${theme.badgeText}; ${Object.entries(derived).map(([key, value]) => `${key}: ${value};`).join(' ')}`;
}

export const MODALIDAD_LABELS: Record<string, string> = {
  microleccion_ruta: 'Ruta aplicada',
  curso_asincrono: 'Curso online',
  taller_presencial: 'Taller presencial',
  cohorte_hibrida: 'Cohorte híbrida',
  guia_kit: 'Guía / Kit técnico',
};
