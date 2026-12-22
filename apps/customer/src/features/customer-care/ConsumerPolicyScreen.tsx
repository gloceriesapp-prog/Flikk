import { ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../navigation/types';
import { LocalizedText as Text } from '../language/LocalizedText';
import { translateUI } from '../language/translate';
import { CategoryDetailHeader } from '../../screens/category-detail/components/CategoryDetailHeader';
import { CONSUMER_POLICY } from '../../../../../packages/home-content/consumerPolicy.js';
import { GrievanceContact } from './GrievanceContact';

export function ConsumerPolicyScreen({ navigation }: NativeStackScreenProps<AppStackParamList, 'RefundPolicy'>) {
  return <View className="flex-1 bg-white pt-safe">
    <CategoryDetailHeader title={translateUI('policy.title', undefined, 'Cancellation & refunds')} onBack={() => navigation.goBack()} onSearch={() => navigation.navigate('Search')} />
    <ScrollView contentContainerClassName="gap-5 px-5 pb-safe-offset-8 pt-5">
      {(['cancellation', 'issueReporting', 'refund', 'reversal'] as const).map(key => <Text key={key} className="text-[15px] leading-6 text-ink/80">{translateUI(`policy.${key}`, undefined, CONSUMER_POLICY[key])}</Text>)}
      <GrievanceContact />
    </ScrollView>
  </View>;
}
