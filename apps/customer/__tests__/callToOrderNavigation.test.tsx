import { fireEvent, render } from '@testing-library/react-native';
import { CallToOrderNavButton, CALL_TO_ORDER_PHONE_URL } from '../src/components/BottomNavBar/CallToOrderNavButton';
import { BOTTOM_NAV_TABS } from '../src/components/BottomNavBar/data';
import { openLink } from '../src/utils/openLink';

jest.mock('../src/utils/openLink', () => ({ openLink: jest.fn() }));
jest.mock('../src/features/language/translate', () => ({ translateCopy: (text: string) => text, useLanguageRender: () => undefined }));
jest.mock('../src/features/language/LocalizedText', () => ({ LocalizedText: jest.requireActual('react-native').Text }));

it('replaces Buy again with the Pre-order shopping tab', () => {
  expect(BOTTOM_NAV_TABS.map(tab => tab.id)).toEqual(['home', 'categories', 'pre-order', 'store']);
  expect(BOTTOM_NAV_TABS[2].label).toBe('Pre-order');
});
it('opens the requested phone number from the call button', async () => {
  const view = await render(<CallToOrderNavButton height={66} />);
  await fireEvent.press(view.getByRole('button', { name: 'Call to order' }));
  expect(CALL_TO_ORDER_PHONE_URL).toBe('tel:+917975247012');
  expect(openLink).toHaveBeenCalledTimes(1);
  expect(openLink).toHaveBeenCalledWith('tel:+917975247012');
});
