import { fireEvent, render } from '@testing-library/react-native';
import { PreorderView } from '../src/screens/home/app-tiles/views/preorder/PreorderView';
import { ScheduleHeading } from '../src/screens/home/app-tiles/views/preorder/ScheduleHeading';
import { scheduleDays } from '../src/screens/home/app-tiles/views/preorder/scheduleSlots';

// The page reuses the existing pre-order product cards; their data is tested elsewhere.
jest.mock('../src/screens/home/preorders/PreorderTabContent', () => ({ PreorderTabContent: () => null }));

it('lists the next week from tomorrow', () => {
  const days = scheduleDays(new Date(2026, 11, 30));
  expect(days).toHaveLength(7);
  expect(days[0]).toMatchObject({ label: 'Tomorrow', day: 31, month: 'Dec' });
  expect(days[1]).toMatchObject({ day: 1, month: 'Jan' });
});

it('shows the picked day and slot in the header line', async () => {
  const page = await render(<PreorderView />);
  await fireEvent.press(page.getByLabelText('Evening 5 – 8 PM'));
  const heading = await render(<ScheduleHeading light={false} />);
  expect(heading.getByText('Schedule your order')).toBeTruthy();
  expect(heading.getByText(/Evening 5 – 8 PM/)).toBeTruthy();
  for (const text of ['Pick a day', 'Choose a delivery slot', 'Items to pre-order', 'Plan for an occasion', 'How pre-order works']) expect(page.getByText(text)).toBeTruthy();
});
