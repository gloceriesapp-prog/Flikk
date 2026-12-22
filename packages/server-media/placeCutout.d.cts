type Sharp = (input: Buffer, options?: object) => unknown;
export const PLACEMENT: { size: number; baseLine: number; padding: number; alphaMin: number };
export function placeCutout(sharp: Sharp, input: Buffer): Promise<Buffer | null>;
export function isPlaced(sharp: Sharp, input: Buffer): Promise<boolean>;
