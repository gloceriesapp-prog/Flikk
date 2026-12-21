import { render } from '@testing-library/react-native';
import { HomeHeaderVideo, heroVideoHeight } from '../src/screens/home/top-header/hero-video/HomeHeaderVideo';
jest.mock('expo',()=>({requireOptionalNativeModule:()=>null}));
jest.mock('expo-video',()=>{throw new Error('Must not load video native imports in an older binary');});
jest.mock('../src/screens/home/header-theme/homeHeaderTheme',()=>({useHeaderTint:()=>({value:'#65BCE3'})}));
it('keeps older installed binaries usable without the new native module',async()=>{
 const view=await render(<HomeHeaderVideo/>);expect(view.toJSON()).toBeNull();
});
it('keeps the full-width header compact across phone and tablet sizes',()=>{
 expect(heroVideoHeight(320)).toBe(90);expect(heroVideoHeight(390)).toBe(109);expect(heroVideoHeight(1024)).toBe(118);
});
