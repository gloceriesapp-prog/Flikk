import { fireEvent, render } from '@testing-library/react-native';
import { DeliverySwitch, tomorrowDate } from '../src/screens/cart/components/delivery-switch';

describe('tomorrowDate', () => {
  it('is the next calendar day in India time, also late in the evening', () => {
    expect(tomorrowDate(new Date('2026-12-07T10:00:00+05:30'))).toBe('2026-12-08');
    expect(tomorrowDate(new Date('2026-12-07T23:50:00+05:30'))).toBe('2026-12-08');
  });
});

describe('DeliverySwitch', () => {
  it('marks the chosen side and calls back on press', async () => {
    const onNow = jest.fn();
    const onLater = jest.fn();
    const view = await render(<DeliverySwitch scheduled={false} nowMinutes={35} laterHint="TMRW" onNow={onNow} onLater={onLater} />);
    expect(view.getByRole('radio', { name: 'Now, 35 MINS' }).props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(view.getByRole('radio', { name: 'Schedule, TMRW' }).props.accessibilityState).toEqual(expect.objectContaining({ selected: false }));
    await fireEvent.press(view.getByText('Schedule'));
    expect(onLater).toHaveBeenCalledTimes(1);
    await fireEvent.press(view.getByText('Now'));
    expect(onNow).toHaveBeenCalledTimes(1);
  });
});
