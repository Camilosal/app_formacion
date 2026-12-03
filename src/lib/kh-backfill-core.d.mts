export declare const D01_FREE_SLUG: string;
export declare const D01_PAID_SLUG: string;

export declare function classifyLegacyPrograma(programa: Record<string, any>): Record<string, any>;

export declare function buildBackfillPlan(input: {
  programas?: Array<Record<string, any>>;
  ediciones?: Array<Record<string, any>>;
  now?: Date | string | number;
}): {
  sourceCount: number;
  recursos: Array<Record<string, any>>;
  relaciones: Array<{
    origenSlug: string;
    destinoSlug: string;
    tipo_relacion: string;
    orden: number;
    notas: string;
  }>;
  editionDiagnostics: Array<Record<string, any>>;
  editorialNeeds: Array<{ slug: string; needs: string[] }>;
};
