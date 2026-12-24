import { fireEvent, render } from '@testing-library/react-native';
import { CartRecipientCard } from '../src/screens/cart/components/CartRecipientCard';

it('shows the selected delivery recipient, updates with the address and opens Change', async () => {
  const onChange = jest.fn();
  const view = await render(<CartRecipientCard address={{ recipient_name: 'Ananya', recipient_phone: '+919876543210' }} onChange={onChange} />);
  expect(view.getByText('Order for Ananya, +919876543210')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Change order recipient' }));
  expect(onChange).toHaveBeenCalledTimes(1);
  await view.rerender(<CartRecipientCard address={{ recipient_name: 'Rahul', recipient_phone: '+919000012345' }} onChange={onChange} />);
  expect(view.getByText('Order for Rahul, +919000012345')).toBeTruthy();
  expect(view.queryByText(/Ananya/)).toBeNull();
});

it('does not invent recipient details and prevents edits while address data is pending', async () => {
  const onChange = jest.fn();
  const view = await render(<CartRecipientCard address={null} disabled onChange={onChange} />);
  expect(view.getByText('Order for')).toBeTruthy();
  expect(view.getByText('Add a name and mobile number for delivery.')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Change order recipient' }));
  expect(onChange).not.toHaveBeenCalled();
});
