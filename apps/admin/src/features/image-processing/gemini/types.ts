export type GeminiCleanupResult = { file: File; status: 'removed' | 'unchanged'; repaired?: boolean };
export type GeminiWorkerReply =
  | { ok: true; status: 'unchanged' }
  | { ok: true; status: 'removed'; blob: Blob; repaired?: boolean }
  | { ok: false; error: string };

export const GEMINI_UPLOAD_BYTES = 20 * 1024 * 1024;
export const GEMINI_MAX_PIXELS = 20_000_000;
export const GEMINI_TIMEOUT_MS = 30_000;
