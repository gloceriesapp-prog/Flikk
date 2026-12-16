export const ROOT_PROMOTION_PREFIX: string;
export interface RootPromotion { id: string; maxShows: number; imageUrl: string; buttonUrl: string; title: string; buttonLabel: string }
export function readRootPromotion(copy: Record<string, string>): RootPromotion | null;
