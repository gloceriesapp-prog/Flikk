export const DEFAULT_MODEL: string;
export function removeBackground(bytes: Buffer, options?: { url?: string; model?: string; timeoutMs?: number; fetch?: typeof fetch }): Promise<Buffer | null>;
