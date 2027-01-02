type Sharp = (input: Buffer, options?: object) => unknown;
type Options = { url?: string; timeoutMs?: number; fetch?: typeof fetch };
export type UpscaleStatus = 'applied' | 'not_needed' | 'unavailable';
export const UNDER_PX: number;
export function upscaleImage(sharp: Sharp, bytes: Buffer, options?: Options): Promise<Buffer | null>;
export function improvePhoto(sharp: Sharp, bytes: Buffer, options?: Options): Promise<{ bytes: Buffer; upscale: UpscaleStatus }>;
