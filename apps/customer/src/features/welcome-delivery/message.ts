export interface WelcomeDeliveryStatus { status: 'eligible'|'inactive'|'exhausted'|'expired'|'verification_required'|'unavailable'; remaining: number; identityMode?: 'phone'; feeScope?: 'delivery_only'; version?: number }
export function welcomeDeliveryMessage(value?: WelcomeDeliveryStatus) {
  if (value?.status!=='eligible' || value.identityMode!=='phone' || value.feeScope!=='delivery_only' || !Number.isInteger(value.remaining) || value.remaining<1 || value.remaining>3) return null;
  return value.remaining===1 ? 'Last free delivery · Handling applies' : `${value.remaining} free deliveries · Handling applies`;
}
