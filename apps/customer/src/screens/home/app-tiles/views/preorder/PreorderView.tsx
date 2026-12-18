import { View } from 'react-native';
import { DayPicker } from './DayPicker';
import { ScheduleHero } from './ScheduleHero';
import { ScheduleItemsPlaceholder } from './ScheduleItemsPlaceholder';
import { ScheduleOccasions } from './ScheduleOccasions';
import { ScheduleSteps } from './ScheduleSteps';
import { SlotPicker } from './SlotPicker';

// Pre-order (scheduled delivery), shown on Home when the Pre order tile is
// picked. Day and slot are chosen here and shown in the header; items and
// booking are added later.
export function PreorderView() {
  return <View testID="preorder-view" style={{ backgroundColor: '#FFFFFF', paddingBottom: 120 }}>
    <ScheduleHero />
    <DayPicker />
    <SlotPicker />
    <ScheduleItemsPlaceholder />
    <ScheduleOccasions />
    <ScheduleSteps />
  </View>;
}
