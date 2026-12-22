import { SESSION_EXPIRED } from './auth/sessionEvents';
export class CommerceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export async function commerceApi<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const response = await fetch(`/api/commerce${path}`, {
    method: options.method ?? 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: options.body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal ?? AbortSignal.timeout(20000),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && typeof window !== 'undefined' && !path.startsWith('/auth/otp/'))
      window.dispatchEvent(new Event(SESSION_EXPIRED));
    throw new CommerceError(
      response.status,
      data?.error?.code ?? data?.code ?? 'REQUEST_FAILED',
      typeof data?.error === 'string'
        ? data.error
        : (data?.error?.message ??
            data?.message ??
            'Could not complete this request. Please try again.'),
    );
  }
  return data as T;
}
