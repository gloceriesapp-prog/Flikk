export declare const MANAGED_COPY_PREFIXES: readonly string[];
export declare function isManagedCopyKey(key: string): boolean;
export declare function pickCopy(copy: Record<string, unknown> | null | undefined, managed: boolean): Record<string, unknown>;
