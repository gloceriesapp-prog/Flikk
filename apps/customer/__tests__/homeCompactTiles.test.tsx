import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { HomeCompactTiles } from '../src/screens/home/app-tiles/HomeCompactTiles';
let mockProgress = 1;
let mockEmeraldNight = false;
beforeEach(() => { mockEmeraldNight = false; });
const mockSelect = jest.fn();
jest.mock('../src/screens/home/app-tiles/HomeAppTiles', () => ({ useAppTileRow: () => ({ items: [{ id: 'meat', label: 'Meat & Seafood' }], size: 80, padTop: 10 }) }));
jest.mock('../src/screens/home/app-tiles/useAppTileStore', () => ({ useAppTileStore: (select: (state: unknown) => unknown) => select({ selected: 'meat', select: mockSelect }) }));
jest.mock('../src/screens/home/app-tiles/useTileCollapse', () => ({ useTileCollapseContext: () => ({ progress: { value: mockProgress } }), useTilesCollapsed: () => mockProgress > 0.5 }));
jest.mock('../src/screens/home/header-theme/homeHeaderTheme', () => ({ useHeaderTint: () => ({ value: '#C32235' }), useHomeHeaderThemeStore: (select: (state: { homeVideoVisible: boolean }) => unknown) => select({ homeVideoVisible: mockEmeraldNight }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: jest.requireActual('react-native').View }, useAnimatedStyle: (factory: () => unknown) => factory() }));
it.each([0.25,0.75,1])('fits pills inside the pinned header through collapse progress %s',async progress=>{
 mockProgress=progress;
 const view=await render(<HomeCompactTiles top={24}/>);
 const strip=StyleSheet.flatten(view.getByTestId('home-compact-tiles',{includeHiddenElements:true}).props.style);
 const pill=StyleSheet.flatten(view.getByTestId('compact-pill-meat',{includeHiddenElements:true}).props.style);
 expect(pill.height+16).toBeLessThanOrEqual(strip.height);
 expect(strip.top).toBe(24);
 expect(view.getByText('Meat & Seafood',{includeHiddenElements:true}).props.numberOfLines).toBe(1);
 if(progress>0.5){await fireEvent.press(view.getByRole('tab',{name:'Meat & Seafood'}));expect(mockSelect).toHaveBeenCalledWith('meat');}
});

it('retains the sky behind compact cards without changing other section backgrounds', async () => {
 mockProgress=1;
 const view=await render(<HomeCompactTiles top={24}/>);
 expect(StyleSheet.flatten(view.getByTestId('home-compact-tiles').props.style).backgroundColor).toBe('#C32235');
 mockEmeraldNight=true;
 await view.rerender(<HomeCompactTiles top={24}/>);
 expect(StyleSheet.flatten(view.getByTestId('home-compact-tiles').props.style).backgroundColor).toBe('transparent');
});
