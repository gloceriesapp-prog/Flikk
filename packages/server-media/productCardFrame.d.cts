type Sharp = (input: Buffer, options?: object) => unknown;
export function frameProductCard(sharp: Sharp, input: Buffer, options?: { maxScale?: number }): Promise<Buffer | null>;
