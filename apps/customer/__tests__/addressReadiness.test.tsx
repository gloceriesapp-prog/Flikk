import { fireEvent, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { deliveryAddressIssue } from '../src/features/delivery-address/addressReadiness';
import { CartPaymentBar } from '../src/screens/cart/components/CartPaymentBar';

const address = { id: 'a', label: 'Home', line1: 'Flat 3, Green Apt, Kaup', landmark: 'Blue gate', recipient_name: 'Amma',
  recipient_phone: '+919900000001', delivery_instructions: null, latitude: 13.2215, longitude: 74.7461, map_address: 'Kaup', is_default: true };

it('needs a saved address with an exact pin, house details and a name before payment', () => {
  expect(deliveryAddressIssue(address)).toBeNull();
  expect(deliveryAddressIssue(null)).toBe('missing');
  expect(deliveryAddressIssue({ ...address, latitude: null })).toBe('incomplete');
  expect(deliveryAddressIssue({ ...address, line1: '  ' })).toBe('incomplete');
  expect(deliveryAddressIssue({ ...address, recipient_name: '' })).toBe('incomplete');
});

it('turns Pay into the address step: enabled, labelled, opens the address flow', async () => {
  const onProceed = jest.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = await render(<QueryClientProvider client={client}>
    <CartPaymentBar total={250} busy={false} disabled addressPrompt="Add delivery address" onProceed={onProceed} />
  </QueryClientProvider>);
  const button = view.getByRole('button', { name: 'Add delivery address' });
  expect(button.props.accessibilityState).toEqual(expect.objectContaining({ disabled: false }));
  await fireEvent.press(button);
  expect(onProceed).toHaveBeenCalledTimes(1);
});
