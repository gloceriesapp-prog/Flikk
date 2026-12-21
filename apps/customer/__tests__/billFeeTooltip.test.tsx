import { fireEvent, render } from '@testing-library/react-native';
import { BillFeeTooltip } from '../src/screens/cart/components/BillFeeTooltip';

it('shows the requested fee explanation in an anchored bubble and dismisses on an outside tap', async () => {
  const onClose = jest.fn();
  const view = await render(<BillFeeTooltip explanation={{ title: 'Handling fee', message: 'Packing and handling your order.', anchor: { x: 30, y: 400, width: 110, height: 24 } }} onClose={onClose} />);
  expect(view.getByRole('header', { name: 'Handling fee' })).toBeTruthy();
  expect(view.getByText('Packing and handling your order.')).toBeTruthy();
  expect(view.getByTestId('bill-fee-tooltip')).toHaveStyle({ backgroundColor: '#1D2026', position: 'absolute' });
  await fireEvent.press(view.getByRole('button', { name: 'Close fee explanation' }));
  expect(onClose).toHaveBeenCalledTimes(1);
  await view.rerender(<BillFeeTooltip explanation={null} onClose={onClose} />);
  expect(view.queryByTestId('bill-fee-tooltip')).toBeNull();
});
