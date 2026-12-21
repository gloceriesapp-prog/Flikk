import { HOME_TILE_STRIP, homeSkyFrame } from '../src/screens/home/top-header/homeHeaderLayout';

it('shrinks monotonically to the pinned cards while keeping the gradient edge attached', () => {
  const top = 59, header = 184, expanded = top + header;
  let previous = expanded;
  for (const offset of [0, 12, 48, 90, 140, 300, 1000]) {
    const frame = homeSkyFrame(offset, header, top);
    expect(frame.height).toBeLessThanOrEqual(previous);
    expect(frame.height).toBeGreaterThanOrEqual(top + HOME_TILE_STRIP);
    expect(frame.scaleY).toBeGreaterThan(0);
    // Cropping and compression share the same bottom, so no coloured seam
    // can hang over search or the content after the header has folded.
    expect(frame.translateY + expanded * frame.scaleY).toBeCloseTo(frame.height);
    previous = frame.height;
  }
  expect(homeSkyFrame(1000, header, top).height).toBe(top + HOME_TILE_STRIP);
});

it('returns to the original sky at the top without stretching on bounce', () => {
  expect(homeSkyFrame(-50, 184, 59)).toEqual(homeSkyFrame(0, 184, 59));
  expect(homeSkyFrame(0, 184, 59)).toMatchObject({ height: 243, translateY: -0, scaleY: 1 });
  expect(homeSkyFrame(999, 0, 59).height).toBe(59 + HOME_TILE_STRIP);
});
