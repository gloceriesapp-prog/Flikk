// Browser-side calls to the signed-in API via /api/account/* (see that route).
export class AccountError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// No body → GET, a body → POST, unless `method` says otherwise (PATCH/DELETE).
export async function account<T>(path: string, body?: unknown, method?: "PATCH" | "DELETE"): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/account/${path}`, {
      method: method ?? (body === undefined ? "GET" : "POST"),
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new AccountError(0, "NETWORK", "Couldn't reach Gloceries. Check your connection.");
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: { code?: string; message?: string } }) | null;
  if (!res.ok) throw new AccountError(res.status, data?.error?.code ?? "UPSTREAM", data?.error?.message ?? "Something went wrong. Please try again.");
  return data as T;
}
