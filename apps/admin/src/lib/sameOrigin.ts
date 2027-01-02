// A browser write must come from the admin's own pages. Compare with the Host
// the browser asked for: request.url carries the server's own name (localhost
// under `next start`), which is not the address the admin is opened on.
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).host === (request.headers.get('host') ?? new URL(request.url).host);
  } catch {
    return false;
  }
}
