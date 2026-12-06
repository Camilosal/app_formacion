export interface V2EntitlementOperationPlan {
  action: 'otorgar' | 'revocar';
  originKey: string;
  payload: Record<string, any>;
}

export declare function planV2EntitlementOperationFromWebhook(
  body: Record<string, any> | null | undefined,
): V2EntitlementOperationPlan | null;
