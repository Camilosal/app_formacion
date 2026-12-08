// Capa de presentación del Centro de Ayuda (HU-07-01) sobre la editorial KH-13.
// No introduce reglas de negocio ni persistencia: la puerta de publicación real es
// `proyeccionPermitida` (kh13-editorial-core) y la URL canónica es `canonicalUrl`
// (kh13-editorial-taxonomia). Este módulo solo agrupa y proyecta para la UI pública.

const canonicalDe = (familia, slug) =>
  `/articulos/${encodeURIComponent(String(familia || '').toLowerCase())}/${encodeURIComponent(
    String(slug || '').toLowerCase(),
  )}`;

// Familias que el Centro de Ayuda muestra al público. `institucional` y `novedad`
// viven en otras superficies; aquí entra lo que resuelve dudas y da confianza.
export const HELP_FAMILIAS = ['ayuda', 'politica', 'glosario'];

export const HELP_FAMILIA_META = {
  ayuda: {
    label: 'Ayuda y guías',
    description: 'Cómo usar la plataforma y resolver tus tareas paso a paso.',
    icon: 'contexto',
  },
  politica: {
    label: 'Políticas y confianza',
    description: 'Reglas de uso, privacidad y consentimiento que rigen la plataforma.',
    icon: 'confianza',
  },
  glosario: {
    label: 'Glosario',
    description: 'Significado de los términos del ecosistema Iwagé.',
    icon: 'documento',
  },
};

// Aviso de confianza (HU-07-01: "Gina no suplanta experto").
export const HELP_TRUST_NOTE =
  'La ayuda de este centro es orientación editorial canónica. El asistente pedagógico y estos artículos no sustituyen el criterio de un experto humano: no resuelven evaluaciones ni entregas por ti.';

// Proyecta una revisión publicada a la tarjeta que muestra el índice del Centro de Ayuda.
export function projectHelpArticle(revision) {
  const art = (revision && revision.articulo) || {};
  const familia = String(art.familia || '').toLowerCase();
  const slug = String(art.slug || '').toLowerCase();
  return {
    clave: art.clave || null,
    familia,
    slug,
    titulo: (revision && revision.titulo) || art.titulo || 'Artículo de ayuda',
    resumen: (revision && revision.resumen) || null,
    numero: revision && revision.numero != null ? revision.numero : null,
    canonical: canonicalDe(familia, slug),
  };
}

// Agrupa artículos por familia en el orden del Centro de Ayuda, ocultando familias vacías.
export function groupHelpByFamilia(articles) {
  const groups = [];
  for (const familia of HELP_FAMILIAS) {
    const items = articles.filter((a) => a.familia === familia);
    if (items.length === 0) continue;
    const meta = HELP_FAMILIA_META[familia] || { label: familia, description: '', icon: 'contexto' };
    groups.push({ familia, ...meta, items });
  }
  return groups;
}
