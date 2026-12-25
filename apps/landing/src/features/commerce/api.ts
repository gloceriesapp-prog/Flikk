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
  // A caller that moved on is never cancelled, only ignored: cancelling raised
  // "AbortError" reports wherever an extension wraps fetch. Every request still
  // ends within the time limit.
  const dropped = () => new Promise<never>(() => {});
  const request = fetch(`/api/commerce${path}`, {
    method: options.method ?? 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: options.body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: AbortSignal.timeout(20000),
  });
  const response = await request.catch((error: unknown) => {
    if (options.signal?.aborted) return dropped();
    throw error;
  });
  const data = await response.json().catch(() => null);
  if (options.signal?.aborted) return dropped();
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
