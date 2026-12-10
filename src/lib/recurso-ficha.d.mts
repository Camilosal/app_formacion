export interface FichaRecurso {
  slug: string;
  url: string;
  titulo: string;
  descripcion: string;
  imagen: string;
  tipo: string;
  tipoLabel: string;
  categoriaLabel: string;
  modalidad: string;
  marca: string;
  esEncuentro: boolean;
  esAcompanamiento: boolean;
  metaEtiqueta: string | null;
  metaValor: string | null;
  metaPrincipal: string | null;
  adquirible: boolean;
  disponibilidad: string;
  disponibilidadLabel: string;
  condicionAcceso: string;
  precioCop?: number | null;
  moneda?: string;
  // Contexto opcional de la superficie que monta la ficha (p. ej. un nodo de ruta). Quien pinta
  // el catálogo no los usa: derivarFichaRecurso deja estos campos sin definir.
  /** Glifo del registro compartido cuando la ficha no tiene portada. */
  icono?: string;
  /** "Paso 3 de 6" pintado como chip sobre la portada del azulejo. */
  paso?: string;
  /** Título de la superficie contenedora (etapa de la ruta). */
  etapa?: string;
  /** Motivo por el que el elemento está en esa superficie. */
  objeto?: string;
  /** Badge de estado alternativo al de disponibilidad del catálogo. */
  badge?: { texto: string; tono?: string } | null;
  /** Pares [etiqueta, valor] del dl; sin valor cae en camposFichaRecurso. */
  campos?: Array<[string, string]>;
  /** Texto del CTA del modal, sin la flecha. */
  ctaLabel?: string;
  /** Enlace externo: el CTA abre en otra pestaña con rel de seguridad. */
  externo?: boolean;
}

export declare function derivarFichaRecurso(recurso?: Record<string, any>): FichaRecurso;
export declare function camposFichaRecurso(recurso?: Record<string, any>): Array<[string, string]>;
