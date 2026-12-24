import { androidLocationPanelLayout, locationPanelLayout } from '../src/screens/location/selection/locationPanelLayout';

test.each([[844, 59, 34], [640, 24, 0], [390, 0, 21]])(
  'keeps the top selector within safe areas at height %i', (height, top, bottom) => {
    const frame = locationPanelLayout(height, top, bottom);
    expect(frame.marginTop).toBeGreaterThanOrEqual(top + 8);
    expect(frame.marginTop + frame.maxHeight).toBeLessThanOrEqual(height - bottom);
    expect(frame.maxHeight).toBeLessThanOrEqual(height * 0.65);
  },
);

test('shrinks above the keyboard and restores its normal maximum when dismissed', () => {
 const resting=locationPanelLayout(844,59,34);
 const typing=locationPanelLayout(844,59,34,510);
 expect(typing.maxHeight).toBeLessThan(resting.maxHeight);
 expect(typing.marginTop+typing.height!).toBe(506);
 expect(locationPanelLayout(844,59,34)).toEqual(resting);
});
test('does not subtract keyboard height again from an already resized Android window', () => {
 const frame=locationPanelLayout(480,24,0,480);
 expect(frame.marginTop+frame.height!).toBe(476);
});

test('keeps Android sheet top fixed while the keyboard reduces its scrolling area', () => {
 const open=androidLocationPanelLayout(804,780,24,16);
 const typing=androidLocationPanelLayout(804,500,24,16,500);
 expect(open.marginTop).toBe(typing.marginTop);
 expect(open.marginTop+open.height).toBe(764);
 expect(typing.marginTop+typing.height).toBe(500);
 expect(typing.height).toBeLessThan(open.height);
});
