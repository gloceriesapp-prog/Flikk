import { act, render, screen } from '@testing-library/react-native';
import { LocalizedText } from '../src/features/language/LocalizedText';
import { CatalogueName } from '../src/features/language/content/useCatalogueName';
import { configureContentTranslations } from '../src/features/language/content/cache';
import { useLanguageStore } from '../src/features/language/store';

beforeEach(() => { jest.useFakeTimers(); useLanguageStore.setState({ locale: 'kn', chosen: true, revision: 1, dirty: false, pendingOwner: null }); });
afterEach(() => jest.useRealTimers());

it('shows the published Kannada store name, and English when there is none', async () => {
  const fetcher = jest.fn(async (_locale: string, targets: { entity: string; entityId: string }[]) =>
    targets.filter(t => t.entityId === 'store-kn').map(t => ({ ...t, source: { name: 'Udupi Mart' }, text: { name: 'ಉಡುಪಿ ಮಾರ್ಟ್' }, revision: 1 })));
  const cleanup = configureContentTranslations(fetcher as unknown as Parameters<typeof configureContentTranslations>[0]);
  await render(<>
    <LocalizedText><CatalogueName entity="store" id="store-kn" name="Udupi Mart" /></LocalizedText>
    <LocalizedText><CatalogueName entity="store" id="store-en" name="Ravi Stores" /></LocalizedText>
    <LocalizedText><CatalogueName entity="home_tab" id="all" name="All" /></LocalizedText>
  </>);
  await act(async () => { await jest.advanceTimersByTimeAsync(50); });
  expect(screen.getByText('ಉಡುಪಿ ಮಾರ್ಟ್')).toBeTruthy();
  expect(screen.getByText('Ravi Stores')).toBeTruthy();
  // Built-in tab names fall back to bundled UI copy.
  expect(screen.queryByText('All')).toBeNull();
  cleanup();
});
