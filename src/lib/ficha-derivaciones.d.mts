export interface FichaDerivada {
  isDownloadable: boolean;
  isEvent: boolean;
  isAcademic: boolean;
  isAcompanamiento: boolean;
  isPresencial: boolean;
  offers: Array<Record<string, any>>;
  primaryOffer: Record<string, any> | null;
  isFreeOffer: boolean;
  ediciones: Array<Record<string, any>>;
}

export declare function derivarFicha(recurso?: Record<string, any> | null): FichaDerivada;
export declare function precioFicha(recurso?: Record<string, any> | null): string;
export declare function tieneAcceso(
  activeGrantEntry?: Record<string, any> | null,
  matricula?: Record<string, any> | null,
): boolean;
export declare function versionesAccesibles(
  activeGrantEntry?: Record<string, any> | null,
): Array<Record<string, any>>;
export declare function activoDescargable(
  versiones?: Array<Record<string, any>> | null,
): Record<string, any> | null;
export declare function enlaceActivo(asset?: Record<string, any> | null): {
  href: string | null;
  esExterno: boolean;
};
export declare function primeraLeccion(
  modulos?: Array<Record<string, any>> | null,
): Record<string, any> | null;

export declare function derivarOpcionesAdquisicion(
  recurso?: Record<string, any> | null,
  options?: { hasAccess?: boolean; derechosDisponibles?: number | null },
): {
  opcionesBase: Array<Record<string, any>>;
  opcionesAcompanamientoAdicional: Array<Record<string, any>>;
  bloquearRecompraContenido: boolean;
  mostrarComplementosAcompanamiento: boolean;
  sesionesAgotadas: boolean;
};

export declare function estadoAdquisicionUi(code?: string | null): {
  titulo: string;
  mensaje: string;
  tono: 'success' | 'warning' | 'danger' | 'neutral';
  role: 'status' | 'alert';
};
