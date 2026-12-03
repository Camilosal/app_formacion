export declare function resolveSubjectKey(estudiante: Record<string, any> | null | undefined): string;

export declare function canAccessEvidencia(input: {
  entrega: Record<string, any> | null | undefined;
  portalSession?: {
    estudianteDocumentId?: string;
    subjectKey?: string;
  } | null;
  operatorSession?: {
    username?: string;
    role?: string;
    marcas?: string[];
    programas?: string[];
    canReviewEvidencias?: boolean;
  } | null;
}): {
  allowed: boolean;
  status: number;
  actor?: string;
  reason?: string;
};
