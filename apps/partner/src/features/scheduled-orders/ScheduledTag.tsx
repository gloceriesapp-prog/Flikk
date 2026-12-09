import { Text } from 'react-native';
import { BRAND, BRAND_SOFT } from './colors';

// "SCHEDULED · Tue 9 Dec, 10:00 – 11:00 am" in the brand maroon.
export function ScheduledTag({ window, large = false }: { window: string; large?: boolean }) {
  return (
    <Text className={`self-start rounded-full font-bold ${large ? 'px-3 py-2 text-[12px]' : 'mt-1 px-2 py-0.5 text-[11px]'}`}
      style={{ backgroundColor: BRAND_SOFT, color: BRAND }}>
      SCHEDULED · {window}
    </Text>
  );
}
