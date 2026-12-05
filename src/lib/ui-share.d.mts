export interface EnlacesCompartir {
  destino: string;
  whatsapp: string;
  correo: string;
  x: string;
}

export declare function urlCanonica(input?: { appPublicUrl?: string; slug?: string }): string;
export declare function urlEstacion(input?: { appPublicUrl?: string; slug?: string }): string;
export declare function enlacesCompartir(input?: { appPublicUrl?: string; slug?: string; titulo?: string }): EnlacesCompartir | null;
