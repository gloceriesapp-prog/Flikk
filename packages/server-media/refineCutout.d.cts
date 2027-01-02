type Sharp = (input: Buffer, options?: object) => unknown;
export function refineCutout(sharp: Sharp, original: Buffer, cutout: Buffer): Promise<Buffer | null>;
