import { FRESH_BENTO_CARDS, freshBentoGroups } from '../src/screens/home/today-grid/fresh-only/freshBentoGroups';
import { createSection, type HomeContentRecord } from '../src/screens/home/content/contracts';
import type { ApiProduct } from '../src/api/products';
const shelf = (id: string,title: string,ids: string[],freshPlacement?: 'everyday'|'fruits') => ({ ...createSection('products',id,title), ...(freshPlacement ? {freshPlacement}:{}), selection: { ...createSection('products',id).selection,mode:'manual' as const,productIds:ids } });
const rows = ['onion','apple','fish','prawn','chicken','egg','dosa'].map(id => ({ id,name:id,store_id:'store',category:'Category',price:10,original_price:null } as ApiProduct));
const records = [
  {tabKey:'fresh',content:{enabled:true,sections:[shelf('veg','Daily Essentials',['onion'],'everyday'),shelf('fruit','Fruits',['apple'],'fruits')]}},
  {tabKey:'meat',content:{enabled:true,sections:[shelf('catch',"Today's Catch",['fish']),shelf('prawn','Prawns & Crab',['prawn']),shelf('chicken','Everyday Chicken',['chicken']),shelf('eggs','Egg Basket',['egg']),shelf('sides','Goes with Your Curry',['dosa'])]}},
] as HomeContentRecord[];
it('exposes exactly the requested three cards in order', () => {
 expect(FRESH_BENTO_CARDS.map(c => c.title)).toEqual(['Vegetables','Seafood','Fish & Meat']);
});
it('uses real Admin selections and keeps fruit, eggs and side dishes out of these collections', () => {
 const groups = freshBentoGroups(records,rows,rows);
 expect(groups['fruits-vegetables'].map(p=>p.id)).toEqual(['onion']);
 expect(groups['todays-catch'].map(p=>p.id)).toEqual(['fish','prawn']);
 expect(groups['fish-meat'].map(p=>p.id)).toEqual(['fish','prawn','chicken']);
});
it('keeps empty or disabled catalogues empty instead of substituting unrelated products', () => {
 expect(freshBentoGroups([],rows,rows)).toEqual({'fruits-vegetables':[], 'todays-catch':[], 'fish-meat':[]});
 expect(freshBentoGroups(records,rows.map(p=>({...p,stock_status:'out_of_stock'})),rows)['fruits-vegetables']).toEqual([]);
});
