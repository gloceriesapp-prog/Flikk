import { categoryTag } from '../src/screens/home/data/categoryTags';

it('tags only the tabs admin listed, ignoring case and spaces', () => {
  const lists = ['Meat', ' fresh , Icecream', 'Grocery,Meat'];
  expect(categoryTag('Fresh', lists)?.label).toBe('Trending now');
  expect(categoryTag('Grocery', lists)?.label).toBe('New');
  expect(categoryTag('Meat', lists)?.label).toBe('Sale');
  expect(categoryTag('All', lists)).toBeUndefined();
  expect(categoryTag('Fresh', ['', '', ''])).toBeUndefined();
});
