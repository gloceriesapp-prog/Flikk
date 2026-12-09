export const SWEETS_CATEGORIES = [
  { id: 'kaju', title: 'Kaju', label: 'Kaju', pattern: /\b(kaju|cashew|katli)\b/i },
  {
    id: 'mysore-pak',
    title: 'Mysore Pak',
    label: 'Mysore\nPak',
    pattern: /\bmysore\s*pa[kc]k?\b/i,
  },
  {
    id: 'laddu',
    title: 'Laddu',
    label: 'Laddu',
    pattern: /\b(laddu|laddoo|ladoo|ladduo|boondi|motichoor)\b/i,
  },
  {
    id: 'bengali',
    title: 'Bengali',
    label: 'Bengali',
    pattern: /\b(bengali|rasgulla|rasagulla|rasmalai|jamun|rajbog|raspuri|champakali|chum chum|sandwich malai|milk cake|kalakand|madki|sandesh|cham\s*cham)\b/i,
  },
  {
    id: 'jalebi',
    title: 'Jalebi',
    label: 'Jalebi',
    pattern: /\b(jalebi|jelebi|jilebi|jangri|jahangeer|jahangir|imarti|badusha|balushahi)\b/i,
  },
  {
    id: 'burfi-peda',
    title: 'Burfi & Peda',
    label: 'Burfi &\nPeda',
    pattern: /\b(b[au]rfi|pedha|peda)\b/i,
  },
] as const;
export type SweetsCategoryId = (typeof SWEETS_CATEGORIES)[number]['id'];

export function matchesSweetsCategory(category: SweetsCategoryId | null, name: string) {
  return (
    category === null || SWEETS_CATEGORIES.find((item) => item.id === category)!.pattern.test(name)
  );
}
