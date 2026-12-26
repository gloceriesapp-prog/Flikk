import { createSection } from './model.js';

const fresh = [
  ['veg-daily-essentials','Daily Essentials','The basics for every kitchen','everyday'],
  ['veg-leafy-greens','Leafy Greens','Fresh greens for a healthy plate','everyday','leafy'],
  ['veg-everyday-vegetables','Everyday Vegetables','For daily sambar, palya and curry','everyday'],
  ['veg-cooling-gourds','Cooling Gourds','Light, cooling and easy on the stomach','everyday','cool'],
  ['veg-roots-salad-more','Roots, Salad & More','Tubers, salad picks and something new','everyday'],
  ['fruit-apples-pears','Apples & Pears','Crisp, sweet and fresh','fruits'],
  ['fruit-local-favourites','Local Favourites','Fruits we eat every day','fruits','localFav'],
  ['fruit-grapes-cherries','Grapes & Cherries','Sweet bites, easy to snack','fruits'],
  ['fruit-in-season','In Season Now',"Get them before they're gone",'fruits','season'],
  ['fruit-exotic','Exotic Fruits','New colours, new tastes','fruits'],
  ['village-specials','Village Specials','Grown in our villages, the way it always was','village'],
  ['village-greens','Village Greens','Leaves from home gardens and fields','village','vGreens'],
  ['village-from-the-tree','From the Tree','Jackfruit, banana, mango and coconut','village'],
  ['village-roots','Village Roots','Yams and roots dug fresh this season','village','vRoots'],
];
const meat = [
  ['meat-everyday-chicken','Everyday Chicken','For curry, fry and sukka'],
  ['section-7f8b6c4e-dba6-423a-9c86-c0ab76c894b4','Nati Kori','Country chicken for kori gassi',undefined,'nati'],
  ['meat-mutton','Mutton','Curry cut, keema and chops'],
  ['meat-cuts-starters','Cuts & Starters','Drumsticks, lollipops, mince and more'],
  ['section-df2b81ae-8f89-4103-b5a9-19d648b5f416',"Today's Catch",'Bangude, pomfret, anjal and more',undefined,'catch'],
  ['meat-prawns-crab','Prawns & Crab','For sukka, fry and ghee roast'],
  ['section-80688108-ac12-43ba-9ab2-247e40182db0','Eggs','Buy as many as you need',undefined,'eggs'],
  ['meat-curry-sides','Goes with Your Curry','Neer dosa, semige, appam and rotti'],
];
export function createPremiumSections(tab) {
  return (tab === 'fresh' ? fresh : tab === 'meat' ? meat : []).map(([id,title,subtitle,freshPlacement,bandTheme]) => ({
    ...createSection('products',id,title), subtitle, style: bandTheme ? 'band' : 'plain',
    ...(bandTheme ? { bandTheme } : {}), ...(freshPlacement ? { freshPlacement } : {}),
    hideWhenEmpty: true, layout: 'horizontal', limit: 12, imageUrl: '', imageAspectRatio: 390 / 118,
    buttonEnabled: true, selection: { ...createSection('products',id).selection, mode: 'manual' },
  }));
}
/** Explicit Admin draft action only. Never publish or replace an edited section. */
export function addMissingPremiumSections(document, tab) {
  const ids = new Set(document.sections.map(s => s.id));
  const missing = createPremiumSections(tab).filter(s => !ids.has(s.id));
  const index = document.sections.findIndex(s => s.kind === 'footer');
  const at = index < 0 ? document.sections.length : index;
  return { ...document, sections: [...document.sections.slice(0,at), ...missing, ...document.sections.slice(at)] };
}
