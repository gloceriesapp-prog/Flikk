export interface WelcomeGift { title: string; detail: string; code: string; configured: boolean; minimum?: number | null }
export declare function readWelcomeGifts(copy?: Record<string, string>): { enabled: boolean; gifts: WelcomeGift[] };
export declare function welcomeGiftsProblem(copy?: Record<string, string>): string | null;
