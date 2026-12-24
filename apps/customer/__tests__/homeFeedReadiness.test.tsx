import {clearHomeReadinessCache} from '../src/screens/home/loading/homeReadinessCache';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { Text, View } from 'react-native';
import { AppImage } from '../src/components/AppImage';
import { HomeFeedReadiness, HOME_DATA_WAIT_MS, HOME_IMAGE_WAIT_MS } from '../src/screens/home/loading/HomeFeedReadiness';

let client: QueryClient;
beforeEach(() => { clearHomeReadinessCache(); client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: 60_000 } } }); });
afterEach(() => { client.clear(); jest.useRealTimers(); });
function Body({ load }: { load: () => Promise<string> }) {
 const query = useQuery({ queryKey: ['home', 'readiness-test'], queryFn: load });
 return <Text>{query.data ?? 'Pending content'}</Text>;
}
function scene(load: () => Promise<string>, image = false, scope = 'account:address:all', startup = false) {
 return <QueryClientProvider client={client}><HomeFeedReadiness scopeKey={scope} startup={startup}>
  {(ready, onLayout) => <View testID="feed" onLayout={onLayout}>
   <Body load={load} />
   {image && <AppImage testID="photo" source={{uri:'https://example.com/photo.webp'}} />}
   <Text>{ready ? 'Ready' : 'Covered'}</Text>
  </View>}
 </HomeFeedReadiness></QueryClientProvider>;
}
const layout = async (view: Awaited<ReturnType<typeof render>>) => fireEvent(view.getByTestId('feed'), 'layout', {nativeEvent:{layout:{width:390,height:844,x:0,y:0}}});
it('keeps content mounted but covered until its data and image load complete', async () => {
 let resolve!: (value: string) => void;
 const load = jest.fn(() => new Promise<string>(done => { resolve = done; }));
 const view = await render(scene(load, true)); await layout(view);
 expect(view.getByTestId('home-readiness-cover')).toBeTruthy();
 await act(async () => resolve('Real products'));
 await waitFor(() => expect(view.getByText('Real products')).toBeTruthy());
 expect(view.getByTestId('home-readiness-cover')).toBeTruthy();
 await fireEvent(view.getByTestId('photo'), 'load', {nativeEvent:{cacheType:'disk'}});
 await waitFor(() => expect(view.queryByTestId('home-readiness-cover')).toBeNull());
 expect(load).toHaveBeenCalledTimes(1);
});
it('shows cached content while its background refresh remains pending', async () => {
 client.setQueryData(['home','readiness-test'],'Cached products');
 await client.invalidateQueries({queryKey:['home','readiness-test'],refetchType:'none'});
 const load = jest.fn(() => new Promise<string>(() => {}));
 const view = await render(scene(load)); await layout(view);
 await waitFor(() => expect(view.queryByTestId('home-readiness-cover')).toBeNull());
 expect(view.getByText('Cached products')).toBeTruthy();
 expect(client.isFetching()).toBe(1);
});
it('does not wait for an unobserved speculative prefetch', async () => {
 void client.prefetchQuery({queryKey:['home','other-tab'],queryFn:()=>new Promise(()=>{})});
 const view=await render(scene(async()=> 'Products')); await layout(view);
 await waitFor(()=>expect(view.queryByTestId('home-readiness-cover')).toBeNull());
});
it('releases the loading cover when a photo fails instead of spinning forever', async () => {
 const view=await render(scene(async()=> 'Products',true)); await layout(view);
 await waitFor(()=>expect(view.getByText('Products')).toBeTruthy());
 await fireEvent(view.getByTestId('photo'),'error',{nativeEvent:{error:'offline'}});
 await waitFor(()=>expect(view.queryByTestId('home-readiness-cover')).toBeNull());
});
it('bounds the wait for a photo that never sends a completion event', async () => {
 jest.useFakeTimers();
 client.setQueryData(['home','readiness-test'],'Products');
 const view=await render(scene(()=>new Promise(()=>{}),true)); await layout(view);
 await act(async()=>jest.advanceTimersByTime(HOME_IMAGE_WAIT_MS+50));
 expect(view.queryByTestId('home-readiness-cover')).toBeNull();
});
it('does not flash the retry screen when only photos are still loading', async () => {
 jest.useFakeTimers();
 let resolve!: (value: string) => void;
 const load = jest.fn(() => new Promise<string>(done => { resolve = done; }));
 const view = await render(scene(load, true)); await layout(view);
 await act(async()=>jest.advanceTimersByTime(HOME_DATA_WAIT_MS-500));
 await act(async()=>resolve('Real products'));
 await act(async()=>jest.advanceTimersByTime(600));
 expect(view.queryByText('Taking longer than usual')).toBeNull();
 expect(view.getByTestId('home-readiness-cover')).toBeTruthy();
});
it('offers retry and an escape to available content if data is stuck', async () => {
 jest.useFakeTimers();
 const load=jest.fn(()=>new Promise<string>(()=>{}));
 const view=await render(scene(load)); await layout(view);
 await act(async()=>jest.advanceTimersByTime(HOME_DATA_WAIT_MS+50));
 expect(view.getByText('Taking longer than usual')).toBeTruthy();
 await fireEvent.press(view.getByRole('button',{name:'Retry'}));
 await act(async()=>{});
 expect(load).toHaveBeenCalledTimes(2);
 await act(async()=>jest.advanceTimersByTime(HOME_DATA_WAIT_MS+50));
 await fireEvent.press(view.getByRole('button',{name:'Show available content'}));
 expect(view.queryByTestId('home-readiness-cover')).toBeNull();
});

it('returns to a loaded tab immediately without replaying the loader or issuing a fresh cached read', async () => {
 const load=jest.fn(async()=> 'Products');
 const view=await render(scene(load)); await layout(view);
 await waitFor(()=>expect(view.queryByTestId('home-readiness-cover')).toBeNull());
 await view.unmount();
 const again=await render(scene(load));
 expect(again.queryByTestId('home-readiness-cover')).toBeNull();
 expect(again.getByText('Products')).toBeTruthy();
 expect(load).toHaveBeenCalledTimes(1);
});
it('does not reuse readiness for another account or delivery address', async () => {
 const view=await render(scene(async()=> 'Products')); await layout(view);
 await waitFor(()=>expect(view.queryByTestId('home-readiness-cover')).toBeNull());
 await view.unmount();
 const another=await render(scene(async()=> 'Products',false,'other-account:other-address:all'));
 expect(another.getByTestId('home-readiness-cover')).toBeTruthy();
});
it('shows initial readiness again if the actual query cache has been evicted', async () => {
 const view=await render(scene(async()=> 'Products')); await layout(view);
 await waitFor(()=>expect(view.queryByTestId('home-readiness-cover')).toBeNull());
 await view.unmount();client.clear();
 const again=await render(scene(()=>new Promise(()=>{})));
 expect(again.getByTestId('home-readiness-cover')).toBeTruthy();
});

it('shows the Home skeleton, never animated icons, for app opening and new tabs', async () => {
 const load=()=>new Promise<string>(()=>{});
 const view=await render(scene(load,false,'opening',true));
 expect(view.getByTestId('home-startup-loading')).toBeTruthy();
 expect(view.getByTestId('skeleton-home')).toBeTruthy();
 expect(view.queryAllByTestId(/^loading-icon-/, {includeHiddenElements:true})).toHaveLength(0);
 expect(view.queryByTestId('home-tab-loading')).toBeNull();
 await view.unmount();
 const tab=await render(scene(load,false,'new-tab'));
 expect(tab.getByTestId('home-tab-loading')).toBeTruthy();
 expect(tab.getByTestId('skeleton-home')).toBeTruthy();
 expect(tab.queryByTestId('home-startup-loading')).toBeNull();
 expect(tab.queryAllByTestId(/^loading-icon-/, {includeHiddenElements:true})).toHaveLength(0);
});
