export interface PageLayout { order: string[]; hidden: string[] }
export declare const PAGE_ORDER_PREFIX: string;
export declare const PAGE_MAX_BLOCKS: number;
export declare const BUILT_IN_BLOCKS: Readonly<Record<string, ReadonlyArray<{ id: string; label: string }>>>;
export declare function cardRowBlockId(rowId: string): string;
export declare function readPageLayout(copy: Record<string, string | undefined> | undefined, screen: string): PageLayout | null;
export declare function writePageLayoutToCopy(baseCopy: Record<string, unknown> | null | undefined, screen: string, layout: PageLayout): Record<string, string>;
export declare function applyPageOrder<T extends { key: string; block?: string }>(items: T[], layout: PageLayout | null): T[];
