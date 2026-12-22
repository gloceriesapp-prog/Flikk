import { Alert, Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import en from '../../../packages/localization/locales/en.json';
import kn from '../../../packages/localization/locales/kn.json';
import { customerLocale, deviceLocale, useLanguageStore } from '../src/features/language/store';
import { translateCopy, translateUI } from '../src/features/language/translate';
import { LocalizedText, fitScriptToLine } from '../src/features/language/LocalizedText';
import { installLocalizedAlert } from '../src/features/language/localizedAlert';
import { LANGUAGE_OPTIONS } from '../src/features/language/LanguagePopover';

const tokens = (value: string) => [...value.matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g)].map(m => m[1]).sort();

beforeEach(() => useLanguageStore.setState({ locale: 'en', chosen: false, revision: 0, dirty: false, pendingOwner: null }));

describe('Kannada UI copy', () => {
  it('has exactly the English keys, with the same placeholders', () => {
    expect(Object.keys(kn).sort()).toEqual(Object.keys(en).sort());
    const mismatched = Object.entries(en).filter(([key, source]) => tokens((kn as Record<string, string>)[key]!).join() !== tokens(source).join()).map(([key]) => key);
    expect(mismatched).toEqual([]);
  });

  it('switches the whole UI between English and Kannada instantly', () => {
    expect(translateCopy('Order summary')).toBe('Order summary');
    useLanguageStore.getState().select('kn');
    expect(translateCopy('Order summary')).toBe('ಆರ್ಡರ್ ಸಾರಾಂಶ');
    expect(translateUI('ui.7b88ce865e7cd665', { value1: 15 }, 'Delivery in {value1} minutes')).toBe('15 ನಿಮಿಷಗಳಲ್ಲಿ ಡೆಲಿವರಿ');
    useLanguageStore.getState().select('en');
    expect(translateCopy('Order summary')).toBe('Order summary');
  });

  it('offers English and Kannada only, mapping old Tulu/Hindi choices', () => {
    expect(LANGUAGE_OPTIONS.map(o => o.code)).toEqual(['en', 'kn']);
    expect(customerLocale('tcy')).toBe('kn');
    expect(customerLocale('hi')).toBe('en');
    expect(customerLocale('fr')).toBeNull();
  });

  it('defaults to Kannada only when the phone is set to Kannada', () => {
    expect(deviceLocale(() => 'kn-IN')).toBe('kn');
    expect(deviceLocale(() => 'kn')).toBe('kn');
    expect(deviceLocale(() => 'en-IN')).toBe('en');
    expect(deviceLocale(() => 'hi-IN')).toBe('en');
    expect(deviceLocale(() => { throw new Error('no Intl'); })).toBe('en');
  });

  it('translates known English strings in Text, never product names or user text', async () => {
    useLanguageStore.getState().select('kn');
    await render(<>
      <LocalizedText>Vegetables</LocalizedText>
      <LocalizedText>Nandini Toned Milk 500 ml</LocalizedText>
    </>);
    expect(screen.getByText('ತರಕಾರಿ')).toBeTruthy();
    expect(screen.getByText('Nandini Toned Milk 500 ml')).toBeTruthy();
  });

  it('fits Kannada into fixed line heights so boxes keep their size', async () => {
    expect(fitScriptToLine(14, 18)).toEqual({ fontSize: 13.3 });
    expect(fitScriptToLine(12, 24)).toEqual({});
    expect(fitScriptToLine(14, undefined)).toEqual({});
    useLanguageStore.getState().select('kn');
    await render(<LocalizedText style={{ fontSize: 14, lineHeight: 18 }}>Price</LocalizedText>);
    const style = Object.assign({}, ...[screen.getByText('ಬೆಲೆ').props.style].flat(Infinity).filter(Boolean));
    expect(style).toMatchObject({ fontSize: 13.3, lineHeight: 18, fontFamily: 'NotoKannada-400' });
  });

  it('localizes alert titles, messages and buttons', () => {
    const spy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    installLocalizedAlert();
    useLanguageStore.getState().select('kn');
    Alert.alert('Could not open link', 'Please try again later.', [{ text: 'Keep cart' }]);
    expect(spy).toHaveBeenCalledWith('ಲಿಂಕ್ ತೆರೆಯಲಾಗಲಿಲ್ಲ', 'ದಯವಿಟ್ಟು ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', [{ text: 'ಕಾರ್ಟ್ ಉಳಿಸಿಕೊಳ್ಳಿ' }], undefined);
    spy.mockRestore();
    expect(Text).toBeTruthy();
  });
});
