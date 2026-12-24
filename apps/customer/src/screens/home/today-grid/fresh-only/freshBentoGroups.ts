import { freshSectionPlacement, orderSectionProducts, selectContentProducts, type HomeContentRecord, type HomeContentSection } from '../../content/contracts';
import type { ApiProduct } from '../../../../api/products';

export const LIMITED_BENTO_ENABLED = false;
export type FreshBentoId = 'fruits-vegetables' | 'todays-catch' | 'fish-meat';
export const FRESH_BENTO_CARDS = [
  { id: 'fruits-vegetables', title: 'Vegetables' },
  { id: 'todays-catch', title: 'Seafood' },
  { id: 'fish-meat', title: 'Fish & Meat' },
] as const;

const CATCH_ID = 'section-df2b81ae-8f89-4103-b5a9-19d648b5f416';
const EGGS_ID = 'section-80688108-ac12-43ba-9ab2-247e40182db0';
function combine(products: ApiProduct[], sections: HomeContentSection[]) {
  const byId = new Map<string, ApiProduct>();
  for (const section of sections) for (const product of selectContentProducts(products, section.selection)) byId.set(product.id, product);
  return orderSectionProducts([...byId.values()]);
}

/** Use the actual Admin selections, not the old mixed fruit/grocery card feed. */
export function freshBentoGroups(records: HomeContentRecord[], vegetables: ApiProduct[], meat: ApiProduct[]): Record<FreshBentoId, ApiProduct[]> {
  const fresh = records.find(r => r.tabKey === 'fresh' && r.content.enabled)?.content.sections ?? [];
  const nonVeg = records.find(r => r.tabKey === 'meat' && r.content.enabled)?.content.sections ?? [];
  const vegSections = fresh.filter(s => s.enabled && s.kind === 'products' && freshSectionPlacement(s, fresh) === 'everyday');
  const meatSections = nonVeg.filter(s => s.enabled && s.kind === 'products' && s.id !== EGGS_ID && s.id !== 'meat-curry-sides'
    && !/egg|goes with your curry|curry sides/i.test(s.title));
  const seafood = meatSections.filter(s => s.id === CATCH_ID || (/catch|seafood|prawn|crab|fish/i.test(s.title) && !/meat|chicken/i.test(s.title)));
  return {
    'fruits-vegetables': combine(vegetables, vegSections),
    'todays-catch': combine(meat, seafood),
    'fish-meat': combine(meat, meatSections),
  };
}
