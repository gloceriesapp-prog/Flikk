import { View } from 'react-native';
import { DayPicker } from './DayPicker';
import { ScheduleHero } from './ScheduleHero';
import { PreorderTabContent } from '../../../preorders/PreorderTabContent';
import { ScheduleSectionTitle } from './ScheduleSectionTitle';
import { ScheduleOccasions } from './ScheduleOccasions';
import { ScheduleSteps } from './ScheduleSteps';
import { SlotPicker } from './SlotPicker';

// Pre-order (scheduled delivery), shown on Home when the Pre order tile is
// picked. Day and slot are chosen here and shown in the header; the items
// are the existing pre-order product cards.
export function PreorderView() {
  return <View testID="preorder-view" style={{ backgroundColor: '#FFFFFF', paddingBottom: 120 }}>
    <ScheduleHero />
    <DayPicker />
    <SlotPicker />
    {/* The existing pre-order product cards, unchanged. */}
    <ScheduleSectionTitle>Items to pre-order</ScheduleSectionTitle>
    <PreorderTabContent banner={false} />
    <ScheduleOccasions />
    <ScheduleSteps />
  </View>;
}
