import { View } from 'react-native';
import { ScreenSkeleton } from '../../../components/loading/ScreenSkeleton';

/** Local geometry only; tab changes never start the app-opening icon animation. */
export function HomeTabSkeleton({ label = 'Loading products', testID }: { label?: string; testID?: string }) {
  return <View testID={testID} style={{ paddingHorizontal: 20, backgroundColor: '#FFFFFF' }}>
    <ScreenSkeleton rows={2} label={label} />
  </View>;
}
