import { codeFromInstallReferrer } from '../src/affiliate/installReferrer';

describe('codeFromInstallReferrer', () => {
  it('reads the affiliate code the website sends to Google Play', () => {
    expect(codeFromInstallReferrer('utm_source=aff_LTFM96&utm_medium=qr')).toBe('LTFM96');
    expect(codeFromInstallReferrer('utm_medium=qr&utm_source=aff_ltfm96')).toBe('LTFM96');
  });

  it('ignores organic installs, printed QR codes and junk', () => {
    for (const raw of ['utm_source=google-play&utm_medium=organic', 'utm_source=bag&utm_medium=qr', 'utm_source=aff_O0O0O0', '', null]) {
      expect(codeFromInstallReferrer(raw)).toBeNull();
    }
  });
});
