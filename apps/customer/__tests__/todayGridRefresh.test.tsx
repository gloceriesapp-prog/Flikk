import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppState, type AppStateStatus } from 'react-native';
import type { ReactNode } from 'react';
import { useTodayGrid, GRID_RETRY_MS, GRID_TIMER_CAP_MS } from '../src/screens/home/today-grid/useTodayGrid';
import type { TodayGrid } from '../src/screens/home/today-grid/api';

const mockFetch = jest.fn();
let mockFocused = true;
jest.mock('../src/screens/home/today-grid/api', () => ({ fetchTodayGrid: (...args: unknown[]) => mockFetch(...args) }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));
jest.mock('../src/store/useAuthStore', () => ({ useAuthStore: (select: (s: unknown) => unknown) => select({customerId:'customer'}) }));
jest.mock('../src/store/useLocationStore', () => ({ useLocationStore: (select: (s: unknown) => unknown) => select({location:{latitude:13,longitude:74}}) }));
let client: QueryClient;
let appChange: (state: AppStateStatus) => void;
let remove: jest.Mock;
const response=(refreshAt: string): TodayGrid => ({enabled:true,hero:null,cards:[],slot:'night',refreshAt,generatedAt:new Date().toISOString()});
const flush=async()=>act(async()=>{await jest.advanceTimersByTimeAsync(5);});
const advance=async(ms:number)=>act(async()=>{await jest.advanceTimersByTimeAsync(ms);});
async function mount() {
 const wrapper=({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>;
 const hook=await renderHook(()=>useTodayGrid(),{wrapper});await flush();return hook;
}
beforeEach(()=>{
 jest.useFakeTimers();jest.setSystemTime(new Date('2026-12-09T22:00:00+05:30'));
 mockFocused=true;mockFetch.mockReset();remove=jest.fn();
 jest.spyOn(AppState,'addEventListener').mockImplementation((_type,callback)=>{appChange=callback;return {remove};});
 client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:Infinity}}});
});
afterEach(()=>{client.clear();jest.restoreAllMocks();jest.useRealTimers();});
it('rearms long slots after an early capped refresh with the same boundary',async()=>{
 const edge=new Date(Date.now()+8*3600_000).toISOString();mockFetch.mockImplementation(async()=>response(edge));
 await mount();expect(mockFetch).toHaveBeenCalledTimes(1);
 await advance(GRID_TIMER_CAP_MS);expect(mockFetch).toHaveBeenCalledTimes(2);
 await advance(2*3600_000);expect(mockFetch).toHaveBeenCalledTimes(3);
});
it('keeps cached artwork while retrying a failed slot change',async()=>{
 const edge=new Date(Date.now()+1000).toISOString();const initial=response(edge);
 mockFetch.mockResolvedValueOnce(initial).mockRejectedValueOnce(new Error('offline')).mockResolvedValue(response(new Date(Date.now()+3600_000).toISOString()));
 const hook=await mount();await advance(1000);expect(hook.result.current.data).toEqual(initial);
 expect(mockFetch).toHaveBeenCalledTimes(2);
 await advance(GRID_RETRY_MS);expect(mockFetch).toHaveBeenCalledTimes(3);
});
it('pauses background timers and reconciles immediately on foreground return',async()=>{
 mockFetch.mockImplementation(async()=>response(new Date(Date.now()+3600_000).toISOString()));
 await mount();await act(()=>appChange('background'));
 await advance(2*3600_000);expect(mockFetch).toHaveBeenCalledTimes(1);
 await act(()=>appChange('active'));await flush();expect(mockFetch).toHaveBeenCalledTimes(2);
});
it('stays idle off Home and refreshes on return without overlapping requests',async()=>{
 mockFetch.mockImplementation(async()=>response(new Date(Date.now()+3600_000).toISOString()));
 const hook=await mount();mockFocused=false;await hook.rerender({});
 await advance(2*3600_000);expect(mockFetch).toHaveBeenCalledTimes(1);
 mockFocused=true;await hook.rerender({});await flush();expect(mockFetch).toHaveBeenCalledTimes(2);
});
it('cleans up its boundary timer and foreground subscription on unmount',async()=>{
 mockFetch.mockImplementation(async()=>response(new Date(Date.now()+1000).toISOString()));
 const hook=await mount();await hook.unmount();await advance(10_000);
 expect(mockFetch).toHaveBeenCalledTimes(1);expect(remove).toHaveBeenCalledTimes(1);
});

it('backs off instead of polling every second when the server returns an expired boundary',async()=>{
 mockFetch.mockImplementation(async()=>response(new Date(Date.now()-1000).toISOString()));
 await mount();await advance(5000);expect(mockFetch).toHaveBeenCalledTimes(1);
 await advance(GRID_RETRY_MS);expect(mockFetch).toHaveBeenCalledTimes(2);
});
