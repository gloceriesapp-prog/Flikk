import { act, fireEvent, render } from '@testing-library/react-native';
import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RootPromotionSheet } from '../src/features/root-promotion/RootPromotionSheet';
import { readRootPromotion } from '../../../packages/home-content/rootPromotion.js';
const mockCopy:Record<string,string>={
 'app.rootPromotion.enabled':'true','app.rootPromotion.campaignId':'launch-1',
 'app.rootPromotion.imageUrl':'https://images.example.com/poster.webp',
 'app.rootPromotion.buttonLabel':'Explore','app.rootPromotion.buttonUrl':'https://example.com/offer',
};
jest.mock('../src/api/appConfig',()=>({useAppConfig:()=>({copy:mockCopy})}));
jest.mock('../src/components/AppIcon',()=>({AppIcon:()=>null}));
jest.mock('../src/components/AppImage',()=>({AppImage:()=>null}));
jest.mock('../src/features/language/LocalizedText',()=>({LocalizedText:jest.requireActual('react-native').Text}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:16,left:0,right:0})}));
beforeEach(()=>{jest.clearAllMocks();jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);jest.mocked(AsyncStorage.setItem).mockResolvedValue();});
afterEach(()=>jest.restoreAllMocks());
it('requires enabled, valid campaign identity and safe poster/action URLs',()=>{
 expect(readRootPromotion({...mockCopy,'app.rootPromotion.enabled':'false'})).toBeNull();
 expect(readRootPromotion({...mockCopy,'app.rootPromotion.buttonUrl':'javascript:alert(1)'})).toBeNull();
 expect(readRootPromotion({...mockCopy,'app.rootPromotion.campaignId':''})).toBeNull();
 expect(readRootPromotion(mockCopy)?.id).toBe('launch-1');
});
it('ignores Back, persists explicit dismissal and does not reopen the campaign',async()=>{
 const view=await render(<RootPromotionSheet enabled/>);
 await act(async()=>{});
 expect(view.getByText('Explore')).toBeTruthy();
 await fireEvent(view.getByTestId('root-promotion-modal'),'requestClose');
 expect(view.getByText('Explore')).toBeTruthy();
 await fireEvent.press(view.getByRole('button',{name:'Close promotion'}));
 expect(AsyncStorage.setItem).toHaveBeenCalledWith('root-promotion-dismissed:launch-1','true');
 expect(view.queryByText('Explore')).toBeNull();
 await view.rerender(<RootPromotionSheet enabled/>);
 expect(view.queryByText('Explore')).toBeNull();
});
it('does not show dismissed campaigns and waits until startup is ready',async()=>{
 jest.mocked(AsyncStorage.getItem).mockResolvedValue('true');
 const view=await render(<RootPromotionSheet enabled={false}/>);
 expect(AsyncStorage.getItem).not.toHaveBeenCalled();
 await view.rerender(<RootPromotionSheet enabled/>);await act(async()=>{});
 expect(view.queryByText('Explore')).toBeNull();
});
it('retains the sheet on a failed action and dismisses after successful retry',async()=>{
 const open=jest.spyOn(Linking,'openURL').mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);
 const view=await render(<RootPromotionSheet enabled/>);await act(async()=>{});
 await fireEvent.press(view.getByText('Explore'));await act(async()=>{});
 expect(view.getByText('Could not open the link. Please try again.')).toBeTruthy();
 expect(AsyncStorage.setItem).not.toHaveBeenCalledWith('root-promotion-dismissed:launch-1','true');
 await fireEvent.press(view.getByText('Explore'));await act(async()=>{});
 expect(open).toHaveBeenCalledTimes(2);expect(view.queryByText('Explore')).toBeNull();
});

it('does not display a campaign after its configured impression limit',async()=>{
 jest.mocked(AsyncStorage.getItem).mockImplementation(async key=>key.startsWith('root-promotion-shown:')?'1':null);
 const view=await render(<RootPromotionSheet enabled/>);await act(async()=>{});
 expect(view.queryByText('Explore')).toBeNull();
});
it('records a display and respects a larger configured cap without overriding dismissal',async()=>{
 mockCopy['app.rootPromotion.maxShows']='3';
 jest.mocked(AsyncStorage.getItem).mockImplementation(async key=>key.startsWith('root-promotion-shown:')?'2':null);
 const view=await render(<RootPromotionSheet enabled/>);await act(async()=>{});
 expect(view.getByText('Explore')).toBeTruthy();
 expect(AsyncStorage.setItem).toHaveBeenCalledWith('root-promotion-shown:launch-1','3');
 await fireEvent.press(view.getByRole('button',{name:'Close promotion'}));
 expect(AsyncStorage.setItem).toHaveBeenCalledWith('root-promotion-dismissed:launch-1','true');
 delete mockCopy['app.rootPromotion.maxShows'];
});
