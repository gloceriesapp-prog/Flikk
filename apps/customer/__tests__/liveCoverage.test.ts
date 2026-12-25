import { liveMove, readablePlace } from '../src/screens/home/unavailable-zone/liveCoverage';

const at = (latitude: number, source?: 'device' | 'manual') =>
  ({ latitude, longitude: 74.75, addressLabel: 'x', city: 'x', source });

describe('live location on the not-served screen', () => {
  it('follows GPS into a served area on its own', () => {
    expect(liveMove(at(13.2, 'device'), at(13.3), true, false)).toBe('switch');
  });
  it('only offers when the person picked the address', () => {
    expect(liveMove(at(13.2, 'manual'), at(13.3), true, false)).toBe('offer');
  });
  it('stays when live is not served or is the same spot', () => {
    expect(liveMove(at(13.2, 'device'), at(13.3), false, false)).toBe('stay');
    expect(liveMove(at(13.2, 'manual'), at(13.2), true, false)).toBe('stay');
  });
  it('moves to the live spot when asked, served or not', () => {
    expect(liveMove(at(13.2, 'manual'), at(13.3), false, true)).toBe('switch');
  });
  it('drops a leading plus code from the header', () => {
    expect(readablePlace('7QF5+WRJ, Yenna Gudde, Karnataka')).toBe('Yenna Gudde, Karnataka');
    expect(readablePlace('Car Street, Udupi')).toBe('Car Street, Udupi');
  });
});
