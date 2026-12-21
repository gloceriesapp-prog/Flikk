import { act, renderHook } from '@testing-library/react-native';
import { useBannerImageLayout } from '../src/components/media/useBannerImageLayout';

it('uses the fallback for missing artwork without crashing or sharing an anonymous ratio', async () => {
 const first = await renderHook(() => useBannerImageLayout(undefined, 2.7));
 expect(first.result.current.aspectRatio).toBe(2.7);
 await act(() => first.result.current.onLoad({ source: { width: 600, height: 300 } }));
 expect(first.result.current.aspectRatio).toBe(2);
 const second = await renderHook(() => useBannerImageLayout(undefined, 2.7));
 expect(second.result.current.aspectRatio).toBe(2.7);
});

it('does not apply a late old-image ratio to the new banner', async () => {
 const hook = await renderHook(({ source }: { source: string }) => useBannerImageLayout(source, 2.7), { initialProps: { source: 'audit-old' } });
 const oldLoad = hook.result.current.onLoad;
 await hook.rerender({ source: 'audit-new' });
 await act(() => hook.result.current.onLoad({ source: { width: 900, height: 300 } }));
 await act(() => oldLoad({ source: { width: 100, height: 200 } }));
 expect(hook.result.current.aspectRatio).toBe(3);
});
