export declare const KH11_ROUTE_EXTENSION_SCHEMA_VERSION: string;
export declare const ALLOWED_ROUTE_NODE_TYPES: string[];
export declare const DEFERRED_PHASE2_DECISIONS: Array<{
  id: string;
  titulo: string;
  decisionFase1: string;
  disparadorAdrFuturo: string;
  implementaOrquestadorAhora?: boolean;
  mueveLedgerAhora?: boolean;
  bloqueaFase1: boolean;
}>;

export declare function validateAppliedRouteCompositionContract(routeSpec: Record<string, any>): {
  ok: boolean;
  code: string | null;
  errors: string[];
  normalized: Record<string, any> | null;
};

export declare function evaluatePriorRightsRecognition(options: {
  routeSpec: Record<string, any>;
  concesionesPrevias?: Array<Record<string, any>>;
  derechosPrevios?: Array<Record<string, any>>;
  now?: Date | string | number;
}): {
  ok: boolean;
  code: string | null;
  errors: string[];
  evitaDobleCobro: boolean;
  reconocidos: Array<Record<string, any>>;
  complementosRecomendados: Array<Record<string, any>>;
  itemsExcluidosDeCobro: string[];
};

export declare function linkAccompanimentToMissionMilestone(options: {
  expedienteRef?: string;
  reservaRef?: string;
  proyectoUsuarioId?: string;
  hitoProyectoId?: string;
  objetivoId?: string | null;
  sesionesConsumidas?: number;
  evidenciaAplicacion?: Record<string, any> | null;
}): {
  ok: boolean;
  code: string | null;
  error: string | null;
  link: Record<string, any> | null;
};
