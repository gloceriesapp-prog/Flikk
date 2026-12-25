export declare const TAB_HEADER_PREFIX: string;
export declare const TAB_HEADER_MAX_COLOURS: number;
export declare const ALL_TAB_HEADER_ID: string;
export declare function needsDarkText(hex: string): boolean;
export declare function readTabHeaderColours(copy: Record<string, string> | null | undefined, tabId: string): string[] | null;
export declare function writeTabHeaderColoursToCopy(baseCopy: Record<string, unknown> | null | undefined, input: unknown): Record<string, string>;
