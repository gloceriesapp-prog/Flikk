import { Pressable, Text, View } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SectionTitle } from '../src/screens/home/components/SectionTitle';
import { SectionHeadingScope, useActionInSectionHeading } from '../src/screens/home/section-heading/SectionHeadingScope';
import { sectionHeadingKey, sectionHeading } from '../../../packages/home-content/sectionHeadings.js';
let mockCopy: Record<string, string> = {};
jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: mockCopy }) }));
jest.mock('../src/features/language/LocalizedText', () => ({ LocalizedText: jest.requireActual('react-native').Text }));
jest.mock('../src/features/language/translate', () => ({ useLanguageRender: () => undefined, translateCopy: (value: string) => value, translateUI: (_key: string, _values: unknown, fallback: string) => fallback }));
jest.mock('../src/components/AppImage', () => ({ AppImage: (props: object) => {
 const NativeView = jest.requireActual('react-native').View;
 return <NativeView {...props} testID="heading-image" />;
} }));
function CollectionButton({ onPress }: { onPress: () => void }) {
 const inHeader = useActionInSectionHeading(onPress);
 return inHeader ? null : <Pressable accessibilityRole="button" accessibilityLabel="Original collection" onPress={onPress}><Text>Original collection</Text></Pressable>;
}
beforeEach(() => { mockCopy = {}; });
it.each([360,430])('renders the configured image and routes See all to the existing collection on a %s dp screen', async width => {
 mockCopy = { [sectionHeadingKey('all','trending','imageUrl')]: 'https://images.gloceries.com/icons/fresh.png', [sectionHeadingKey('all','trending','subtitle')]: 'Picked nearby' };
 const first = jest.fn(), latest = jest.fn();
 const tree = (onPress: () => void) => <View style={{width}}><SectionHeadingScope actionPlacement="heading" scope="all" id="trending"><SectionTitle>Popular this week</SectionTitle><CollectionButton onPress={onPress}/></SectionHeadingScope></View>;
 const view = await render(tree(first));
 expect(view.getByText('Picked nearby')).toBeTruthy();
 expect(view.getByTestId('heading-image').props.source.uri).toContain('fresh.png');
 expect(view.queryByRole('button',{name:'Original collection'})).toBeNull();
 await fireEvent.press(view.getByRole('button',{name:'View All'}));
 expect(first).toHaveBeenCalledTimes(1);
 await view.rerender(tree(latest));
 await fireEvent.press(view.getByRole('button',{name:'View All'}));
 expect(latest).toHaveBeenCalledTimes(1);
 await fireEvent(view.getByTestId('heading-image'),'error',{error:'404'});
 expect(view.queryByTestId('heading-image')).toBeNull();
});
it('does not invent a collection action and preserves unscoped footer buttons', async () => {
 const view = await render(<><SectionHeadingScope actionPlacement="heading" scope="all" id="empty"><SectionTitle>Fresh picks</SectionTitle></SectionHeadingScope><CollectionButton onPress={jest.fn()}/></>);
 expect(view.queryByRole('button',{name:'View All'})).toBeNull();
 expect(view.getByRole('button',{name:'Original collection'})).toBeTruthy();
});
it('hides both actions when Admin switches See all off', async () => {
 mockCopy = { [sectionHeadingKey('fresh','vegetables','showSeeAll')]: 'false' };
 const view = await render(<SectionHeadingScope actionPlacement="heading" scope="fresh" id="vegetables"><SectionTitle>Vegetables</SectionTitle><CollectionButton onPress={jest.fn()}/></SectionHeadingScope>);
 expect(view.queryByRole('button',{name:'View All'})).toBeNull();
 expect(view.queryByRole('button',{name:'Original collection'})).toBeNull();
});
it('isolates identical titles by stable destination and section IDs, and rejects unsafe image schemes', () => {
 expect(sectionHeadingKey('fresh','same-id','title')).not.toBe(sectionHeadingKey('all','same-id','title'));
 expect(sectionHeadingKey('all','a-b','title')).not.toBe(sectionHeadingKey('all','ab','title'));
 expect(sectionHeading({[sectionHeadingKey('all','id','imageUrl')]:'javascript:bad'},'all','id').imageUrl).toBe('');
});

it('shows the footer See all only where Admin left See all on', async () => {
 const tree = (id: string) => <SectionHeadingScope actionPlacement="footer" scope="all" id={id}><SectionTitle>Masalas</SectionTitle><CollectionButton onPress={jest.fn()}/></SectionHeadingScope>;
 mockCopy = { [sectionHeadingKey('all','off','showSeeAll')]: 'false' };
 const off = await render(tree('off'));
 expect(off.queryByRole('button',{name:'Original collection'})).toBeNull();
 expect(off.queryByRole('button',{name:'View All'})).toBeNull();
 const on = await render(tree('on'));
 expect(on.getByRole('button',{name:'Original collection'})).toBeTruthy();
 expect(on.queryByRole('button',{name:'View All'})).toBeNull();
});
it('moves the button to View All beside the title by default', async () => {
 const view = await render(<SectionHeadingScope scope="all" id="picks"><SectionTitle>Picks</SectionTitle><CollectionButton onPress={jest.fn()}/></SectionHeadingScope>);
 expect(view.getByRole('button',{name:'View All'})).toBeTruthy();
 expect(view.queryByRole('button',{name:'Original collection'})).toBeNull();
});
it('keeps the action below Non Veg products even when the heading enables See all', async () => {
 const onPress = jest.fn();
 const view = await render(<SectionHeadingScope scope="meat" id="eggs" actionPlacement="footer"><SectionTitle onSeeAll={onPress}>Egg Basket</SectionTitle><CollectionButton onPress={onPress}/></SectionHeadingScope>);
 expect(view.queryByRole('button', { name: 'View All' })).toBeNull();
 await fireEvent.press(view.getByRole('button', { name: 'Original collection' }));
 expect(onPress).toHaveBeenCalledTimes(1);
});
