export type FreshSectionBandStyle = 'green' | 'aqua' | 'village-roots';
export const FRESH_SECTION_BANDS: Readonly<Record<string, FreshSectionBandStyle>>;
export function freshSectionBand(id: string): FreshSectionBandStyle | undefined;
