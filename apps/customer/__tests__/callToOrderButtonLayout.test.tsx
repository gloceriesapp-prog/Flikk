import { render, screen } from '@testing-library/react-native';
import { CALL_TO_ORDER_WIDTH, CallToOrderNavButton } from '../src/components/BottomNavBar/CallToOrderNavButton';

it('keeps Call to order on two lines in the narrow yellow side button', async () => {
  await render(<CallToOrderNavButton height={44} />);
  expect(screen.getByText('Call to')).toBeTruthy();
  expect(screen.getByText('order')).toBeTruthy();
  const button = screen.getByLabelText('Call to order');
  expect(button.props.style).toMatchObject({ width: CALL_TO_ORDER_WIDTH, height: 44, backgroundColor: '#FFD21C' });
  expect(CALL_TO_ORDER_WIDTH).toBeLessThanOrEqual(76);
});
