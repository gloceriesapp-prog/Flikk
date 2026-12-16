import { render } from '@testing-library/react-native';
import { welcomeDeliveryMessage } from '../src/features/welcome-delivery/message';
import { setWelcomeDeviceSession, welcomeDeviceSession } from '../src/features/welcome-delivery/session';
import { CartBarCard } from '../src/components/CartBar/CartBarCard';
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
it('only advertises confirmed backend eligibility', () => {
  for (const status of ['inactive','exhausted','expired','verification_required','unavailable'] as const) expect(welcomeDeliveryMessage({ status, remaining: 3 })).toBeNull();
  expect(welcomeDeliveryMessage()).toBeNull();
  expect(welcomeDeliveryMessage({ status: 'eligible', remaining: 3 })).toBeNull();
  for (const remaining of [-1,0,1.5,4]) expect(welcomeDeliveryMessage({ status: 'eligible', identityMode: 'phone', feeScope: 'delivery_only', remaining })).toBeNull();
  expect(welcomeDeliveryMessage({ status: 'eligible', identityMode: 'phone', feeScope: 'delivery_only', remaining: 3 })).toBe('3 free deliveries · Handling applies');
  expect(welcomeDeliveryMessage({ status: 'eligible', identityMode: 'phone', feeScope: 'delivery_only', remaining: 2 })).toBe('2 free deliveries · Handling applies');
  expect(welcomeDeliveryMessage({ status: 'eligible', identityMode: 'phone', feeScope: 'delivery_only', remaining: 1 })).toBe('Last free delivery · Handling applies');
});
it('does not reuse proof sessions across account epochs', () => {
  setWelcomeDeviceSession(1,'server-session');
  expect(welcomeDeviceSession(1)).toBe('server-session');
  expect(welcomeDeviceSession(2)).toBeUndefined();
  setWelcomeDeviceSession(1,null);
  expect(welcomeDeviceSession(1)).toBeUndefined();
});
it('preserves the cart button while hiding ineligible welcome advertising', async () => {
  const view=await render(<CartBarCard width={360} quantity={2} onPress={jest.fn()} />);
  expect(view.queryByText(/free deliveries/)).toBeNull();
  expect(view.getByText('Cart')).toBeTruthy();
  expect(view.getByText('2', { includeHiddenElements: true })).toBeTruthy();
  expect(view.getByLabelText('View cart, 2 items')).toBeTruthy();
  await view.rerender(<CartBarCard width={360} quantity={2} onPress={jest.fn()} welcomeMessage="2 free deliveries · Handling applies" />);
  expect(view.getByText('2 free deliveries · Handling applies')).toBeTruthy();
});
