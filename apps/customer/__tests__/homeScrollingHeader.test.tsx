import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { HomeScrollingHeader } from '../src/screens/home/top-header/HomeScrollingHeader';
import { TopHeaderScrollContext } from '../src/screens/home/top-header/topHeaderScroll';
import type { SharedValue } from 'react-native-reanimated';

let mockHomeVideoVisible = true;
beforeEach(() => { mockHomeVideoVisible = true; });
jest.mock('../src/screens/home/header-theme/useCustomHeaderTheme', () => ({ useCustomHeaderTheme: () => ({ enabled: false, imageUrl: null, topColor: null, bottomColor: null, statusStripColor: null, textMode: 'auto' }) }));
jest.mock('@react-navigation/native',()=>({useRoute:()=>({name:'Home'})}));
jest.mock('../src/screens/home/top-header/EmeraldNightBackground',()=>({EmeraldNightBackground:()=>null}));

jest.mock('../src/screens/home/top-header/AppTopHeader', () => ({ AppTopHeader: () => null }));
jest.mock('../src/screens/home/app-tiles/HomeCompactTiles', () => ({ HomeCompactTiles: () => null }));
jest.mock('../src/screens/home/app-tiles/HomeAppTiles', () => ({ useAppTileRow: () => ({ height: 90 }) }));
jest.mock('../src/screens/home/app-tiles/useTileCollapse', () => ({ TileCollapseContext: jest.requireActual('react').createContext(null), useTileCollapse: () => ({ value: 0 }) }));
jest.mock('../src/screens/home/header-theme/homeHeaderTheme', () => ({ HOME_HEADER_COLOR: '#87AADD', useHomeHeaderThemeStore: (select:(state:object)=>unknown)=>select({homeVideoVisible:mockHomeVideoVisible,color:'#0C1413',stops:['#0C1413','#288237']}), fadeProgress: (y:number)=>Math.max(0,Math.min(1,y/120)) }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true, default: { View: jest.requireActual('react-native').View },
  useAnimatedStyle: (factory: () => unknown) => factory(),
  useAnimatedReaction: () => {},
  runOnJS: (fn: unknown) => fn,
}));

it('moves a stable native header out while passing empty-space taps through', async () => {
  const scroll = { value: 0 } as SharedValue<number>;
  const measure = jest.fn();
  const screen = () => <TopHeaderScrollContext.Provider value={scroll}>
    <HomeScrollingHeader top={24} height={190} onLayout={measure} />
  </TopHeaderScrollContext.Provider>;
  const view = await render(screen());
  const movingStyle = () => StyleSheet.flatten(view.getByTestId('home-moving-header').props.style);
  const windowStyle = () => StyleSheet.flatten(view.getByTestId('home-header-window').props.style);
  expect(StyleSheet.flatten(view.getByTestId('home-emerald-header-background').props.style)).toMatchObject({top:0,height:214});
  expect(StyleSheet.flatten(view.getByTestId('home-status-strip').props.style).backgroundColor).toBe('#083F3A');
  expect(movingStyle().transform).toEqual([{ translateY: 0 }]);
  expect(windowStyle().height).toBe(190);
  expect(view.getByTestId('home-header-window').props.collapsable).toBe(false);
  expect(view.getByTestId('home-moving-header').props.collapsable).toBe(false);
  await fireEvent(view.getByTestId('home-moving-header'), 'layout', { nativeEvent: { layout: { height: 190 } } });
  expect(measure).toHaveBeenCalledTimes(1);
  for (const y of [240, 220, 195]) {
    scroll.value = y;
    await view.rerender(screen());
    expect(movingStyle().transform).toEqual([{ translateY: -190 }]);
    // The compact header retains its sky instead of fading to a blank strip.
    expect(StyleSheet.flatten(view.getByTestId('home-emerald-header-background').props.style).height).toBe(68);
    expect(StyleSheet.flatten(view.getByTestId('home-emerald-header-background').props.style).opacity).not.toBe(0);
    expect(StyleSheet.flatten(view.getByTestId('home-status-strip').props.style).backgroundColor).toBe('#083F3A');
    expect(windowStyle().height).toBe(190);
    expect(windowStyle().position).toBe('absolute');
  }
  scroll.value = 0;
  await view.rerender(screen());
  expect(movingStyle().transform).toEqual([{ translateY: 0 }]);
  expect(windowStyle().height).toBe(190);
  scroll.value = 90;
  await view.rerender(screen());
  expect(movingStyle().transform).toEqual([{ translateY: -90 }]);
  expect(StyleSheet.flatten(view.getByTestId('home-emerald-header-background').props.style).height).toBe(124);
  const sky = StyleSheet.flatten(view.getByTestId('home-emerald-header-artwork').props.style);
  expect(sky.transformOrigin).toBe('top');
  expect(sky.transform[0].translateY).toBeCloseTo(-31.5);
  expect(sky.transform[1].scaleY).toBeLessThan(1);
  expect(windowStyle().height).toBe(190);
  expect(view.getByTestId('home-header-window').props.pointerEvents).toBe('box-none');
  expect(view.getByTestId('home-moving-header').props.pointerEvents).toBe('box-none');
  scroll.value = -20;
  await view.rerender(screen());
  expect(movingStyle().transform).toEqual([{ translateY: 0 }]);
});

it('removes Emerald Night and restores the section header surface outside All', async () => {
  mockHomeVideoVisible = false;
  const view = await render(<HomeScrollingHeader top={24} height={190} onLayout={jest.fn()} />);
  expect(view.queryByTestId('home-emerald-header-background')).toBeNull();
  expect(StyleSheet.flatten(view.getByTestId('home-status-strip').props.style).backgroundColor).toBe('#0C1413');
  // Scrolled, the strip takes the colour the search row starts with (the middle one).
  expect(StyleSheet.flatten(view.getByTestId('home-status-strip-collapsed').props.style).backgroundColor).toBe('#288237');
});

it('continues the gradient base into the status strip after the header scrolls away', async () => {
  mockHomeVideoVisible = false;
  const scroll = { value: 200 } as SharedValue<number>;
  const view = await render(<TopHeaderScrollContext.Provider value={scroll}><HomeScrollingHeader top={24} height={190} onLayout={jest.fn()} /></TopHeaderScrollContext.Provider>);
  // The strip keeps the top colour; the search row's colour fades fully over it.
  expect(StyleSheet.flatten(view.getByTestId('home-status-strip-collapsed', { includeHiddenElements: true }).props.style)).toMatchObject({ backgroundColor: '#288237', opacity: 1 });
});
