export const BIOCORRAL_SCHOOL_SLUG = 'escuela-operacion-biocorral';
export const LEGACY_BIOCORRAL_SCHOOL_SLUG = 'escuela-operacion-iwagranja';

// Strapi, las concesiones existentes y las relaciones part_of conservan el identificador legado,
// asi que la traduccion debe ser simetrica: URL publica hacia adentro, y slug de vuelta hacia afuera.
export function resolveBioCorralSchoolSlug(slug: string): string {
  return slug === BIOCORRAL_SCHOOL_SLUG ? LEGACY_BIOCORRAL_SCHOOL_SLUG : slug;
}

export function toPublicBioCorralSlug(slug: string): string {
  return slug === LEGACY_BIOCORRAL_SCHOOL_SLUG ? BIOCORRAL_SCHOOL_SLUG : slug;
}
