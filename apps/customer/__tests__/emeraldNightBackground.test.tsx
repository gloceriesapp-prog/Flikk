import { act, render } from '@testing-library/react-native';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';
import { EmeraldNightBackground } from '../src/screens/home/top-header/EmeraldNightBackground';
const mockSetActive = jest.fn();
jest.mock('expo-linear-gradient', () => ({ LinearGradient: jest.requireActual('react-native').View }));
jest.mock('react-native-reanimated', () => ({
  __esModule:true, default:{View:jest.requireActual('react-native').View},
  useSharedValue:(value:unknown)=>jest.requireActual('react').useRef({value}).current,
  useAnimatedStyle:(factory:()=>unknown)=>factory(),
  useFrameCallback:()=>jest.requireActual('react').useMemo(()=>({setActive:mockSetActive}),[]),
}));
afterEach(()=>{jest.restoreAllMocks();mockSetActive.mockClear();});
it('honours reduced motion, live preference changes and app backgrounding',async()=>{
  let motion:(value:boolean)=>void=()=>{};
  let app:(value:AppStateStatus)=>void=()=>{};
  jest.spyOn(AccessibilityInfo,'isReduceMotionEnabled').mockResolvedValue(true);
  const remove=jest.fn();
  jest.spyOn(AccessibilityInfo,'addEventListener').mockImplementation(((_event: string, listener: (value: boolean) => void)=>{motion=listener;return {remove};}) as unknown as typeof AccessibilityInfo.addEventListener);
  jest.spyOn(AppState,'addEventListener').mockImplementation((_event,listener)=>{app=listener;return {remove};});
  const view=await render(<EmeraldNightBackground height={200}/>);
  await act(async()=>{});
  expect(mockSetActive).not.toHaveBeenCalled();
  await act(()=>app('active'));
  await act(()=>motion(false));
  expect(mockSetActive).toHaveBeenCalledTimes(2);
  mockSetActive.mockClear();
  await act(()=>app('background'));
  expect(mockSetActive).toHaveBeenCalledWith(false);
  await act(()=>motion(true));
  mockSetActive.mockClear();
  await act(()=>app('active'));
  expect(mockSetActive).not.toHaveBeenCalled();
  await view.unmount();
  expect(remove).toHaveBeenCalledTimes(2);
});
