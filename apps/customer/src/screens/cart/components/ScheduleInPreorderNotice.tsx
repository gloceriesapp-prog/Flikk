import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { useAppTileStore } from '../../home/app-tiles/useAppTileStore';

// Scheduling lives only in Pre order. When this cart can't go out now (an
// item needs a slot, or shops are closed) outside Pre order, say so and
// offer to open Pre order on Home.
export function ScheduleInPreorderNotice({ reason }: { reason: 'slot-required' | 'closed' }) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const open = () => {
    useAppTileStore.getState().select('preorder');
    navigation.navigate('Home');
  };
  return <View testID="schedule-in-preorder-notice" style={styles.box}>
    <Text style={styles.text}>{translateCopy(reason === 'closed'
      ? 'Shops are closed right now. You can schedule this order for later in Pre order.'
      : 'Some items here are delivered in a scheduled slot. Pick the slot in Pre order.')}</Text>
    <Pressable accessibilityRole="button" onPress={open} style={styles.button}>
      <Text style={styles.buttonText}>{translateCopy('Open Pre order')}</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  box: { marginTop: 10, borderRadius: 16, backgroundColor: '#E3F2F4', padding: 12, gap: 10 },
  text: { fontSize: 13.5, lineHeight: 19, fontWeight: '600', color: '#10272C' },
  button: { alignSelf: 'flex-start', backgroundColor: '#0B5E6E', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  buttonText: { fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' },
});
