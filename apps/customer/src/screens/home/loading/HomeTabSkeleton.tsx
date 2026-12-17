import { View } from 'react-native';
import { ScreenSkeleton } from '../../../components/loading/ScreenSkeleton';

/** The one Home loading state (opening, area check, first feed, tab switch):
 * static Home-shaped geometry on white, no animation loop. */
export function HomeTabSkeleton({ label = 'Loading products', testID, fill = false }: { label?: string; testID?: string; fill?: boolean }) {
  return <View testID={testID} style={{ paddingHorizontal: 20, backgroundColor: '#FFFFFF', ...(fill ? { flex: 1 } : {}) }}>
    <ScreenSkeleton layout="home" rows={2} label={label} />
  </View>;
}
