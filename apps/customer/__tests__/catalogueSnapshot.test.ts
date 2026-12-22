import { QueryClient, hydrate } from '@tanstack/react-query';
import { createCatalogueSnapshotEncoder } from '../src/features/account-session/catalogueSnapshot';
import { shouldPersistQuery } from '../src/features/account-session/queryPersistence';

it('retains core offline content when a large catalogue exceeds the row budget, including Unicode byte limits', () => {
  const client = new QueryClient();
  client.setQueryData(['home-tabs'], ['All', 'Fresh']);
  client.setQueryData(['home', 'nearest-store'], { id: 'store' });
  client.setQueryData(['home', 'groceries', 'large'], Array(2000).fill('ಕನ್ನಡ ಉತ್ಪನ್ನ'));
  client.setQueryData(['addresses'], ['private address']);
  const encode = createCatalogueSnapshotEncoder(2200, shouldPersistQuery);
  const value = encode(client, 'version', 1000);
  expect(Buffer.byteLength(value, 'utf8')).toBeLessThanOrEqual(2200);
  const target = new QueryClient(); hydrate(target, JSON.parse(value).state);
  expect(target.getQueryData(['home-tabs'])).toEqual(['All', 'Fresh']);
  expect(target.getQueryData(['home', 'nearest-store'])).toEqual({ id: 'store' });
  expect(target.getQueryData(['home', 'groceries', 'large'])).toBeUndefined();
  expect(target.getQueryData(['addresses'])).toBeUndefined();
  client.clear(); target.clear();
});

it('saves bounded infinite-page prefixes without mutating the active scroll cache', () => {
  const client = new QueryClient();
  const data = { pages: [{ products: [1] }, { products: [2] }, { products: [3] }], pageParams: ['', 'next', 'last'] };
  client.setQueryData(['home', 'collection'], data);
  const encode = createCatalogueSnapshotEncoder(5000, shouldPersistQuery);
  const value = JSON.parse(encode(client, 'version', 1000));
  expect(value.state.queries[0].state.data).toEqual({ pages: data.pages.slice(0, 2), pageParams: ['', 'next'] });
  expect(client.getQueryData(['home', 'collection'])).toEqual(data);
  client.clear();
});
