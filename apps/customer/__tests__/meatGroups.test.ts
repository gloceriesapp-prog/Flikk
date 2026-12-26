import { CATEGORY_PAGES } from '../../../packages/category-navigation/pages.cjs';
import { MEAT_PAGE_IDS, meatGroupCount, meatGroupSidebar } from '../src/screens/home/meat/meatGroups';

const id = (page: string, group: string) => CATEGORY_PAGES.find(p => p.name === page)!.groups.find(g => g.name === group)!.id;
const rows = [
  { id: id('Meat & Fish', 'Chicken'), label: 'Chicken', itemCount: 8 },
  { id: id('Meat & Fish', 'Nati Kori'), label: 'Nati Kori', itemCount: 3 },
  { id: id('Meat & Fish', 'Mutton'), label: 'Mutton', itemCount: 4 },
  { id: id('Meat & Fish', 'Fish'), label: 'Fish', itemCount: 14 },
  { id: id('Meat & Fish', 'Prawns & Crab'), label: 'Prawns & Crab', itemCount: 3 },
  { id: id('Dairy & Eggs', 'Milk'), label: 'Milk', itemCount: 7 },
  { id: id('Dairy & Eggs', 'Eggs'), label: 'Eggs', itemCount: 2 },
  { id: id('Oil & Masala', 'Fish Masala'), label: 'Fish Masala', itemCount: 30 },
  { id: id('Oil & Masala', 'Oil'), label: 'Oil', itemCount: 12 },
];

describe('Meat category tiles', () => {
  it('groups the shared catalogue groups into the three tiles with their counts', () => {
    expect(MEAT_PAGE_IDS).toHaveLength(3);
    expect(meatGroupSidebar('fish', rows).map(row => row.label)).toEqual(['Fish', 'Prawns & Crab']);
    expect(meatGroupSidebar('chicken', rows).map(row => row.label)).toEqual(['Chicken', 'Nati Kori', 'Mutton', 'Eggs']);
    expect(meatGroupSidebar('masalas', rows).map(row => row.label)).toEqual(['Fish Masala']);
    expect(['fish', 'chicken', 'masalas'].map(key => meatGroupCount(meatGroupSidebar(key as 'fish', rows)))).toEqual([17, 17, 30]);
  });

  it('leaves out a group with nothing in the delivery area', () => {
    const noEggs = rows.map(row => row.label === 'Eggs' ? { ...row, itemCount: 0 } : row);
    expect(meatGroupSidebar('chicken', noEggs).map(row => row.label)).toEqual(['Chicken', 'Nati Kori', 'Mutton']);
  });
});
