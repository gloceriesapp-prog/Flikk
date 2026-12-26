// What a signed-in cold start may show while GET /auth/me is pending or has
// failed. Onboarding is only ever shown from a status the server (or the last
// confirmed one saved on this device) actually gave: a failed check is "we do
// not know", never "not approved".
export type StatusGate = 'checking' | 'unavailable' | 'ready';

export function statusGate({ statusKnown, checkSettled, checkFailed }: { statusKnown: boolean; checkSettled: boolean; checkFailed: boolean }): StatusGate {
  if (statusKnown) return checkSettled ? 'ready' : 'checking';
  return checkFailed ? 'unavailable' : 'checking';
}
