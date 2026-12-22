import { act, render, screen } from '@testing-library/react-native';
import { CheckoutEtaBadge, etaClockDigits } from '../src/screens/cart/components/CheckoutEtaBadge';

it('shows the upper bound of the delivery window as two digits', () => {
  expect(etaClockDigits({ min: 18, max: 22 })).toEqual(['2', '2']);
  expect(etaClockDigits({ min: 7, max: 7 })).toEqual(['0', '7']);
  expect(etaClockDigits({ min: 90, max: 140 })).toEqual(['9', '9']);
});

it('renders both digits and MINUTES, and settles on a new time', async () => {
  jest.useFakeTimers();
  const view = await render(<CheckoutEtaBadge window={{ min: 18, max: 22 }} />);
  expect(screen.getAllByText('2', { includeHiddenElements: true }).length).toBeGreaterThanOrEqual(2);
  expect(screen.getByText('MINUTES', { includeHiddenElements: true })).toBeTruthy();
  await view.rerender(<CheckoutEtaBadge window={{ min: 20, max: 25 }} />);
  await act(async () => { jest.advanceTimersByTime(600); });
  expect(screen.getAllByText('5', { includeHiddenElements: true }).length).toBeGreaterThanOrEqual(1);
  jest.useRealTimers();
});
