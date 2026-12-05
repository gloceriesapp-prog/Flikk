// A short-lived server-issued session, never a local eligibility counter.
// Keep it scoped to the auth epoch so logout/login cannot reuse a proof session.
let current: { epoch: number; token: string } | null = null;
export function setWelcomeDeviceSession(epoch: number, token: string | null) { current = token ? { epoch, token } : null; }
export function welcomeDeviceSession(epoch: number) { return current?.epoch === epoch ? current.token : undefined; }
