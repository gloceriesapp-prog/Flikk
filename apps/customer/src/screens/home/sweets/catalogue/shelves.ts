import manifest from '../../../../../../../packages/parivar-catalogue/products.json';
import type { Product } from '../../products/types';

export type SweetsShelf = 'picks' | 'kaju' | 'bengali' | 'namkeen' | 'laddu' | 'jalebi' | 'burfi' | 'top';
const filters: Record<SweetsShelf, RegExp> = {
 picks: /./, kaju: /\bkaju\b/i,
 bengali: /jamun|rasgulla|rasmalai|champakali|chum chum|sandwich malai|raspuri|milk cake|kalakand|madki|rajbog/i,
 namkeen: /kodbale|chakkli|kadle|boondi|mixture|samosa|bakarwadi|gathiya|chat sev|chat corn|karakaddi|mixer packet|sev packet|thukudy|cashew|papdi/i,
 laddu: /laddu/i, jalebi: /jelebi|jahangeer|badusha|malpuri/i,
 burfi: /burfi|barfi|pedha|peda|pancharathna/i,
 top: /special mysore pak|^kaju barfi$|mothi laddu|rasmalai|kesar peda/i,
};
export function selectSweetsShelf(products: readonly Product[], shelf: SweetsShelf, limit = 24) {
 return products.filter(p => {
  const entry = manifest.find(row => row.productId === p.id) ?? manifest.find(row => row.name.toLowerCase() === p.name.trim().toLowerCase());
  if (!entry) return false;
  return shelf === 'namkeen' ? entry.counter === 'NK' : shelf === 'bengali' ? entry.counter === 'BC' : shelf === 'kaju' ? entry.counter === 'KC' : filters[shelf].test(p.name);
 }).slice(0, limit);
}
