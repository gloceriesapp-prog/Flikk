import type { RemoteHomeTab } from '../../data/useHomeTabs';
import type { HomeContentRecord } from '../../content/contracts';
import type { FreshBentoId } from './freshBentoGroups';

type Destination =
  | { screen: 'HomeCategory'; params: { tabId: string } }
  | { screen: 'HomeContentCollection'; params: { tabKey: 'meat'; sectionId: string } };

/** Resolve live destinations rather than passing a frozen preview product list. */
export function freshBentoDestination(id: FreshBentoId, tabs: RemoteHomeTab[], records: HomeContentRecord[]): Destination | undefined {
  if (id === 'todays-catch') {
    const fish = tabs.find(tab => /^(fish|seafood|sea food)$/i.test(tab.name.trim()));
    if (fish) return { screen: 'HomeCategory', params: { tabId: fish.id } };
    const meat = records.find(record => record.tabKey === 'meat' && record.content.enabled);
    const section = meat?.content.sections.find(s => s.enabled && s.kind === 'products' && s.id === 'section-df2b81ae-8f89-4103-b5a9-19d648b5f416')
      ?? meat?.content.sections.find(s => s.enabled && s.kind === 'products' && /catch|seafood|fish/i.test(s.title) && !/meat|chicken/i.test(s.title));
    return section ? { screen: 'HomeContentCollection', params: { tabKey: 'meat', sectionId: section.id } } : undefined;
  }
  const key = id === 'fruits-vegetables' ? 'fresh' : 'meat';
  const tab = tabs.find(item => item.contentKey === key)
    ?? tabs.find(item => (key === 'fresh' ? /^(fresh|fruit & veg)$/i : /^(meat|non veg|meat & fish|fish & meat)$/i).test(item.name.trim()));
  return tab ? { screen: 'HomeCategory', params: { tabId: tab.id } } : undefined;
}
