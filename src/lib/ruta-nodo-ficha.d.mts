import type { FichaRecurso } from './recurso-ficha.d.mts';

export interface FichaNodoRuta extends FichaRecurso {
  /** Código del nodo: sirve de clave estable para el id del modal. */
  clave: string;
  /** Requerido / Recomendado / Opcional. */
  criticidadLabel?: string;
}

export interface ArgsFichaNodoRuta {
  /** Nodo hidratado de la ruta (tituloVisible, rol_en_ruta, pasoNumero, href). */
  nodo: Record<string, any>;
  etapa?: Record<string, any>;
  totalNodos?: number;
  /** Ítem ya proyectado del catálogo público: el recurso de origen del nodo. */
  item?: Record<string, any> | null;
  categoriaLabel?: string;
  fmtPrecio?: ((valor: number) => string) | null;
}

export declare function derivarFichaNodoRuta(args: ArgsFichaNodoRuta): FichaNodoRuta;
