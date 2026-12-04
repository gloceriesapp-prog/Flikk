export interface CardPageSection {
    id: string;
    kind: 'products' | 'text' | 'banner';
    enabled: boolean;
    title: string;
    subtitle: string;
    backgroundColor: string | null;
    body: string;
    imageUrl: string | null;
    layout: 'horizontal' | 'grid';
    productIds: string[];
    categories: string[];
}
export interface CardPageConfig {
    enabled: boolean;
    title: string;
    subtitle: string;
    backgroundColor: string | null;
    showHeader: boolean;
    sections: CardPageSection[];
}
export declare function pageImageUrl(v: unknown): string | null;
export declare function defaultCardPage(): CardPageConfig;
export declare function readCardPage(raw: unknown): CardPageConfig | null;
export declare function cardPageErrors(raw: unknown): {
    path: string;
    message: string;
}[];
export declare function selectCardPageProducts<T extends {
    id: string;
    category?: string | null;
}>(section: CardPageSection, main: T[], all: T[]): T[];
