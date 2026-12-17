import { appTileItems } from '../src/screens/home/app-tiles/appTiles';

const tab = (id: string, contentKey?: string) => ({ id, name: id, contentKey, tiles: [], banners: [] }) as never;

it('lists the section tiles in order, with Fresh and Meat opening their tabs', () => {
  const items = appTileItems([tab('t-fresh', 'fresh'), tab('t-meat', 'meat'), tab('t-grocery', 'grocery')]);
  expect(items.map(item => item.id)).toEqual(['gloceries', 'udupi', 'fresh', 'meat', 'preorder']);
  expect(items.find(item => item.id === 'fresh')?.tabId).toBe('t-fresh');
});

it('drops Fresh and Meat when their tab is not on Home', () => {
  expect(appTileItems([]).map(item => item.id)).toEqual(['gloceries', 'udupi', 'preorder']);
});
