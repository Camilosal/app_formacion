export declare const APPROVED_KH11_PILOT_POLICY: Readonly<{
  politicaVersion: string;
  minNoticeHours: number;
  vigenciaDias: number;
  liquidarNoShow: boolean;
  liquidarCancelacionTardia: boolean;
  retencionExpedienteDias: number;
  splitsBps: Readonly<{
    plataformaBps: number;
    autorBps: number;
    aliadoBps: number;
    prestadorBps: number;
  }>;
  reembolsoParcialMetodos: readonly string[];
  meetingProvider: string;
}>;

export interface V2EntitlementOperationPlan {
  action: 'otorgar' | 'revocar';
  originKey: string;
  payload: Record<string, any>;
}

export declare function planV2EntitlementOperationFromWebhook(
  body: Record<string, any> | null | undefined,
  options?: { now?: Date | string | number },
): V2EntitlementOperationPlan | null;
